/**
 * Background job: Generate thread embedding
 * Triggered after summary is created/updated
 * 
 * NOTE: Embeddings are not stored in Supabase in MVP (would need pgvector).
 * This job is a placeholder that logs success but doesn't persist embeddings.
 */

import { getThreadById } from '../db';
import { OPENAI_API_KEY } from '../env';

/**
 * Generate embedding for a thread's summary
 * Returns null on failure (graceful degradation)
 */
export async function embedThread(threadId: string): Promise<number[] | null> {
  try {
    // Skip if API key not available
    if (!OPENAI_API_KEY) {
      console.log(`[JOB] OPENAI_API_KEY not set, skipping embedding for thread ${threadId}`);
      return null;
    }

    const thread = await getThreadById(threadId);
    if (!thread) {
      console.warn(`[JOB] Thread ${threadId} not found for embedding`);
      return null;
    }

    // Skip if no summary available
    if (!thread.summary || thread.summary.trim().length === 0) {
      console.log(`[JOB] Thread ${threadId} has no summary, skipping embedding`);
      return null;
    }

    console.log(`[JOB] Generating embedding for thread ${threadId}`);

    // Import OpenAI client dynamically
    const OpenAI = (await import('openai')).default;
    const client = new OpenAI({ apiKey: OPENAI_API_KEY });

    // Generate embedding using text-embedding-3-small
    const response = await client.embeddings.create({
      model: 'text-embedding-3-small',
      input: thread.summary,
    });

    const embedding = response.data[0]?.embedding;
    if (!embedding || !Array.isArray(embedding)) {
      throw new Error('Invalid embedding response from OpenAI');
    }

    // NOTE: In MVP, embeddings are not persisted (would need pgvector extension)
    // For now, just log success - embeddings can be used in-memory for suggestions
    console.log(`[JOB] Embedding generated for thread ${threadId} (${embedding.length} dimensions) - not persisted in MVP`);
    return embedding;
  } catch (error: any) {
    console.error(`[JOB] Error generating embedding for thread ${threadId}:`, error.message);
    return null;
  }
}
