import { NextResponse } from 'next/server';
import { getThread, updateThreadTitle, archiveThread, unarchiveThread } from '@/lib/threads';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    const thread = await getThread(threadId);
    
    if (!thread) {
      return NextResponse.json(
        { ok: false, error: 'Thread not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, thread });
  } catch (error: any) {
    console.error('[V3-THREADS-API] Error getting thread:', error.message);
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
    const { threadId } = await params;
    const body = await request.json();
    
    if (body.title !== undefined) {
      const updated = await updateThreadTitle(threadId, body.title);
      if (!updated) {
        return NextResponse.json(
          { ok: false, error: 'Thread not found' },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true, thread: updated });
    }
    
    if (body.archived !== undefined) {
      const updated = body.archived
        ? await archiveThread(threadId)
        : await unarchiveThread(threadId);
      if (!updated) {
        return NextResponse.json(
          { ok: false, error: 'Thread not found' },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true, thread: updated });
    }
    
    return NextResponse.json(
      { ok: false, error: 'No valid update fields provided' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('[V3-THREADS-API] Error updating thread:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to update thread' },
      { status: 500 }
    );
  }
}
