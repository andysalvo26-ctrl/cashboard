import path from 'path';
import { z } from 'zod';
import { safeRead, safeWrite } from './safe-fs';
import { getAllThreads, getThreadMessages, type Thread } from './threads';
import type { ThreadBundle } from './thread-bundles';

const SUGGESTIONS_CACHE_FILE = path.join(process.cwd(), 'suggestions_cache.json');

// Thresholds for regenerating suggestions
const MIN_NEW_CHARS = 500;
const MIN_NEW_TURNS = 2;
const COOLDOWN_MS = 120000; // 2 minutes

interface SuggestionsCache {
  suggestions: ThreadBundle[];
  generatedAt: number;
  inputSignature: string;
  sourceThreadIds: string[];
}

const SuggestionsCacheSchema = z.object({
  suggestions: z.array(z.any()),
  generatedAt: z.number(),
  inputSignature: z.string(),
  sourceThreadIds: z.array(z.string()),
});

/**
 * Compute a simple hash of a string (for summary hash)
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

/**
 * Compute input signature from cheap thread fields
 */
async function computeInputSignature(): Promise<{ signature: string; sourceThreadIds: string[]; newChars: number; newTurns: number }> {
  const allThreads = await getAllThreads(false); // Exclude archived
  
  // Sort by recency and take top 3 (same as LLM generator)
  const now = Date.now();
  const recentThreads = allThreads
    .sort((a, b) => {
      const aTime = (a as any).lastActivityAt || a.updatedAt || a.createdAt || 0;
      const bTime = (b as any).lastActivityAt || b.updatedAt || b.createdAt || 0;
      return bTime - aTime;
    })
    .slice(0, 3);

  const sourceThreadIds: string[] = [];
  const signatureParts: string[] = [];
  let totalNewChars = 0;
  let totalNewTurns = 0;

  for (const thread of recentThreads) {
    try {
      const messages = await getThreadMessages(thread.id);
      if (messages.length === 0) continue;

      sourceThreadIds.push(thread.id);
      
      // Compute signature parts
      const updatedAt = (thread as any).lastActivityAt || thread.updatedAt || thread.createdAt || 0;
      const messageCount = messages.length;
      const lastMessageId = messages[messages.length - 1]?.id || '';
      const summaryHash = thread.summary ? simpleHash(thread.summary) : 'no-summary';
      
      signatureParts.push(`${thread.id}:${updatedAt}:${messageCount}:${lastMessageId}:${summaryHash}`);
      
      // Count new content since last cache (compare with cached thread state if available)
      // For simplicity, count last 2 turns (4 messages) as "new" content
      const recentMessages = messages.slice(-4);
      const recentContent = recentMessages.map(m => m.content).join(' ');
      totalNewChars += recentContent.length;
      
      // Count turns: each user message + assistant response = 1 turn
      const userMessages = recentMessages.filter(m => m.role === 'user');
      totalNewTurns += userMessages.length;
      
    } catch (error) {
      console.warn(`[SUGGESTIONS-CACHE] Error computing signature for thread ${thread.id}:`, error);
    }
  }

  const signature = signatureParts.join('|');
  
  return {
    signature,
    sourceThreadIds: sourceThreadIds.sort(), // Sort for consistency
    newChars: totalNewChars,
    newTurns: totalNewTurns
  };
}

/**
 * Read cached suggestions
 */
async function readCache(): Promise<SuggestionsCache | null> {
  try {
    const data = await safeRead(SUGGESTIONS_CACHE_FILE, SuggestionsCacheSchema, null);
    return data;
  } catch (error) {
    console.warn('[SUGGESTIONS-CACHE] Error reading cache:', error);
    return null;
  }
}

/**
 * Write cached suggestions
 */
async function writeCache(cache: SuggestionsCache): Promise<void> {
  try {
    await safeWrite(SUGGESTIONS_CACHE_FILE, JSON.stringify(cache, null, 2));
  } catch (error) {
    console.error('[SUGGESTIONS-CACHE] Error writing cache:', error);
    // Don't throw - cache write failure shouldn't break suggestions
  }
}

/**
 * Check if suggestions should be regenerated based on thresholds
 */
export async function shouldRegenerateSuggestions(): Promise<{
  shouldRegenerate: boolean;
  reason: 'cache_miss' | 'signature_changed' | 'thresholds_met' | 'cooldown_passed' | 'cache_hit' | 'threshold_skip' | 'cooldown_skip';
  cache: SuggestionsCache | null;
}> {
  const cache = await readCache();
  const now = Date.now();

  // No cache - regenerate
  if (!cache) {
    console.log('[SUGGESTIONS] cache_miss');
    return { shouldRegenerate: true, reason: 'cache_miss', cache: null };
  }

  // Compute current signature
  const { signature, sourceThreadIds, newChars, newTurns } = await computeInputSignature();

  // Check if signature changed
  if (cache.inputSignature !== signature) {
    // Signature changed - check cooldown first (cheapest check)
    const timeSinceGeneration = now - cache.generatedAt;
    if (timeSinceGeneration < COOLDOWN_MS) {
      console.log(`[SUGGESTIONS] cooldown_skip (${Math.floor(timeSinceGeneration / 1000)}s < ${COOLDOWN_MS / 1000}s)`);
      return { shouldRegenerate: false, reason: 'cooldown_skip', cache };
    }
    
    // Cooldown passed - check thresholds
    if (newChars >= MIN_NEW_CHARS || newTurns >= MIN_NEW_TURNS) {
      console.log(`[SUGGESTIONS] regenerated (signature changed, thresholds met, cooldown passed: ${newChars} chars, ${newTurns} turns)`);
      return { shouldRegenerate: true, reason: 'thresholds_met', cache };
    } else {
      console.log(`[SUGGESTIONS] threshold_skip (${newChars} chars < ${MIN_NEW_CHARS}, ${newTurns} turns < ${MIN_NEW_TURNS})`);
      return { shouldRegenerate: false, reason: 'threshold_skip', cache };
    }
  }

  // Signature unchanged - use cache
  console.log('[SUGGESTIONS] cache_hit');
  return { shouldRegenerate: false, reason: 'cache_hit', cache };
}

/**
 * Save suggestions to cache
 */
export async function saveSuggestionsCache(suggestions: ThreadBundle[]): Promise<void> {
  const { signature, sourceThreadIds } = await computeInputSignature();
  
  const cache: SuggestionsCache = {
    suggestions,
    generatedAt: Date.now(),
    inputSignature: signature,
    sourceThreadIds
  };

  await writeCache(cache);
  console.log(`[SUGGESTIONS] cached ${suggestions.length} suggestions`);
}
