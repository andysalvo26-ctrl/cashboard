/**
 * Debug/internal-only endpoint for listing available OpenAI models
 * UI should NOT use this endpoint - use presets instead
 */
import { NextResponse } from 'next/server';
import { listAvailableModelIds } from '@/lib/ai/openai';

export async function GET() {
  try {

    const models = await listAvailableModelIds();
    
    // Filter to chat-completion models (gpt-* and o* models)
    const chatModels = models.filter(id => 
      id.startsWith('gpt-') || id.startsWith('o1') || id.startsWith('o3')
    ).sort();

    return NextResponse.json({
      ok: true,
      models: chatModels,
    });
  } catch (error: any) {
    console.error('[MODELS-API] Error listing models:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to list models' },
      { status: 500 }
    );
  }
}
