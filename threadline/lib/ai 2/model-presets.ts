/**
 * Model presets - single source of truth for user-facing model selection
 * 
 * This is the ONLY place raw OpenAI model IDs should appear (except env fallback logic).
 */

export type ModelPreset = "fast" | "balanced" | "deep";

export const MODEL_PRESETS: Record<ModelPreset, {
  label: string;
  description: string;
  model: string;
}> = {
  fast: {
    label: "Fast",
    description: "Quick answers, lowest latency",
    model: "gpt-4o-mini",
  },
  balanced: {
    label: "Balanced",
    description: "Best overall quality",
    model: "gpt-4o",
  },
  deep: {
    label: "Deep",
    description: "Stronger reasoning, slower",
    model: "o1",
  },
};

/**
 * Resolve preset to model ID with availability fallback
 * @param preset Optional preset value
 * @param availableModels Optional list of available model IDs (for fallback)
 * @returns Object with preset (always valid) and resolved model ID
 */
export async function resolvePresetModel(
  preset?: ModelPreset | null,
  availableModels?: string[]
): Promise<{ preset: ModelPreset; model: string }> {
  // Default to balanced if preset missing or invalid
  let validPreset: ModelPreset = (preset && preset in MODEL_PRESETS) ? preset : "balanced";
  
  let requestedModel = MODEL_PRESETS[validPreset].model;
  
  // If availableModels provided and Deep preset's model isn't available, fallback to balanced
  if (validPreset === 'deep' && availableModels && availableModels.length > 0) {
    if (!availableModels.includes(requestedModel)) {
      console.warn('[PRESET_MODEL_FALLBACK]', {
        preset: 'deep',
        requested: requestedModel,
        fallback: MODEL_PRESETS.balanced.model,
      });
      validPreset = 'balanced';
      requestedModel = MODEL_PRESETS.balanced.model;
    }
  }
  
  return {
    preset: validPreset,
    model: requestedModel,
  };
}

/**
 * Map legacy model ID to preset (for migration)
 * Deterministic mapping:
 * - If includes "mini" -> fast
 * - If starts with "o1" or "o3" or includes "pro" -> deep
 * - Else -> balanced
 */
export function mapLegacyModelToPreset(legacyModel: string): ModelPreset {
  const lower = legacyModel.toLowerCase();
  
  if (lower.includes("mini")) {
    return "fast";
  }
  
  if (lower.startsWith("o1") || lower.startsWith("o3") || lower.includes("pro")) {
    return "deep";
  }
  
  return "balanced";
}

/**
 * Validate preset at startup (dev-only)
 * Checks if preset models are available to the API key
 */
export async function validatePresetModels(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    return;
  }

  try {
    const { listAvailableModelIds } = await import('./openai');
    const availableModels = await listAvailableModelIds();
    
    if (availableModels.length === 0) {
      console.warn('[MODEL_PRESETS] Could not validate presets (models.list failed)');
      return;
    }

    for (const [preset, config] of Object.entries(MODEL_PRESETS)) {
      if (!availableModels.includes(config.model)) {
        console.warn(`[MODEL_PRESETS] Preset "${preset}" uses model "${config.model}" which is not available. Falling back to gpt-4o-mini.`);
        // In dev, we could update the preset, but for now just warn
      }
    }
  } catch (error: any) {
    console.warn('[MODEL_PRESETS] Could not validate presets:', error.message);
  }
}
