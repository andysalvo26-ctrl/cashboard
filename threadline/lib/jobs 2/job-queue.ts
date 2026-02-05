/**
 * Simple in-memory job queue with debouncing
 * For MVP: lightweight, fire-and-forget pattern
 */

import { summarizeThread } from './summarize-thread';
import { embedThread } from './embed-thread';

// Debounce map: threadId -> timeout handle
const summaryDebounceMap = new Map<string, NodeJS.Timeout>();

/**
 * Debounced summary generation
 * Waits 5 seconds after last message before summarizing
 */
export function debouncedSummarizeThread(threadId: string): void {
  // Clear existing timeout if any
  const existing = summaryDebounceMap.get(threadId);
  if (existing) {
    clearTimeout(existing);
  }

  // Set new timeout
  const timeout = setTimeout(async () => {
    try {
      const summary = await summarizeThread(threadId);
      if (summary) {
        // After summary succeeds, trigger embedding
        embedThread(threadId).catch(err => {
          console.error(`[JOB] Failed to embed thread ${threadId}:`, err.message);
        });
      }
    } catch (error: any) {
      console.error(`[JOB] Failed to summarize thread ${threadId}:`, error.message);
    } finally {
      summaryDebounceMap.delete(threadId);
    }
  }, 5000); // 5 second debounce

  summaryDebounceMap.set(threadId, timeout);
}
