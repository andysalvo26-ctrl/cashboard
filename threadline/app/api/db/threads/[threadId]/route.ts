import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/auth';
import { getThread, updateThread } from '@/lib/db';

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
    const thread = await getThread(user.id, threadId);
    
    if (!thread) {
      return NextResponse.json({ ok: false, error: 'Thread not found' }, { status: 404 });
    }

    // Transform to match expected format
    const formattedThread = {
      id: thread.id,
      title: thread.title || 'New chat',
      createdAt: new Date(thread.created_at).getTime(),
      updatedAt: new Date(thread.updated_at).getTime(),
      lastActivityAt: new Date(thread.last_activity_at).getTime(),
      summary: thread.summary,
      archived: thread.archived,
    };

    return NextResponse.json({ ok: true, thread: formattedThread });
  } catch (error: any) {
    console.error('[API-DB-THREAD] Error getting thread:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get thread' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { threadId } = await params;
    const updates = await request.json();
    
    const thread = await updateThread(user.id, threadId, updates);
    
    if (!thread) {
      return NextResponse.json({ ok: false, error: 'Thread not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, thread });
  } catch (error: any) {
    console.error('[API-DB-THREAD] Error updating thread:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to update thread' },
      { status: 500 }
    );
  }
}
