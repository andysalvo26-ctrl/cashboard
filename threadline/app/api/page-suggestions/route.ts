import { NextResponse } from 'next/server';
import { getThread, getThreadMessages } from '@/lib/threads';
import { generateChatReply } from '@/lib/ai/openai';

// Simple in-memory cache keyed by sorted thread IDs
const suggestionsCache = new Map<string, { suggestions: string[]; timestamp: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { threadIds } = body;

    if (!threadIds || !Array.isArray(threadIds) || threadIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'threadIds must be a non-empty array' },
        { status: 400 }
      );
    }

    // Check cache
    const cacheKey = threadIds.sort().join(',');
    const cached = suggestionsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({ ok: true, suggestions: cached.suggestions });
    }

    // Fetch thread titles and last user messages
    const threadContexts: string[] = [];
    for (const threadId of threadIds) {
      const thread = await getThread(threadId);
      if (!thread) continue;

      const messages = await getThreadMessages(threadId);
      const userMessages = messages.filter(m => m.role === 'user');
      const lastUserMessage = userMessages[userMessages.length - 1];
      
      const context = `Thread: "${thread.title}"${lastUserMessage ? `\nLast message: ${lastUserMessage.content.substring(0, 150)}` : ''}`;
      threadContexts.push(context);
    }

    if (threadContexts.length === 0) {
      return NextResponse.json({ ok: true, suggestions: [] });
    }

    // Generate suggestions using fast model
    const prompt = `Based on these threads, suggest 3-5 concise prompts (one sentence each) for creating a synthesis page. Make them specific and actionable.

${threadContexts.join('\n\n')}

Return only the prompts, one per line, no numbering.`;

    try {
      const result = await generateChatReply({
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        stream: false,
        model: 'gpt-4o-mini', // Use fast model
      });

      const suggestions = result.content
        .split('\n')
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.match(/^\d+[\.\)]/)) // Remove numbering
        .slice(0, 5); // Max 5 suggestions

      // Cache results
      suggestionsCache.set(cacheKey, {
        suggestions,
        timestamp: Date.now(),
      });

      // Clean old cache entries (keep last 50)
      if (suggestionsCache.size > 50) {
        const entries = Array.from(suggestionsCache.entries());
        entries.sort((a, b) => b[1].timestamp - a[1].timestamp);
        suggestionsCache.clear();
        entries.slice(0, 50).forEach(([key, value]) => {
          suggestionsCache.set(key, value);
        });
      }

      return NextResponse.json({ ok: true, suggestions });
    } catch (error: any) {
      console.error('[PAGE-SUGGESTIONS] Error generating suggestions:', error.message);
      // Return fallback suggestions
      return NextResponse.json({
        ok: true,
        suggestions: [
          'Create a synthesis summary',
          'Identify key themes and patterns',
          'Extract actionable insights',
        ],
      });
    }
  } catch (error: any) {
    console.error('[PAGE-SUGGESTIONS] Error:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to generate suggestions' },
      { status: 500 }
    );
  }
}
