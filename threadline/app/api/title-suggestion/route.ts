import { NextResponse } from 'next/server';
import { generateChatReply } from '@/lib/ai/openai';
import { OPENAI_PAGE_MODEL } from '@/lib/env';

// Simple in-memory cache keyed by preview content hash
const titleCache = new Map<string, { title: string; alternatives?: string[]; timestamp: number }>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Simple hash function for cache key
function hashPreview(previewTitle?: string, sectionTitles?: string[], threadTitles?: string[]): string {
  const parts = [
    previewTitle || '',
    (sectionTitles || []).join('|'),
    (threadTitles || []).sort().join('|'),
  ];
  return parts.join('::');
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { previewTitle, sectionTitles, threadTitles, threadSnippets } = body;

    // Build cache key
    const cacheKey = hashPreview(previewTitle, sectionTitles, threadTitles);
    const cached = titleCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({ ok: true, title: cached.title, alternatives: cached.alternatives });
    }

    // Build context for title generation
    const contextParts: string[] = [];
    
    if (previewTitle) {
      contextParts.push(`Preview title: ${previewTitle}`);
    }
    
    if (sectionTitles && sectionTitles.length > 0) {
      contextParts.push(`Section headings: ${sectionTitles.join(', ')}`);
    }
    
    if (threadTitles && threadTitles.length > 0) {
      contextParts.push(`Source threads: ${threadTitles.join(', ')}`);
    }
    
    if (threadSnippets && threadSnippets.length > 0) {
      contextParts.push(`Thread snippets:\n${threadSnippets.map((s: string, i: number) => `- ${s}`).join('\n')}`);
    }

    const systemPrompt = `You are a document title generator. Generate a concise, descriptive title for a synthesis page.

Constraints:
- Produce a topic label, not a sentence
- 3-7 words, <= 42 characters
- Title Case
- No dates
- No punctuation (allow &)
- Avoid starters: How, What, Why, Ok, We, Testing, Lets, I, My
- Prefer nouns/compact phrases

Context:
${contextParts.join('\n')}

Return ONLY valid JSON:
{"title":"...", "alternatives":["...","..."]}`;

    try {
      // Use page model or fallback to chat model
      const model = OPENAI_PAGE_MODEL || 'gpt-4o-mini';
      const result = await generateChatReply({
        messages: [
          {
            role: 'user',
            content: systemPrompt,
          },
        ],
        stream: false,
        model,
      });

      // Parse JSON response
      let titleData: { title: string; alternatives?: string[] };
      try {
        // Try to extract JSON from response (handle markdown code blocks)
        const content = result.content.trim();
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          titleData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch (parseError) {
        console.error('[TITLE-SUGGESTION] Failed to parse JSON:', result.content);
        // Fallback: use first line as title
        const firstLine = result.content.split('\n')[0].trim().replace(/^["']|["']$/g, '');
        titleData = { title: firstLine || 'New Page' };
      }

      // Validate and clean title
      let title = titleData.title || 'New Page';
      title = title.trim();
      
      // Enforce constraints
      if (title.length > 42) {
        title = title.substring(0, 42).trim();
      }
      
      // Remove unwanted starters
      const unwantedStarters = ['How ', 'What ', 'Why ', 'Ok ', 'We ', 'Testing ', 'Lets ', 'I ', 'My '];
      for (const starter of unwantedStarters) {
        if (title.startsWith(starter)) {
          title = title.substring(starter.length).trim();
          break;
        }
      }
      
      // Remove trailing punctuation (except &)
      title = title.replace(/[.,;:!?]+$/, '').trim();
      
      // Title Case
      title = title
        .split(/\s+/)
        .map(word => {
          if (word.length === 0) return word;
          return word[0].toUpperCase() + word.slice(1).toLowerCase();
        })
        .join(' ');

      const alternatives = (titleData.alternatives || [])
        .slice(0, 3)
        .map((alt: string) => alt.trim())
        .filter((alt: string) => alt.length > 0 && alt.length <= 42);

      // Cache results
      titleCache.set(cacheKey, {
        title,
        alternatives: alternatives.length > 0 ? alternatives : undefined,
        timestamp: Date.now(),
      });

      // Clean old cache entries (keep last 50)
      if (titleCache.size > 50) {
        const entries = Array.from(titleCache.entries());
        entries.sort((a, b) => b[1].timestamp - a[1].timestamp);
        titleCache.clear();
        entries.slice(0, 50).forEach(([key, value]) => {
          titleCache.set(key, value);
        });
      }

      return NextResponse.json({ ok: true, title, alternatives: alternatives.length > 0 ? alternatives : undefined });
    } catch (error: any) {
      console.error('[TITLE-SUGGESTION] Error generating title:', error.message);
      // Return fallback title
      return NextResponse.json({
        ok: true,
        title: previewTitle || (sectionTitles && sectionTitles.length > 0 ? sectionTitles[0] : 'New Page'),
      });
    }
  } catch (error: any) {
    console.error('[TITLE-SUGGESTION] Error:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to generate title suggestion' },
      { status: 500 }
    );
  }
}
