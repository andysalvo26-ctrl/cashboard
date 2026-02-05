/**
 * Background job: Generate thread summary
 * Triggered when thread reaches 3+ user messages, debounced 5 seconds
 */

import { getThreadById, getThreadMessagesById, updateThreadSummary } from '../db';
import { generateChatReply } from '../ai/openai';

const SUMMARY_SYSTEM_PROMPT = `Summarize this conversation thread for the user's own future reuse. Return a 3-5 sentence plain-text summary that uses only content from the conversation, hints at utility without guessing intent, and is markdown-safe. Do not include advice, recommendations, or interpretations of user intent.`;

/**
 * Generate summary for a thread
 * Returns null on failure (graceful degradation)
 */
export async function summarizeThread(threadId: string): Promise<string | null> {
  try {
    const thread = await getThreadById(threadId);
    if (!thread) {
      console.warn(`[JOB] Thread ${threadId} not found for summarization`);
      return null;
    }

    const messages = await getThreadMessagesById(threadId);
    
    // Only summarize if thread has 3+ total messages
    if (messages.length < 3) {
      console.log(`[JOB] Thread ${threadId} has ${messages.length} total messages, skipping summary`);
      return null;
    }

    const userMessages = messages.filter(m => m.role === 'user');
    console.log(`[JOB] Summarizing thread ${threadId} (${messages.length} total messages, ${userMessages.length} user messages)`);

    // Build conversation history for summary
    const conversationText = messages
      .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
      .join('\n\n');

    // Call LLM with retry logic (exponential backoff)
    let lastError: Error | null = null;
    const delays = [1000, 2000, 4000]; // 1s, 2s, 4s
    
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const result = await generateChatReply({
          messages: [
            { role: 'system', content: SUMMARY_SYSTEM_PROMPT },
            { role: 'user', content: `Conversation:\n\n${conversationText}` },
          ],
          stream: false,
        });

        const summary = result.content.trim();
        
        if (summary && summary.length > 0) {
          // Store summary
          await updateThreadSummary(threadId, summary);
          console.log(`[JOB] Summary generated for thread ${threadId} (${summary.length} chars)`);
          return summary;
        } else {
          throw new Error('Empty summary returned from LLM');
        }
      } catch (error: any) {
        lastError = error;
        console.warn(`[JOB] Summary attempt ${attempt + 1}/3 failed for thread ${threadId}:`, error.message);
        
        if (attempt < 2) {
          // Wait before retry
          await new Promise(resolve => setTimeout(resolve, delays[attempt]));
        }
      }
    }

    // All retries failed
    console.error(`[JOB] Failed to summarize thread ${threadId} after 3 attempts:`, lastError?.message);
    return null;
  } catch (error: any) {
    console.error(`[JOB] Error summarizing thread ${threadId}:`, error.message);
    return null;
  }
}
