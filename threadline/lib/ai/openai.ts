/**
 * OpenAI wrapper module for Threadline
 * 
 * This is the ONLY place that touches the OpenAI SDK.
 * All AI calls go through these functions.
 */

import OpenAI from 'openai';
import { OPENAI_API_KEY, OPENAI_CHAT_MODEL, OPENAI_PAGE_MODEL, OPENAI_SUGGESTIONS_MODEL } from '../env';

// Validate presets at module load (dev-only)
if (process.env.NODE_ENV === 'development') {
  import('./model-presets').then(({ validatePresetModels }) => {
    validatePresetModels().catch(() => {
      // Ignore errors, just log warnings
    });
  });
}

let openaiClient: OpenAI | null = null;

if (OPENAI_API_KEY) {
  openaiClient = new OpenAI({
    apiKey: OPENAI_API_KEY,
  });
} else {
  console.error('[AI] OPENAI_API_KEY not set. LLM features are disabled.');
}

export function requireClient(): OpenAI {
  if (!openaiClient) {
    const isDev = process.env.NODE_ENV === 'development';
    const errorMessage = isDev
      ? 'LLM disabled: set OPENAI_API_KEY in .env.local'
      : 'LLM service unavailable. Please contact support.';
    throw new Error(errorMessage);
  }
  return openaiClient;
}

// Model validation cache
let availableModelIdsCache: string[] | null = null;
let availableModelIdsCacheTime: number = 0;
const MODEL_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const SAFE_DEFAULT_MODEL = 'gpt-4o-mini'; // Known valid model

/**
 * Assumed context window size for Page generation (typically 128k for gpt-4o-mini).
 * Used for token threshold calculations (80% = 102,400 tokens).
 * Model-dependent, but this is a safe default assumption.
 */
export const PAGE_CONTEXT_WINDOW_TOKENS = 128000;

/**
 * List available model IDs from OpenAI API (cached for 5 minutes)
 * Exported for API route validation
 */
export async function listAvailableModelIds(): Promise<string[]> {
  const now = Date.now();
  
  // Return cached result if still valid
  if (availableModelIdsCache && (now - availableModelIdsCacheTime) < MODEL_CACHE_TTL_MS) {
    return availableModelIdsCache;
  }
  
  const client = requireClient();
  
  try {
    const response = await client.models.list();
    const modelIds = response.data
      .map(model => model.id)
      .filter((id): id is string => typeof id === 'string')
      .sort();
    
    // Cache the result
    availableModelIdsCache = modelIds;
    availableModelIdsCacheTime = now;
    
    console.log(`[AI_MODEL] Cached ${modelIds.length} available model IDs`);
    return modelIds;
  } catch (error: any) {
    console.error('[AI_MODEL] Failed to list available models:', error.message);
    // Return empty array on error - validation will fall back to default
    return [];
  }
}

/**
 * Resolve chat model: thread model > env value > safe default
 * @param threadModel Optional model override from thread
 */
async function resolveChatModel(threadModel?: string | null): Promise<string> {
  // Priority: thread.model > OPENAI_CHAT_MODEL > SAFE_DEFAULT_MODEL
  const requestedModel = threadModel || OPENAI_CHAT_MODEL || SAFE_DEFAULT_MODEL;
  
  // If using default (no thread or env override)
  if (!threadModel && !OPENAI_CHAT_MODEL) {
    console.log(`[AI_MODEL] Using default chat model: ${SAFE_DEFAULT_MODEL}`);
    return SAFE_DEFAULT_MODEL;
  }
  
  // Validate against available models
  const availableModels = await listAvailableModelIds();
  
  // If we couldn't fetch models (API error), trust the requested value but log warning
  if (availableModels.length === 0) {
    console.warn(`[AI_MODEL] Could not validate chat model "${requestedModel}" (models.list failed), using as-is`);
    return requestedModel;
  }
  
  // Check if requested model exists
  if (availableModels.includes(requestedModel)) {
    const source = threadModel ? 'thread' : 'env';
    console.log(`[AI_MODEL] Using validated chat model: ${requestedModel} (from ${source})`);
    return requestedModel;
  }
  
  // Model not found - log warning and fall back
  const sampleModels = availableModels.slice(0, 20).join(', ');
  console.warn(`[AI_MODEL] Chat model "${requestedModel}" not found in available models.`);
  console.warn(`[AI_MODEL] Available models (first 20): ${sampleModels}`);
  console.warn(`[AI_MODEL] Falling back to default: ${SAFE_DEFAULT_MODEL}`);
  
  return SAFE_DEFAULT_MODEL;
}

/**
 * Resolve suggestions model: validate env value or fall back to chat model
 */
export async function resolveSuggestionsModel(): Promise<string> {
  const requestedModel = OPENAI_SUGGESTIONS_MODEL || OPENAI_CHAT_MODEL || SAFE_DEFAULT_MODEL;
  
  // If using chat model fallback, use it directly
  if (!OPENAI_SUGGESTIONS_MODEL || OPENAI_SUGGESTIONS_MODEL === OPENAI_CHAT_MODEL) {
    const chatModel = await resolveChatModel();
    console.log(`[AI_MODEL] Using chat model for suggestions: ${chatModel}`);
    return chatModel;
  }
  
  // Validate against available models
  const availableModels = await listAvailableModelIds();
  
  // If we couldn't fetch models (API error), trust the env value but log warning
  if (availableModels.length === 0) {
    console.warn(`[AI_MODEL] Could not validate suggestions model "${requestedModel}" (models.list failed), using as-is`);
    return requestedModel;
  }
  
  // Check if requested model exists
  if (availableModels.includes(requestedModel)) {
    console.log(`[AI_MODEL] Using validated suggestions model: ${requestedModel}`);
    return requestedModel;
  }
  
  // Model not found - fall back to chat model
  console.warn(`[AI_MODEL] Suggestions model "${requestedModel}" not found, falling back to chat model`);
  return await resolveChatModel();
}

/**
 * Resolve page model: validate env value or fall back to safe default
 */
export async function resolvePageModel(): Promise<string> {
  const requestedModel = OPENAI_PAGE_MODEL || SAFE_DEFAULT_MODEL;
  
  // If no env override, use default
  if (!OPENAI_PAGE_MODEL) {
    console.log(`[AI_MODEL] Using default page model: ${SAFE_DEFAULT_MODEL}`);
    return SAFE_DEFAULT_MODEL;
  }
  
  // Validate against available models
  const availableModels = await listAvailableModelIds();
  
  // If we couldn't fetch models (API error), trust the env value but log warning
  if (availableModels.length === 0) {
    console.warn(`[AI_MODEL] Could not validate page model "${requestedModel}" (models.list failed), using as-is`);
    return requestedModel;
  }
  
  // Check if requested model exists
  if (availableModels.includes(requestedModel)) {
    console.log(`[AI_MODEL] Using validated page model: ${requestedModel}`);
    return requestedModel;
  }
  
  // Model not found - log warning and fall back
  const sampleModels = availableModels.slice(0, 20).join(', ');
  console.warn(`[AI_MODEL] Page model "${requestedModel}" not found in available models.`);
  console.warn(`[AI_MODEL] Available models (first 20): ${sampleModels}`);
  console.warn(`[AI_MODEL] Falling back to default: ${SAFE_DEFAULT_MODEL}`);
  
  return SAFE_DEFAULT_MODEL;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Detect if a model is a reasoning model (o1, o3, etc.)
 * Reasoning models reject temperature and other sampling parameters
 */
function isReasoningModel(model: string): boolean {
  return /^o(1|3)(-|$)/.test(model) || model.toLowerCase().includes("reasoning");
}

/**
 * Build chat request parameters based on model capabilities
 * Reasoning models: omit temperature and other sampling params
 * Chat models: include temperature and other safe defaults
 */
function buildChatRequestParams(model: string): Record<string, any> {
  const baseParams: Record<string, any> = {
    max_completion_tokens: 2000,
  };

  if (isReasoningModel(model)) {
    // Reasoning models: DO NOT send temperature/top_p/presence/frequency penalties
    return baseParams;
  }

  // Chat models: include temperature
  return {
    ...baseParams,
    temperature: 0.7,
  };
}

/**
 * Retry OpenAI call with unsupported parameters stripped
 */
async function createChatCompletionWithRetry(
  client: OpenAI,
  model: string,
  messages: ChatMessage[],
  params: Record<string, any>,
  stream: boolean
): Promise<any> {
  try {
    return await client.chat.completions.create({
      model,
      messages: messages as any,
      stream,
      ...params,
    });
  } catch (error: any) {
    // Check if error is about unsupported parameter
    const errorMessage = error.message || '';
    if (errorMessage.includes('Unsupported parameter') || errorMessage.includes('is not supported with this model')) {
      // Extract parameter name from error (e.g., "temperature" or "max_tokens")
      const paramMatch = errorMessage.match(/['"]([^'"]+)['"]/);
      const unsupportedParam = paramMatch ? paramMatch[1] : null;
      
      // Build stripped params
      const strippedParams = { ...params };
      if (unsupportedParam) {
        delete strippedParams[unsupportedParam];
      }
      
      // For reasoning models, also strip common sampling params proactively
      if (isReasoningModel(model)) {
        delete strippedParams.temperature;
        delete strippedParams.top_p;
        delete strippedParams.presence_penalty;
        delete strippedParams.frequency_penalty;
      }
      
      const stripped = Object.keys(params).filter(k => !(k in strippedParams));
      console.warn('[OPENAI_RETRY_STRIP_PARAM]', { model, stripped, unsupportedParam });
      
      // Retry once with stripped params
      return await client.chat.completions.create({
        model,
        messages: messages as any,
        stream,
        ...strippedParams,
      });
    }
    
    // Re-throw if not an unsupported parameter error
    throw error;
  }
}

/**
 * Generate a chat reply from conversation history
 * Uses validated model from provided model string (resolved from preset by caller)
 */
export async function generateChatReply({
  messages,
  stream = false,
  model: providedModel,
}: {
  messages: ChatMessage[];
  stream?: boolean;
  model?: string; // Resolved model ID (from preset or env default)
}): Promise<{ content: string; stream?: AsyncIterable<any> }> {
  const client = requireClient();
  // Use provided model or fall back to env/default
  const model = providedModel || await resolveChatModel(null);
  
  // Build params based on model capabilities
  const params = buildChatRequestParams(model);

  if (stream) {
    const completion = await createChatCompletionWithRetry(
      client,
      model,
      messages,
      params,
      true
    );

    return {
      content: '', // Will be accumulated from stream
      stream: completion,
    };
  } else {
    const completion = await createChatCompletionWithRetry(
      client,
      model,
      messages,
      params,
      false
    );

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error('OpenAI returned empty response');
    }

    return { content };
  }
}

export interface PageSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface PageDraft {
  title: string;
  one_liner: string;
  sections: PageSection[];
  highlights: string[]; // 3-7 short callouts
  sources: Array<{
    threadId: string;
    messageIds: string[];
  }>;
  suggested_followups: string[]; // 3-5 prompts
}

/**
 * Generate a page draft from threads and user prompt
 * Uses validated model from OPENAI_PAGE_MODEL or safe default
 * Returns structured JSON matching PageDraft interface
 */
export async function generatePageDraft({
  threads,
  userPrompt,
}: {
  threads: Array<{
    threadId: string;
    title: string;
    messages: Array<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
    }>;
  }>;
  userPrompt?: string;
}): Promise<PageDraft> {
  const client = requireClient();
  const model = await resolvePageModel();
  
  console.log('[AI_MODEL]', { 
    chatModel: OPENAI_CHAT_MODEL || SAFE_DEFAULT_MODEL,
    pageModel: model,
    requestedChatModel: OPENAI_CHAT_MODEL || 'default',
    requestedPageModel: OPENAI_PAGE_MODEL || 'default',
  });

  // Build context from threads
  const contextParts: string[] = [];
  for (const thread of threads) {
    contextParts.push(`\n--- Thread: ${thread.title} (${thread.threadId}) ---\n`);
    for (const msg of thread.messages) {
      contextParts.push(`${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`);
    }
  }

  const systemPrompt = `You are a document synthesis assistant. Generate a structured page draft from the provided thread conversations.

The user wants: ${userPrompt || 'a synthesis of key ideas, tensions, and next steps'}

Return ONLY valid JSON matching this structure:
{
  "title": "Short descriptive title",
  "one_liner": "1-2 sentence summary",
  "sections": [
    {
      "heading": "Section name",
      "paragraphs": ["Paragraph 1", "Paragraph 2"],
      "bullets": ["Bullet 1", "Bullet 2"] // optional
    }
  ],
  "highlights": ["Highlight 1", "Highlight 2", ...], // 3-7 short callouts
  "sources": [
    {
      "threadId": "thread_123",
      "messageIds": ["msg_1", "msg_2"]
    }
  ],
  "suggested_followups": ["Question 1", "Question 2", ...] // 3-5 prompts
}

IMPORTANT:
- Every section must cite sources (include threadId and messageIds)
- Highlights should be short, boldable callouts
- Suggested followups should be actionable prompts
- Return ONLY the JSON, no markdown formatting`;

  const userContent = `Threads:\n${contextParts.join('\n\n')}`;

  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
    temperature: 0.7,
    max_completion_tokens: 4000,
    response_format: { type: 'json_object' },
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error('OpenAI returned empty response');
  }

  try {
    const draft = JSON.parse(content) as PageDraft;
    
    // Validate structure
    if (!draft.title || !draft.one_liner || !Array.isArray(draft.sections)) {
      throw new Error('Invalid draft structure: missing required fields');
    }

    return draft;
  } catch (error: any) {
    console.error('[AI] Failed to parse page draft:', error.message);
    console.error('[AI] Raw response:', content.substring(0, 500));
    throw new Error(`Failed to parse page draft: ${error.message}`);
  }
}
