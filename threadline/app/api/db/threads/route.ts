import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/auth';
import { listThreads, createThread } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const includeArchived = url.searchParams.get('includeArchived') === 'true';
    
    const threads = await listThreads(user.id, includeArchived);
    
    // Transform to match expected format
    const formattedThreads = threads.map(t => ({
      id: t.id,
      title: t.title || 'New chat',
      createdAt: new Date(t.created_at).getTime(),
      updatedAt: new Date(t.updated_at).getTime(),
      lastActivityAt: new Date(t.last_activity_at).getTime(),
      summary: t.summary,
      archived: t.archived,
    }));

    return NextResponse.json(
      { ok: true, threads: formattedThreads },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (error: any) {
    console.error('[API-DB-THREADS] Error getting threads:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get threads' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { title } = await request.json().catch(() => ({}));
    
    const thread = await createThread(user.id, title);
    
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
    console.error('[API-DB-THREADS] Error creating thread:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create thread' },
      { status: 500 }
    );
  }
}
