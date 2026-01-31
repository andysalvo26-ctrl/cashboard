/**
 * Page draft generation using the new doc-like structure
 */

import { getAllThreads, getThreadMessages, type Thread } from './threads';
import { generatePageDraft, type PageDraft, requireClient, resolvePageModel, PAGE_CONTEXT_WINDOW_TOKENS } from './ai/openai';

/**
 * Estimate token count from text using heuristic: ~4 characters per token
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Estimate tokens for a thread's messages
 */
function estimateThreadTokens(messages: Array<{ role: string; content: string }>): number {
  const content = messages.map(m => `${m.role}: ${m.content}`).join('\n\n');
  return estimateTokens(content);
}

/**
 * Estimate tokens for a thread summary
 */
function estimateSummaryTokens(summary: string): number {
  return estimateTokens(summary);
}

/**
 * Generate a page draft from selected threads
 * Returns structured doc-like format
 * 
 * Token limit handling: If estimated tokens > 80% of context window (102,400 tokens),
 * replace oldest threads with summaries to stay under threshold.
 */
export async function generatePageDraftFromThreads(
  selectedThreadIds: string[],
  userPrompt?: string
): Promise<PageDraft> {
  console.log(`[PAGE-DRAFT] Generating page draft for ${selectedThreadIds.length} threads`);

  const threads = await getAllThreads();
  const threadMap = new Map(threads.map(t => [t.id, t]));

  // Collect thread data with messages and metadata
  const threadDataWithMeta: Array<{
    thread: Thread;
    messages: Array<{ id: string; role: string; content: string }>;
    hasSummary: boolean;
    lastActivityAt: number;
  }> = [];
  
  for (const threadId of selectedThreadIds) {
    const thread = threadMap.get(threadId);
    if (!thread) {
      console.warn(`[PAGE-DRAFT] Thread ${threadId} not found, skipping`);
      continue;
    }
    const messages = await getThreadMessages(threadId);
    
    // Failure guard: check for zero messages
    if (messages.length === 0) {
      console.warn(`[PAGE-DRAFT] Thread ${threadId} has no messages, skipping`);
      continue;
    }
    
    threadDataWithMeta.push({
      thread,
      messages: messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
      })),
      hasSummary: !!thread.summary && thread.summary.trim().length > 0,
      lastActivityAt: (thread as any).lastActivityAt || thread.updatedAt || thread.createdAt,
    });
  }

  if (threadDataWithMeta.length === 0) {
    throw new Error('No valid threads with messages found');
  }

  // Sort by recency (most recent first) for priority
  threadDataWithMeta.sort((a, b) => b.lastActivityAt - a.lastActivityAt);

  // Estimate tokens for all threads with full messages
  let totalTokens = 0;
  for (const item of threadDataWithMeta) {
    totalTokens += estimateThreadTokens(item.messages);
  }

  // Add 20% buffer for system prompt and formatting (per spec)
  const bufferMultiplier = 1.2;
  const totalWithBuffer = Math.ceil(totalTokens * bufferMultiplier);

  // Threshold: 80% of context window (per spec)
  const TOKEN_THRESHOLD = Math.floor(PAGE_CONTEXT_WINDOW_TOKENS * 0.8);

  // If over threshold, replace oldest threads with summaries
  if (totalWithBuffer > TOKEN_THRESHOLD) {
    console.log(`[PAGE-DRAFT] Token estimate (${totalWithBuffer}) exceeds threshold (${TOKEN_THRESHOLD}), truncating oldest threads`);
    
    // Sort by age (oldest first) for truncation priority
    const sortedByAge = [...threadDataWithMeta].sort((a, b) => a.lastActivityAt - b.lastActivityAt);
    
    // Build result array, prioritizing recent threads with full messages
    const truncatedData: Array<{
      threadId: string;
      title: string;
      messages: Array<{ id: string; role: string; content: string }>;
    }> = [];
    
    let currentRawTokens = 0;
    
    // Process threads from newest to oldest (keep recent threads with full messages)
    for (let i = sortedByAge.length - 1; i >= 0; i--) {
      const item = sortedByAge[i];
      const threadTokens = estimateThreadTokens(item.messages);
      
      // Check if adding this thread (with buffer) would exceed threshold
      const totalWithBuffer = Math.ceil((currentRawTokens + threadTokens) * bufferMultiplier);
      
      // Try to add full messages first
      if (totalWithBuffer <= TOKEN_THRESHOLD) {
        truncatedData.push({
          threadId: item.thread.id,
          title: item.thread.title,
          messages: item.messages,
        });
        currentRawTokens += threadTokens;
      } else if (item.hasSummary) {
        // Full messages exceed threshold, try summary instead
        const summaryTokens = estimateSummaryTokens(item.thread.summary!);
        const totalWithSummaryBuffer = Math.ceil((currentRawTokens + summaryTokens) * bufferMultiplier);
        
        if (totalWithSummaryBuffer <= TOKEN_THRESHOLD) {
          truncatedData.push({
            threadId: item.thread.id,
            title: item.thread.title,
            messages: [{
              id: `summary_${item.thread.id}`,
              role: 'user',
              content: `[Summary of thread "${item.thread.title}"]: ${item.thread.summary}`,
            }],
          });
          currentRawTokens += summaryTokens;
          console.log(`[PAGE-DRAFT] Replaced thread ${item.thread.id} with summary`);
        } else {
          // Summary also exceeds threshold, skip this thread
          console.log(`[PAGE-DRAFT] Skipping thread ${item.thread.id} (summary also exceeds threshold)`);
        }
      } else {
        // No summary available, skip thread
        console.log(`[PAGE-DRAFT] Skipping thread ${item.thread.id} (no summary available)`);
      }
    }
    
    // Reverse to maintain recent-first order for final result
    truncatedData.reverse();
    
    if (truncatedData.length === 0) {
      throw new Error('No threads fit within token threshold');
    }
    
    const finalTokensWithBuffer = Math.ceil(currentRawTokens * bufferMultiplier);
    console.log(`[PAGE-DRAFT] Truncated to ${truncatedData.length} threads (${finalTokensWithBuffer} tokens with buffer)`);
    
    // Generate draft using truncated data
    const draft = await generatePageDraft({
      threads: truncatedData,
      userPrompt,
    });
    
    return draft;
  }

  // Under threshold: use all threads with full messages (existing behavior)
  const threadData = threadDataWithMeta.map(item => ({
    threadId: item.thread.id,
    title: item.thread.title,
    messages: item.messages,
  }));

  // Generate draft using AI wrapper
  const draft = await generatePageDraft({
    threads: threadData,
    userPrompt,
  });

  return draft;
}

/**
 * Revise an existing page draft based on user instruction
 * Preserves structure unless user explicitly asks to change it
 */
export async function revisePageDraft(
  existingDraft: PageDraft,
  revisionPrompt: string
): Promise<PageDraft> {
  console.log(`[PAGE-DRAFT] Revising page draft with prompt: ${revisionPrompt.substring(0, 100)}...`);

  // Detect structure change keywords
  const lowerPrompt = revisionPrompt.toLowerCase();
  const structureChangeKeywords = [
    'reorganize', 'restructure', 'change sections', 'add section', 'remove section',
    'new section', 'reorder', 'move section', 'delete section'
  ];
  const shouldPreserveStructure = !structureChangeKeywords.some(keyword => lowerPrompt.includes(keyword));

  const client = requireClient();
  const model = await resolvePageModel();

  // Serialize existing draft to JSON string for LLM
  const existingDraftJson = JSON.stringify(existingDraft, null, 2);

  const structureInstruction = shouldPreserveStructure
    ? 'Preserve the existing structure (sections, headings) unless the user explicitly asks to change it. Keep sections that are still relevant. Update content based on the revision request.'
    : 'You may modify the structure if needed based on the user\'s request.';
  
  const systemPrompt = `Revise this Page based on the user's request. ${structureInstruction} Return ONLY valid JSON matching the PageDraft structure. Preserve all source citations.`;

  const userContent = `Current Page Draft (JSON):
${existingDraftJson}

User's revision request: ${revisionPrompt}`;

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
    const revisedDraft = JSON.parse(content) as PageDraft;
    
    // Validate structure
    if (!revisedDraft.title || !revisedDraft.one_liner || !Array.isArray(revisedDraft.sections)) {
      throw new Error('Invalid revised draft structure: missing required fields');
    }

    return revisedDraft;
  } catch (error: any) {
    console.error('[PAGE-DRAFT] Failed to parse revised draft:', error.message);
    console.error('[PAGE-DRAFT] Raw response:', content.substring(0, 500));
    throw new Error(`Failed to parse revised draft: ${error.message}`);
  }
}
