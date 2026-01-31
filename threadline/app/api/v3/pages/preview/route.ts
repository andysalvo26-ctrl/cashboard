import { NextResponse } from 'next/server';
import { generatePageDraftFromThreads } from '@/lib/page-draft';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { threadIds, intent } = body;

    if (!threadIds || !Array.isArray(threadIds) || threadIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Please select at least one thread' },
        { status: 400 }
      );
    }

    // Validate: check if selected threads have messages
    const { getAllThreads, getThreadMessages } = await import('@/lib/threads');
    const allThreads = await getAllThreads();
    const validThreadIds: string[] = [];
    
    for (const threadId of threadIds) {
      const thread = allThreads.find(t => t.id === threadId);
      if (!thread) {
        console.warn(`[V3-PREVIEW-API] Thread ${threadId} not found, skipping`);
        continue;
      }
      const messages = await getThreadMessages(threadId);
      if (messages.length === 0) {
        console.warn(`[V3-PREVIEW-API] Thread ${threadId} has no messages, skipping`);
        continue;
      }
      validThreadIds.push(threadId);
    }

    if (validThreadIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Selected threads have no messages. Please select threads with conversation history.' },
        { status: 400 }
      );
    }

    // Validate prompt: if provided and too short, provide guidance (not strict blocking)
    if (intent && typeof intent === 'string' && intent.trim().length > 0 && intent.trim().length < 6) {
      // Allow it but log for potential improvement
      console.log(`[V3-PREVIEW-API] Prompt is very short (${intent.trim().length} chars), may produce generic results`);
    }

    console.log(`[V3-PREVIEW-API] Generating page preview for ${validThreadIds.length} threads`);

    try {
      const draft = await generatePageDraftFromThreads(validThreadIds, intent);
      
      return NextResponse.json({
        ok: true,
        draft,
        meta: {
          threadIds: validThreadIds,
          prompt: intent,
        },
      });
    } catch (error: any) {
      if (error.message && error.message.includes('OPENAI_API_KEY')) {
        return NextResponse.json(
          { ok: false, error: 'LLM unavailable: OPENAI_API_KEY not set' },
          { status: 503 }
        );
      }

      console.error('[V3-PREVIEW-API] Error generating page draft:', error.message);
      return NextResponse.json(
        { ok: false, error: error.message || 'Failed to generate page draft' },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('[V3-PREVIEW-API] Error generating preview:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to generate preview' },
      { status: 500 }
    );
  }
}
