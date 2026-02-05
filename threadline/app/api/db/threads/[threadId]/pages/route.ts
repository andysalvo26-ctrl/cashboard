import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/auth';
import { getAttachedSources, attachSourceToThread, getThread, getSource } from '@/lib/db';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * GET /api/db/threads/[threadId]/pages
 * List pages attached to this thread
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { threadId } = await params;
    
    // Verify thread exists and belongs to user
    const thread = await getThread(user.id, threadId);
    if (!thread) {
      return NextResponse.json(
        { ok: false, error: 'Thread not found' },
        { status: 404 }
      );
    }

    const attachedPages = await getAttachedSources(user.id, threadId);
    
    // Transform to expected format
    const pages = attachedPages.map(p => ({
      id: p.id,
      title: p.title,
      updatedAt: new Date(p.updated_at).getTime(),
    }));

    return NextResponse.json({ ok: true, pages });
  } catch (error: any) {
    console.error('[API-THREAD-PAGES] Error getting attached pages:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get attached pages' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/db/threads/[threadId]/pages
 * Attach a page to this thread
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { threadId } = await params;
    const { pageId } = await request.json();

    if (!pageId || typeof pageId !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'pageId is required' },
        { status: 400 }
      );
    }

    // Verify thread exists and belongs to user
    const thread = await getThread(user.id, threadId);
    if (!thread) {
      return NextResponse.json(
        { ok: false, error: 'Thread not found' },
        { status: 404 }
      );
    }

    // Verify page exists and belongs to user
    const page = await getSource(user.id, pageId);
    if (!page) {
      return NextResponse.json(
        { ok: false, error: 'Page not found' },
        { status: 404 }
      );
    }

    // Attach page to thread
    await attachSourceToThread(user.id, threadId, pageId);

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[API-THREAD-PAGES] Error attaching page:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to attach page' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/db/threads/[threadId]/pages
 * Detach a page from this thread
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { threadId } = await params;
    const { pageId } = await request.json();

    if (!pageId || typeof pageId !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'pageId is required' },
        { status: 400 }
      );
    }

    // Delete the attachment
    const supabase = await createClient();
    const { error } = await supabase
      .from('thread_sources')
      .delete()
      .eq('thread_id', threadId)
      .eq('source_id', pageId)
      .eq('user_id', user.id);

    if (error) {
      console.error('[API-THREAD-PAGES] Error detaching page:', error);
      throw error;
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[API-THREAD-PAGES] Error detaching page:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to detach page' },
      { status: 500 }
    );
  }
}
