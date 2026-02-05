import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/auth';
import { ensureFirstThread } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const user = await getCurrentUser();
    
    if (process.env.NODE_ENV === 'development') {
      console.log('[API-DB-ENSURE-THREAD] User:', user);
    }
    
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const thread = await ensureFirstThread(user.id);
    
    if (process.env.NODE_ENV === 'development') {
      console.log('[API-DB-ENSURE-THREAD] Thread:', thread?.id);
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
    console.error('[API-DB-ENSURE-THREAD] Error:', error.message, error);
    return NextResponse.json(
      { ok: false, error: 'Failed to ensure thread' },
      { status: 500 }
    );
  }
}
