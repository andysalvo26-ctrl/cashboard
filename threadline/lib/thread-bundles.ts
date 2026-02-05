import { getAllThreads, getThreadMessages, type Thread, type Message } from './threads';
import { listArtifacts } from './artifacts';
import { requireClient, resolveSuggestionsModel } from './ai/openai';

export interface ThreadBundle {
  id: string; // Unique ID per bundle
  threads: Thread[];
  score: number; // Internal: similarity score
  label: string; // Short title (e.g., "Work Project Summary")
  description: string; // One sentence suggestion
  defaultPrompt: string; // Pre-filled prompt for Page creation
  preselectedThreadIds: string[]; // Thread IDs (from threads[])
  topicChip?: string; // Optional visual tag (e.g., "Work")
  sharedKeywords: string[]; // Internal: keywords used for matching
  // New LLM-driven fields
  kind?: 'create_page' | 'ask_followup' | 'extract_decisions' | 'make_checklist' | 'name_thesis';
  why?: string; // <= 140 chars, references concrete detail from messages
  actionLabel?: string; // <= 24 chars, button text
  draftPrompt?: string; // Short prompt for generating Page or asking follow-up
  confidence?: number; // 0-1
}

/**
 * Generate LLM-driven suggestions with Google-product quality
 */
async function generateLLMSuggestions(
  threadsWithMessages: Array<{ thread: Thread; messages: Message[] }>,
  recentPages: Array<{ id: string; title: string }>
): Promise<ThreadBundle[]> {
  // Check if API key is available (same pattern as other files)
  if (!process.env.OPENAI_API_KEY || threadsWithMessages.length === 0) {
    return [];
  }

  try {
    const client = requireClient();
    const model = await resolveSuggestionsModel();

    // Prepare thread context (up to 3 most recent threads)
    const recentThreads = threadsWithMessages
      .sort((a, b) => {
        const aTime = (a.thread as any).lastActivityAt || a.thread.updatedAt || a.thread.createdAt || 0;
        const bTime = (b.thread as any).lastActivityAt || b.thread.updatedAt || b.thread.createdAt || 0;
        return bTime - aTime;
      })
      .slice(0, 3);

    // Build thread context strings
    const threadContexts = recentThreads.map(({ thread, messages }) => {
      const lastMessages = messages.slice(-12); // Last ~12 messages
      const messagesText = lastMessages
        .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');
      
      return `Thread: ${thread.title}
Thread ID: ${thread.id}
Created: ${new Date(thread.createdAt).toISOString()}
Updated: ${new Date(thread.updatedAt || thread.createdAt).toISOString()}
${thread.summary ? `Summary: ${thread.summary}\n` : ''}
Recent Messages:
${messagesText}`;
    }).join('\n\n---\n\n');

    // Build pages context (optional)
    const pagesContext = recentPages.length > 0
      ? `\n\nRecent Pages:\n${recentPages.map(p => `- ${p.title}`).join('\n')}`
      : '';

    const systemPrompt = `You are a helpful AI assistant that generates high-quality, actionable suggestions for a conversation-based knowledge management tool.

Your task is to analyze recent conversation threads and generate 3-5 suggestion cards that feel like Google product suggestions: specific, useful, and grounded in actual conversation content.

CRITICAL RULES:
1. Each suggestion MUST reference concrete details from the provided messages (no generic filler)
2. Titles must be 2-6 words, no punctuation if possible
3. "why" field must be <= 140 chars and reference a specific detail from the messages
4. "actionLabel" must be <= 24 chars
5. If content is thin, generate "ask_followup" suggestions that are still specific
6. NO generic defaults like "Synthesis summary" unless content is truly empty
7. Always return exactly 3-5 suggestions (never fewer if threads have messages)

Return ONLY valid JSON matching this exact schema:
{
  "suggestions": [
    {
      "id": "string (unique)",
      "title": "string (2-6 words, no punctuation)",
      "kind": "create_page" | "ask_followup" | "extract_decisions" | "make_checklist" | "name_thesis",
      "why": "string (<=140 chars, references concrete detail)",
      "actionLabel": "string (<=24 chars)",
      "threadIds": ["string"] (at least 1),
      "draftPrompt": "string (short prompt for Page or follow-up)",
      "confidence": 0-1
    }
  ]
}`;

    const userPrompt = `Analyze these recent conversation threads and generate 3-5 high-quality suggestions:

${threadContexts}${pagesContext}

Generate suggestions that are:
- Specific to the actual conversation content
- Actionable and useful
- Grounded in concrete details from the messages
- Varied in type (mix of create_page, ask_followup, extract_decisions, etc.)

Return ONLY the JSON object with suggestions array.`;

    const response = await client.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      response_format: { type: 'json_object' }
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      console.warn('[THREAD-BUNDLES] LLM returned empty content');
      return [];
    }

    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch (parseError) {
      console.error('[THREAD-BUNDLES] Failed to parse LLM JSON response:', parseError);
      return [];
    }

    const suggestions = parsed.suggestions || [];
    if (!Array.isArray(suggestions)) {
      console.warn('[THREAD-BUNDLES] LLM response missing suggestions array');
      return [];
    }

    // Convert to ThreadBundle format with validation
    const bundles: ThreadBundle[] = suggestions
      .filter((s: any) => {
        // Validate required fields
        return s && 
               typeof s.title === 'string' && 
               s.title.length > 0 &&
               Array.isArray(s.threadIds) && 
               s.threadIds.length > 0 &&
               typeof s.why === 'string' &&
               s.why.length > 0;
      })
      .map((s: any) => {
        const threadIds = s.threadIds || [];
        const threads = threadsWithMessages
          .filter(twm => threadIds.includes(twm.thread.id))
          .map(twm => twm.thread);

        // Ensure threadIds are valid (at least one thread found)
        if (threads.length === 0) {
          return null;
        }

        return {
          id: s.id || `llm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          threads,
          score: (s.confidence || 0.5) * 100,
          label: s.title || 'Untitled Suggestion',
          description: s.why || '',
          defaultPrompt: s.draftPrompt || '',
          preselectedThreadIds: threadIds.filter((id: string) => threads.some(t => t.id === id)),
          topicChip: undefined,
          sharedKeywords: [],
          kind: s.kind,
          why: s.why,
          actionLabel: s.actionLabel,
          draftPrompt: s.draftPrompt,
          confidence: s.confidence
        };
      })
      .filter((b): b is ThreadBundle => b !== null);

    console.log(`[THREAD-BUNDLES] LLM generated ${bundles.length} valid suggestions`);
    return bundles;

  } catch (error: any) {
    console.error('[THREAD-BUNDLES] Error generating LLM suggestions:', error.message);
    return [];
  }
}

/**
 * Generate suggestions using content-aware approach with LLM fallback
 */
export async function generateThreadBundles(maxBundles: number = 5): Promise<ThreadBundle[]> {
  const allThreads = await getAllThreads(false); // Exclude archived
  
  if (allThreads.length === 0) {
    return [];
  }

  // Sort by recency
  const now = Date.now();
  allThreads.sort((a, b) => {
    const aTime = (a as any).lastActivityAt || a.updatedAt || a.createdAt || 0;
    const bTime = (b as any).lastActivityAt || b.updatedAt || b.createdAt || 0;
    return bTime - aTime;
  });

  // Get recent threads (last 20 for performance)
  const recentThreads = allThreads.slice(0, 20);
  
  // Load messages for recent threads
  const threadsWithMessages: Array<{ thread: Thread; messages: Message[] }> = [];

  for (const thread of recentThreads) {
    if (!thread?.id) continue;
    
    try {
      const messages = await getThreadMessages(thread.id);
      // Only include threads with at least 1 message
      if (messages.length > 0) {
        threadsWithMessages.push({ thread, messages });
      }
    } catch (error) {
      console.warn(`[THREAD-BUNDLES] Error loading messages for thread ${thread.id}:`, error);
    }
  }
  
  if (threadsWithMessages.length === 0) {
    return [];
  }

  // Try LLM-driven generation first (if API key available)
  if (process.env.OPENAI_API_KEY && threadsWithMessages.length > 0) {
    try {
      // Get recent pages for context
      const recentPages = await listArtifacts()
        .then(pages => pages.slice(0, 5).map(p => ({ id: p.id, title: p.title })))
        .catch(() => []);

      const llmBundles = await generateLLMSuggestions(threadsWithMessages, recentPages);
      
      if (llmBundles.length >= 3) {
        console.log(`[THREAD-BUNDLES] LLM generated ${llmBundles.length} suggestions, using LLM results`);
        return llmBundles.slice(0, maxBundles);
      } else if (llmBundles.length > 0) {
        console.log(`[THREAD-BUNDLES] LLM generated only ${llmBundles.length} suggestions, will supplement with fallback`);
        // Continue to fallback to supplement
      } else {
        console.log(`[THREAD-BUNDLES] LLM returned empty, falling back to heuristic`);
      }
    } catch (error: any) {
      console.error('[THREAD-BUNDLES] LLM generation failed, falling back:', error.message);
      // Continue to fallback
    }
  }

  // Fallback: simple heuristic-based generation (existing logic)
  // This ensures we always return suggestions even without LLM
  const bundles: ThreadBundle[] = [];
  const usedThreadIds = new Set<string>();

  // Simple: create suggestions from most recent threads
  const threadsToSuggest = threadsWithMessages
    .filter(twm => !usedThreadIds.has(twm.thread.id))
    .slice(0, Math.min(maxBundles, threadsWithMessages.length));

  for (const { thread, messages } of threadsToSuggest) {
    if (bundles.length >= maxBundles) break;
    
    const userMessages = messages.filter(m => m.role === 'user');
    const lastUserMessage = userMessages[userMessages.length - 1];
    const lastContent = lastUserMessage?.content?.substring(0, 100) || '';

    bundles.push({
      id: `fallback_${thread.id}_${Date.now()}`,
      threads: [thread],
      score: 50,
      label: `Create Page from ${thread.title}`,
      description: lastContent ? `Based on: ${lastContent}...` : `Create a Page from "${thread.title}"`,
      defaultPrompt: `Synthesize key ideas and decisions from this thread`,
      preselectedThreadIds: [thread.id],
      topicChip: undefined,
      sharedKeywords: []
    });
    
    usedThreadIds.add(thread.id);
  }

  return bundles;
}
