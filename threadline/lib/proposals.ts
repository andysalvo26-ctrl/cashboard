import { getAllThreads, getThreadMessages, type Thread, type Message } from './threads';
import { requireOpenAI } from './openai';

export interface ThreadPreview {
  threadId: string;
  title: string;
  createdAt: number;
  keyIdeas: string[]; // 3-6 bullets
  tensions: string[]; // 1-2 tensions/questions
  notableQuotes?: string[]; // max 2 quotes (optional)
}

export interface CrossThreadSection {
  overlaps: string[]; // 2-4 overlaps
  conflicts: string[]; // 1-3 conflicts
  openQuestions: string[]; // 2-4 open questions
}

export interface Proposal {
  id: string; // Ephemeral ID for UI selection
  group: 'key_ideas' | 'tensions' | 'definitions' | 'decisions';
  content: string;
  sourceThreadId: string;
  sourceMessageId: string; // Required for excerpt proposals (empty string for synthesized)
  excerptStart: number; // Character offset start (0 if synthesized)
  excerptEnd: number; // Character offset end (content.length if synthesized)
}

/**
 * Validate that a proposal has correct provenance.
 * For excerpt proposals: content must equal exact substring from source message.
 * 
 * This function ensures provenance correctness - excerpt proposals MUST be exact substrings
 * with accurate offsets, not paraphrases or summaries.
 */
function validateProposal(
  proposal: Proposal,
  messages: Map<string, Message>
): { valid: boolean; error?: string } {
  // Check required fields
  if (!proposal.id || !proposal.content || !proposal.sourceThreadId) {
    return { valid: false, error: `Missing required fields: id, content, or sourceThreadId` };
  }

  if (typeof proposal.excerptStart !== 'number' || typeof proposal.excerptEnd !== 'number') {
    return { valid: false, error: `excerptStart and excerptEnd must be numbers` };
  }

  if (proposal.excerptStart < 0 || proposal.excerptEnd < proposal.excerptStart) {
    return { valid: false, error: `Invalid offsets: excerptStart (${proposal.excerptStart}) must be >= 0 and < excerptEnd (${proposal.excerptEnd})` };
  }

  // Synthesized proposals (empty sourceMessageId) are valid if offsets match content bounds
  if (!proposal.sourceMessageId || proposal.sourceMessageId === '') {
    if (proposal.excerptStart !== 0 || proposal.excerptEnd !== proposal.content.length) {
      return { 
        valid: false, 
        error: `Synthesized proposal must have excerptStart=0 and excerptEnd=${proposal.content.length}, got ${proposal.excerptStart}-${proposal.excerptEnd}` 
      };
    }
    return { valid: true };
  }

  // Excerpt proposals must have valid message and exact substring match
  const message = messages.get(proposal.sourceMessageId);
  if (!message) {
    return { valid: false, error: `Message ${proposal.sourceMessageId} not found in message map` };
  }

  if (proposal.excerptEnd > message.content.length) {
    return { 
      valid: false, 
      error: `Excerpt end (${proposal.excerptEnd}) exceeds message length (${message.content.length})` 
    };
  }

  const extractedContent = message.content.substring(proposal.excerptStart, proposal.excerptEnd);
  if (extractedContent !== proposal.content) {
    return { 
      valid: false, 
      error: `Content mismatch: proposal content "${proposal.content.substring(0, 50)}..." does not match extracted substring "${extractedContent.substring(0, 50)}..." from message at offsets ${proposal.excerptStart}-${proposal.excerptEnd}` 
    };
  }

  return { valid: true };
}

/**
 * Generate synthesis-first previews and proposals from selected threads.
 * Uses OpenAI if available, falls back to stubs if not configured.
 * Returns thread previews + cross-thread synthesis + capped grouped proposals (max ~20 total).
 * 
 * IMPORTANT: All excerpt proposals must have exact substring provenance with correct offsets.
 */
export async function generateSynthesisPreview(
  selectedThreadIds: string[],
  intent?: string
): Promise<{ 
  threadPreviews: ThreadPreview[]; 
  crossThread: CrossThreadSection;
  proposals: Proposal[] 
}> {
  // Require OpenAI - no stub fallback
  return generateSynthesisPreviewWithOpenAI(selectedThreadIds, intent);
}

/**
 * Generate synthesis preview using OpenAI
 */
async function generateSynthesisPreviewWithOpenAI(
  selectedThreadIds: string[],
  intent?: string
): Promise<{ 
  threadPreviews: ThreadPreview[]; 
  crossThread: CrossThreadSection;
  proposals: Proposal[] 
}> {
  console.log(`[PROPOSALS] Generating synthesis preview for ${selectedThreadIds.length} threads (OpenAI)`);
  
  const openai = requireOpenAI();

  const threads = await getAllThreads();
  const threadMap = new Map<string, Thread>();
  threads.forEach(t => threadMap.set(t.id, t));

  // Collect all thread data with messages
  const threadData: Array<{
    thread: Thread;
    messages: Message[];
  }> = [];

  for (const threadId of selectedThreadIds) {
    const thread = threadMap.get(threadId);
    if (!thread) {
      console.warn(`[PROPOSALS] Thread ${threadId} not found, skipping`);
      continue;
    }
    const messages = await getThreadMessages(threadId);
    threadData.push({ thread, messages });
  }

  if (threadData.length === 0) {
    throw new Error('No valid threads found');
  }

  // Build prompt with all thread content (include message IDs for reference)
  const threadsContent = threadData.map(({ thread, messages }) => {
    const messagesText = messages.map(m => 
      `[Message ID: ${m.id}] ${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`
    ).join('\n\n');
    return `Thread: ${thread.title} (ID: ${thread.id})\n${messagesText}`;
  }).join('\n\n---\n\n');

  const intentText = intent ? `\n\nUser's intent for this artifact: ${intent}` : '';

  const systemPrompt = `You are analyzing multiple conversation threads to generate a synthesis preview for page creation.

Your task:
1. For each thread, extract:
   - 3-6 key ideas (concise, substantive points)
   - 1-2 tensions/questions (uncertainties, contradictions, open questions)
   - 0-2 notable quotes (exact, impactful excerpts from user messages, max 100 chars each)

2. Identify cross-thread patterns:
   - 2-4 overlaps (themes, ideas that appear across threads)
   - 1-3 conflicts (contradictory approaches or perspectives)
   - 2-4 open questions (unresolved questions that span threads)

3. Generate candidate proposals (max 20 total):
   - Group by: key_ideas, tensions, definitions, decisions
   - IMPORTANT: For excerpt proposals, you MUST reference the exact Message ID and provide excerptStart/excerptEnd offsets
   - The content you provide will be validated against the exact substring from that message
   - For synthesized content (not exact excerpts), set sourceMessageId to empty string ""
   - excerptStart and excerptEnd are character offsets (0-indexed) into the source message
   - Proposals should be concise, actionable, or thought-provoking

Return ONLY valid JSON matching this exact structure:
{
  "threadPreviews": [
    {
      "threadId": "string",
      "title": "string",
      "createdAt": number,
      "keyIdeas": ["string"],
      "tensions": ["string"],
      "notableQuotes": ["string"] // optional, max 2
    }
  ],
  "crossThread": {
    "overlaps": ["string"],
    "conflicts": ["string"],
    "openQuestions": ["string"]
  },
  "proposals": [
    {
      "id": "string",
      "group": "key_ideas" | "tensions" | "definitions" | "decisions",
      "content": "string",
      "sourceThreadId": "string",
      "sourceMessageId": "string", // Message ID if excerpt, empty string if synthesized
      "excerptStart": number, // Character offset start (0 if synthesized)
      "excerptEnd": number // Character offset end (content.length if synthesized)
    }
  ]
}`;

  const userPrompt = `Analyze these ${threadData.length} threads:${intentText}

${threadsContent}

Generate the synthesis preview JSON.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini', // Fast and cost-effective for synthesis
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    });

    const responseText = completion.choices[0]?.message?.content;
    if (!responseText) {
      throw new Error('Empty response from OpenAI');
    }

    const parsed = JSON.parse(responseText);
    
    // Validate and transform the response
    const threadPreviews: ThreadPreview[] = (parsed.threadPreviews || []).map((tp: any) => ({
      threadId: tp.threadId || '',
      title: tp.title || '',
      createdAt: tp.createdAt || Date.now(),
      keyIdeas: Array.isArray(tp.keyIdeas) ? tp.keyIdeas.slice(0, 6) : [],
      tensions: Array.isArray(tp.tensions) ? tp.tensions.slice(0, 2) : [],
      notableQuotes: Array.isArray(tp.notableQuotes) ? tp.notableQuotes.slice(0, 2) : undefined,
    }));

    const crossThread: CrossThreadSection = {
      overlaps: Array.isArray(parsed.crossThread?.overlaps) ? parsed.crossThread.overlaps.slice(0, 4) : [],
      conflicts: Array.isArray(parsed.crossThread?.conflicts) ? parsed.crossThread.conflicts.slice(0, 3) : [],
      openQuestions: Array.isArray(parsed.crossThread?.openQuestions) ? parsed.crossThread.openQuestions.slice(0, 4) : [],
    };

    // Build message map for validation
    const messageMap = new Map<string, Message>();
    threadData.forEach(({ messages }) => {
      messages.forEach(msg => messageMap.set(msg.id, msg));
    });

    // Generate proposals with proper IDs and provenance
    // OpenAI may suggest content, but we must extract exact excerpts from messages
    const proposals: Proposal[] = [];
    let proposalCounter = 0;

    // Process OpenAI suggestions and validate/extract exact excerpts
    const openaiProposals = parsed.proposals || [];
    
    for (const suggestion of openaiProposals.slice(0, 20)) {
      if (!suggestion.sourceThreadId || !suggestion.content) {
        console.warn(`[PROPOSALS] Skipping invalid proposal suggestion:`, suggestion);
        continue;
      }

      const sourceMessageId = suggestion.sourceMessageId || '';
      const excerptStart = typeof suggestion.excerptStart === 'number' ? suggestion.excerptStart : 0;
      const excerptEnd = typeof suggestion.excerptEnd === 'number' ? suggestion.excerptEnd : suggestion.content.length;

      // If OpenAI provided a message ID, validate and extract exact excerpt
      if (sourceMessageId && sourceMessageId !== '') {
        const message = messageMap.get(sourceMessageId);
        if (!message) {
          console.warn(`[PROPOSALS] OpenAI suggested message ${sourceMessageId} not found, treating as synthesized`);
          // Fall through to synthesized path
        } else {
          // Validate offsets
          if (excerptStart < 0 || excerptEnd > message.content.length || excerptStart >= excerptEnd) {
            console.warn(`[PROPOSALS] Invalid offsets for message ${sourceMessageId}, extracting from suggestion content`);
            // Try to find content in message
            const contentLower = suggestion.content.toLowerCase();
            const msgLower = message.content.toLowerCase();
            const matchIndex = msgLower.indexOf(contentLower);
            
            if (matchIndex >= 0) {
              const start = matchIndex;
              const end = Math.min(start + suggestion.content.length, message.content.length);
              const exactContent = message.content.substring(start, end);
              
              proposals.push({
                id: `p_${suggestion.sourceThreadId}_${proposalCounter++}`,
                group: suggestion.group || 'key_ideas',
                content: exactContent,
                sourceThreadId: suggestion.sourceThreadId,
                sourceMessageId: message.id,
                excerptStart: start,
                excerptEnd: end,
              });
              continue;
            } else {
              console.warn(`[PROPOSALS] Could not find suggestion content in message ${sourceMessageId}, treating as synthesized`);
              // Fall through to synthesized path
            }
          } else {
            // Extract exact substring using OpenAI's suggested offsets
            const exactContent = message.content.substring(excerptStart, excerptEnd);
            
            proposals.push({
              id: `p_${suggestion.sourceThreadId}_${proposalCounter++}`,
              group: suggestion.group || 'key_ideas',
              content: exactContent,
              sourceThreadId: suggestion.sourceThreadId,
              sourceMessageId: message.id,
              excerptStart,
              excerptEnd,
            });
            continue;
          }
        }
      }

      // Synthesized proposal (no sourceMessageId or validation failed)
      proposals.push({
        id: `p_${suggestion.sourceThreadId}_synth_${proposalCounter++}`,
        group: suggestion.group || 'key_ideas',
        content: suggestion.content,
        sourceThreadId: suggestion.sourceThreadId,
        sourceMessageId: '', // Empty = synthesized
        excerptStart: 0,
        excerptEnd: suggestion.content.length,
      });
    }

    // Validate all proposals
    const invalidProposals: string[] = [];
    for (const proposal of proposals) {
      const validation = validateProposal(proposal, messageMap);
      if (!validation.valid) {
        invalidProposals.push(`Proposal ${proposal.id}: ${validation.error}`);
      }
    }

    if (invalidProposals.length > 0) {
      console.error('[PROPOSALS] Invalid proposals detected:', invalidProposals);
      throw new Error(`Invalid proposals generated: ${invalidProposals.join('; ')}`);
    }

    console.log(`[PROPOSALS] Generated ${threadPreviews.length} thread previews, cross-thread section, and ${proposals.length} proposals`);
    return { threadPreviews, crossThread, proposals };

  } catch (error: any) {
    console.error('[PROPOSALS] OpenAI error:', error.message);
    // Re-throw with clear error message
    const isDev = process.env.NODE_ENV === 'development';
    const errorMessage = isDev
      ? 'LLM disabled: set OPENAI_API_KEY in .env.local'
      : 'LLM service unavailable. Please contact support.';
    throw new Error(errorMessage);
  }
}

/**
 * Stub implementation (fallback when OpenAI is not available)
 */
async function generateSynthesisPreviewStub(
  selectedThreadIds: string[],
  intent?: string
): Promise<{ 
  threadPreviews: ThreadPreview[]; 
  crossThread: CrossThreadSection;
  proposals: Proposal[] 
}> {

  const threads = await getAllThreads();
  const threadMap = new Map<string, Thread>();
  threads.forEach(t => threadMap.set(t.id, t));

  const threadPreviews: ThreadPreview[] = [];
  const allUserMessages: Array<{ threadId: string; message: Message }> = [];

  // Process each thread
  for (const threadId of selectedThreadIds) {
    const thread = threadMap.get(threadId);
    if (!thread) {
      console.warn(`[PROPOSALS] Thread ${threadId} not found, skipping`);
      continue;
    }

    const messages = await getThreadMessages(threadId);
    const userMessages = messages.filter(m => m.role === 'user');
    
    // Collect user messages for cross-thread analysis
    userMessages.forEach(msg => {
      allUserMessages.push({ threadId, message: msg });
    });

    // STUB: Extract key ideas (3-6 bullets from user messages)
    const keyIdeas: string[] = [];
    const recentUserMessages = userMessages.slice(-4);
    for (const msg of recentUserMessages.slice(0, 6)) {
      const firstSentence = msg.content.split(/[.!?]/)[0].trim();
      if (firstSentence.length > 15 && firstSentence.length < 180) {
        keyIdeas.push(firstSentence);
      }
    }
    // Ensure 3-6 items
    while (keyIdeas.length < 3 && messages.length > 0) {
      const msg = messages[Math.min(keyIdeas.length, messages.length - 1)];
      const excerpt = msg.content.substring(0, 120).trim();
      if (excerpt && !keyIdeas.includes(excerpt)) {
        keyIdeas.push(excerpt);
      }
    }
    const finalKeyIdeas = keyIdeas.slice(0, 6);

    // STUB: Extract tensions/questions (1-2)
    const tensions: string[] = [];
    
    // Look for questions
    for (const msg of userMessages.slice(-3)) {
      if (tensions.length >= 2) break;
      if (msg.content.includes('?')) {
        const question = msg.content.split('?')[0].trim() + '?';
        if (question.length > 20 && question.length < 150) {
          tensions.push(question);
        }
      }
    }
    
    // Look for uncertainty markers
    if (tensions.length < 2) {
      for (const msg of userMessages.slice(-2)) {
        if (tensions.length >= 2) break;
        const lower = msg.content.toLowerCase();
        if ((lower.includes('wonder') || lower.includes('uncertain') || lower.includes('not sure')) && msg.content.length > 30) {
          const tension = msg.content.substring(0, 120).trim();
          if (tension && !tensions.includes(tension)) {
            tensions.push(tension);
          }
        }
      }
    }
    
    // Look for contrasting statements
    if (tensions.length < 2 && userMessages.length >= 2) {
      const msg1 = userMessages[userMessages.length - 2];
      const msg2 = userMessages[userMessages.length - 1];
      if (msg1.content.length > 30 && msg2.content.length > 30) {
        tensions.push(`How do "${msg1.content.substring(0, 60)}..." and "${msg2.content.substring(0, 60)}..." relate?`);
      }
    }
    
    // Ensure at least 1
    if (tensions.length === 0 && userMessages.length > 0) {
      tensions.push(`What are the implications of: "${userMessages[userMessages.length - 1].content.substring(0, 80)}..."?`);
    }
    const finalTensions = tensions.slice(0, 2);

    // STUB: Extract notable quotes (max 2)
    const notableQuotes: string[] = [];
    for (const msg of userMessages.slice(-3)) {
      if (notableQuotes.length >= 2) break;
      const quote = msg.content.substring(0, 100).trim();
      if (quote.length > 30 && quote.length < 100) {
        notableQuotes.push(quote);
      }
    }

    threadPreviews.push({
      threadId: thread.id,
      title: thread.title,
      createdAt: thread.createdAt,
      keyIdeas: finalKeyIdeas,
      tensions: finalTensions,
      notableQuotes: notableQuotes.length > 0 ? notableQuotes : undefined,
    });
  }

  // STUB: Generate cross-thread synthesis
  const crossThread: CrossThreadSection = {
    overlaps: [
      `Multiple threads discuss similar themes around ${threadPreviews.length > 0 ? threadPreviews[0].title : 'core topics'}`,
      `Common focus on problem-solving and idea exploration`,
      `Shared interest in understanding relationships between concepts`,
      `Repeated patterns of questioning and analysis`,
    ].slice(0, 4),
    conflicts: [
      `Different approaches to the same problem`,
      `Varying perspectives on key decisions`,
    ].slice(0, 3),
    openQuestions: [
      `How do these threads connect?`,
      `What patterns emerge across discussions?`,
      `What unresolved questions remain?`,
      `What actions should follow from these insights?`,
    ].slice(0, 4),
  };

  // Build message map for validation
  const messageMap = new Map<string, Message>();
  for (const threadId of selectedThreadIds) {
    const messages = await getThreadMessages(threadId);
    messages.forEach(msg => messageMap.set(msg.id, msg));
  }

  // Generate grounded excerpt proposals from real message spans
  const proposals: Proposal[] = [];
  let proposalCounter = 0;

  // Process each thread to extract grounded excerpts
  for (const threadId of selectedThreadIds) {
    if (proposals.length >= 20) break;
    
    const messages = await getThreadMessages(threadId);
    const userMessages = messages.filter(m => m.role === 'user');
    const recentMessages = userMessages.slice(-4); // Last 4 user messages

    // Extract key ideas as exact excerpts (first 240 chars of recent messages)
    for (const msg of recentMessages.slice(0, 3)) {
      if (proposals.length >= 20) break;
      if (msg.content.length < 20) continue;

      const excerptLength = Math.min(240, msg.content.length);
      const excerptStart = 0;
      const excerptEnd = excerptLength;
      const excerptContent = msg.content.substring(excerptStart, excerptEnd);

      proposals.push({
        id: `p_${threadId}_msg_${msg.id}_${proposalCounter++}`,
        group: 'key_ideas',
        content: excerptContent,
        sourceThreadId: threadId,
        sourceMessageId: msg.id,
        excerptStart,
        excerptEnd,
      });
    }

    // Extract tensions/questions as exact excerpts (questions or uncertainty markers)
    for (const msg of recentMessages.slice(0, 2)) {
      if (proposals.length >= 20) break;
      
      let excerptStart = 0;
      let excerptEnd = 0;
      let excerptContent = '';

      // Look for question mark
      const questionIndex = msg.content.indexOf('?');
      if (questionIndex >= 0) {
        excerptStart = Math.max(0, questionIndex - 100);
        excerptEnd = Math.min(msg.content.length, questionIndex + 1);
        excerptContent = msg.content.substring(excerptStart, excerptEnd);
      } else {
        // Look for uncertainty keywords
        const lower = msg.content.toLowerCase();
        const uncertaintyKeywords = ['wonder', 'uncertain', 'not sure', 'maybe', 'perhaps'];
        for (const keyword of uncertaintyKeywords) {
          const keywordIndex = lower.indexOf(keyword);
          if (keywordIndex >= 0) {
            excerptStart = Math.max(0, keywordIndex - 50);
            excerptEnd = Math.min(msg.content.length, keywordIndex + keyword.length + 100);
            excerptContent = msg.content.substring(excerptStart, excerptEnd);
            break;
          }
        }
      }

      if (excerptContent.length >= 20 && excerptContent.length <= 200) {
        proposals.push({
          id: `p_${threadId}_msg_${msg.id}_tension_${proposalCounter++}`,
          group: 'tensions',
          content: excerptContent,
          sourceThreadId: threadId,
          sourceMessageId: msg.id,
          excerptStart,
          excerptEnd,
        });
      }
    }

    // Extract notable quotes (exact excerpts, max 100 chars)
    for (const msg of recentMessages.slice(0, 2)) {
      if (proposals.length >= 20) break;
      if (msg.content.length < 30) continue;

      // Find best excerpt (first sentence or first 100 chars)
      const sentenceEnd = msg.content.search(/[.!?]/);
      const excerptLength = sentenceEnd >= 0 && sentenceEnd < 100 
        ? sentenceEnd + 1 
        : Math.min(100, msg.content.length);
      
      const excerptStart = 0;
      const excerptEnd = excerptLength;
      const excerptContent = msg.content.substring(excerptStart, excerptEnd);

      if (excerptContent.length >= 30) {
        proposals.push({
          id: `p_${threadId}_msg_${msg.id}_quote_${proposalCounter++}`,
          group: 'key_ideas',
          content: excerptContent,
          sourceThreadId: threadId,
          sourceMessageId: msg.id,
          excerptStart,
          excerptEnd,
        });
      }
    }
  }

  // Cross-thread overlaps (synthesized - no sourceMessageId)
  for (const overlap of crossThread.overlaps.slice(0, 3)) {
    if (proposals.length >= 20) break;
    proposals.push({
      id: `p_cross_overlap_${proposalCounter++}`,
      group: 'key_ideas',
      content: overlap,
      sourceThreadId: selectedThreadIds[0] || '',
      sourceMessageId: '', // Empty = synthesized
      excerptStart: 0,
      excerptEnd: overlap.length,
    });
  }

  // Validate all proposals
  const invalidProposals: string[] = [];
  for (const proposal of proposals) {
    const validation = validateProposal(proposal, messageMap);
    if (!validation.valid) {
      invalidProposals.push(`Proposal ${proposal.id}: ${validation.error}`);
    }
  }

  if (invalidProposals.length > 0) {
    console.error('[PROPOSALS] Invalid stub proposals detected:', invalidProposals);
    throw new Error(`Invalid stub proposals generated: ${invalidProposals.join('; ')}`);
  }

  console.log(`[PROPOSALS] Generated ${threadPreviews.length} thread previews, cross-thread section, and ${proposals.length} proposals`);
  return { threadPreviews, crossThread, proposals };
}
