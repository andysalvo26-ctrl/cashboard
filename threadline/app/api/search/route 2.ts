import { NextResponse } from 'next/server';
import { getAllThreads, getAllMessages } from '@/lib/threads';
import { listArtifacts } from '@/lib/artifacts';

export async function GET(request: Request) {
  try {

    const url = new URL(request.url);
    const query = url.searchParams.get('q');
    
    if (!query || query.trim().length === 0) {
      return NextResponse.json({
        ok: true,
        threads: [],
        messages: [],
        pages: [],
      });
    }

    const searchTerm = query.toLowerCase().trim();
    const results = {
      threads: [] as Array<{ id: string; title: string; match: string }>,
      messages: [] as Array<{ id: string; threadId: string; threadTitle: string; content: string; match: string }>,
      pages: [] as Array<{ id: string; title: string; match: string }>,
    };

    // Search threads (titles) - include archived in search results
    const allThreads = await getAllThreads(true); // Include archived for search
    for (const thread of allThreads) {
      if (thread.title.toLowerCase().includes(searchTerm)) {
        results.threads.push({
          id: thread.id,
          title: thread.title,
          match: thread.title,
        });
      }
    }
    
    // Filter archived threads from messages search (only search messages from non-archived threads)
    const nonArchivedThreadIds = new Set(
      allThreads.filter(t => !t.archived).map(t => t.id)
    );

    // Search messages (content snippets)
    const allMessages = await getAllMessages();
    const threadMap = new Map<string, { title: string }>();
    
    // Build thread map for message results
    for (const thread of allThreads) {
      threadMap.set(thread.id, { title: thread.title });
    }

    for (const message of allMessages) {
      // Only search messages from non-archived threads
      if (!nonArchivedThreadIds.has(message.threadId)) {
        continue;
      }
      
      if (message.content.toLowerCase().includes(searchTerm)) {
        const thread = threadMap.get(message.threadId);
        if (thread) {
          // Extract snippet around match (first 150 chars)
          const contentLower = message.content.toLowerCase();
          const matchIndex = contentLower.indexOf(searchTerm);
          const snippetStart = Math.max(0, matchIndex - 20);
          const snippetEnd = Math.min(message.content.length, matchIndex + searchTerm.length + 130);
          const snippet = message.content.substring(snippetStart, snippetEnd);
          
          results.messages.push({
            id: message.id,
            threadId: message.threadId,
            threadTitle: thread.title,
            content: snippet,
            match: snippet,
          });
        }
      }
    }

    // Search pages (titles)
    const pages = await listArtifacts();
    for (const page of pages) {
      if (page.title.toLowerCase().includes(searchTerm)) {
        results.pages.push({
          id: page.id,
          title: page.title,
          match: page.title,
        });
      }
    }

    // Limit results (top 10 per category)
    results.threads = results.threads.slice(0, 10);
    results.messages = results.messages.slice(0, 10);
    results.pages = results.pages.slice(0, 10);

    return NextResponse.json({
      ok: true,
      ...results,
    });
  } catch (error: any) {
    console.error('[SEARCH-API] Error searching:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to search' },
      { status: 500 }
    );
  }
}
