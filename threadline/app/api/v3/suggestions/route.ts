import { NextResponse } from 'next/server';
import { generateThreadBundles, type ThreadBundle } from '@/lib/thread-bundles';
import { getAllThreads, getThreadMessages } from '@/lib/threads';

// Prevent caching to ensure fresh suggestions
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Fallback suggestion generation: creates simple bundles from recent threads
 * without requiring LLM or complex similarity calculations.
 */
async function generateFallbackBundles(maxBundles: number = 5): Promise<ThreadBundle[]> {
  try {
    const allThreads = await getAllThreads();
    
    // Filter: non-archived threads with at least 2 messages (prefer active threads)
    const qualifyingThreads: Array<{ thread: any; messages: any[]; userMessages: any[] }> = [];
    for (const thread of allThreads) {
      if (thread.archived) continue;
      const messages = await getThreadMessages(thread.id);
      if (messages.length >= 2) {
        const userMessages = messages.filter(m => m.role === 'user');
        qualifyingThreads.push({ thread, messages, userMessages });
      }
    }
    
    if (qualifyingThreads.length === 0) {
      return [];
    }
    
    // Sort by recency (updatedAt desc, not createdAt) - prefer recently active threads
    qualifyingThreads.sort((a, b) => {
      const aTime = a.thread.lastActivityAt || a.thread.updatedAt || a.thread.createdAt || 0;
      const bTime = b.thread.lastActivityAt || b.thread.updatedAt || b.thread.createdAt || 0;
      return bTime - aTime;
    });
    
    // Generate bundles: if only 1 thread, create 3 bundles for it; otherwise 1 per thread up to maxBundles
    const bundles: ThreadBundle[] = [];
    const labels = ['Synthesis summary', 'Action plan', 'Open questions', 'Key decisions', 'Discussion points'];
    
    if (qualifyingThreads.length === 1) {
      // Single thread: create 3 bundles with different prompts
      const { thread, messages, userMessages } = qualifyingThreads[0];
      const lastUserMessages = userMessages.slice(-2).map(m => m.content.substring(0, 100)).join(' ');
      
      for (let i = 0; i < 3 && i < maxBundles; i++) {
        const label = labels[i];
        let description: string;
        let defaultPrompt: string;
        
        if (thread.summary) {
          description = `Create a Page from "${thread.title}"`;
          defaultPrompt = `Create a concise synthesis of the key ideas and decisions from this thread.`;
        } else if (lastUserMessages) {
          description = `Synthesize content from "${thread.title}"`;
          defaultPrompt = `Create a concise synthesis based on: ${lastUserMessages}...`;
        } else {
          description = `Synthesize content from "${thread.title}"`;
          defaultPrompt = `Create a concise synthesis of the key ideas and decisions from this thread.`;
        }
        
        bundles.push({
          id: `fallback:${thread.id}:${i}:${Date.now()}`,
          threads: [thread],
          score: 0,
          label,
          description,
          defaultPrompt,
          preselectedThreadIds: [thread.id],
          topicChip: undefined, // No topic chip for fallback
          sharedKeywords: [],
        });
      }
    } else {
      // Multiple threads: create 1 bundle per thread (up to maxBundles)
      // If we have 2 threads, we get 2 bundles; if 3+, we get at least 3 (up to maxBundles)
      const threadsToBundle = qualifyingThreads.slice(0, maxBundles);
      
      threadsToBundle.forEach(({ thread, messages, userMessages }, index) => {
        const label = labels[index % labels.length];
        const lastUserMessages = userMessages.slice(-2).map(m => m.content.substring(0, 100)).join(' ');
        
        let description: string;
        let defaultPrompt: string;
        
        if (thread.summary) {
          description = `Create a Page from "${thread.title}"`;
          defaultPrompt = `Create a concise synthesis of the key ideas and decisions from this thread.`;
        } else if (lastUserMessages) {
          description = `Synthesize content from "${thread.title}"`;
          defaultPrompt = `Create a concise synthesis based on: ${lastUserMessages}...`;
        } else {
          description = `Synthesize content from "${thread.title}"`;
          defaultPrompt = `Create a concise synthesis of the key ideas and decisions from this thread.`;
        }
        
        bundles.push({
          id: `fallback:${thread.id}:${Date.now()}`,
          threads: [thread],
          score: 0,
          label,
          description,
          defaultPrompt,
          preselectedThreadIds: [thread.id],
          topicChip: undefined,
          sharedKeywords: [],
        });
      });
    }
    
    return bundles;
  } catch (error: any) {
    console.error('[V3-SUGGESTIONS-API] Error in fallback generation:', error.message);
    console.error('[V3-SUGGESTIONS-API] Fallback error stack:', error.stack);
    return [];
  }
}

/**
 * Validate bundle shape to ensure required fields are present
 */
function validateBundles(bundles: any[]): ThreadBundle[] {
  return bundles.filter(bundle => {
    return (
      bundle &&
      typeof bundle.id === 'string' &&
      typeof bundle.label === 'string' &&
      typeof bundle.description === 'string' &&
      typeof bundle.defaultPrompt === 'string' &&
      Array.isArray(bundle.preselectedThreadIds) &&
      bundle.preselectedThreadIds.length > 0
    );
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const maxBundles = parseInt(url.searchParams.get('maxBundles') || '5', 10);
  
  let bundles: ThreadBundle[] = [];
  
  // Try real generator first
  try {
    console.log('[V3-SUGGESTIONS-API] Attempting real suggestion generation');
    bundles = await generateThreadBundles(maxBundles);
    
    // Validate bundles
    bundles = validateBundles(bundles);
    
    if (bundles.length > 0) {
      console.log(`[V3-SUGGESTIONS-API] Generated ${bundles.length} bundles successfully`);
      return NextResponse.json(
        {
          ok: true,
          bundles,
        },
        {
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
          },
        }
      );
    } else {
      console.log('[V3-SUGGESTIONS-API] Real generator returned empty, falling back');
    }
  } catch (error: any) {
    console.error('[V3-SUGGESTIONS-API] Error in real generator:', error.message);
    console.error('[V3-SUGGESTIONS-API] Error stack:', error.stack);
    console.log('[V3-SUGGESTIONS-API] Falling back to fallback generation');
  }
  
  // Fallback: generate simple bundles from recent threads
  try {
    bundles = await generateFallbackBundles(maxBundles);
    bundles = validateBundles(bundles);
    
    console.log(`[V3-SUGGESTIONS-API] Fallback generated ${bundles.length} bundles`);
    
    // Ensure we return at least 3 bundles if threads exist (fallback should handle this)
    // But if fallback also fails, we'll return what we have
  } catch (error: any) {
    console.error('[V3-SUGGESTIONS-API] Error in fallback generation:', error.message);
    console.error('[V3-SUGGESTIONS-API] Fallback error stack:', error.stack);
    bundles = [];
  }
  
  // Always return 200 with ok:true, even if bundles is empty
  return NextResponse.json(
    {
      ok: true,
      bundles,
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    }
  );
}
