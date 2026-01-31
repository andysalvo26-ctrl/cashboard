import { NextResponse } from 'next/server';
import { getThread, updateThreadTitle, updateThreadPreset, archiveThread, unarchiveThread } from '@/lib/threads';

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
    console.error('[THREADS-API] Error getting thread:', error.message);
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
    const { title, archived, modelPreset } = body;
    
    // Handle archive/unarchive
    if (typeof archived === 'boolean') {
      const updatedThread = archived 
        ? await archiveThread(threadId)
        : await unarchiveThread(threadId);
      
      if (!updatedThread) {
        return NextResponse.json(
          { ok: false, error: 'Thread not found' },
          { status: 404 }
        );
      }
      
      return NextResponse.json({ ok: true, thread: updatedThread });
    }
    
    // Handle modelPreset update
    if (modelPreset !== undefined) {
      if (!['fast', 'balanced', 'deep'].includes(modelPreset)) {
        return NextResponse.json(
          { ok: false, error: 'modelPreset must be one of: fast, balanced, deep' },
          { status: 400 }
        );
      }
      
      const updatedThread = await updateThreadPreset(threadId, modelPreset);
      
      if (!updatedThread) {
        return NextResponse.json(
          { ok: false, error: 'Thread not found' },
          { status: 404 }
        );
      }
      
      return NextResponse.json({ ok: true, thread: updatedThread });
    }
    
    // Handle title update
    if (title) {
      if (typeof title !== 'string') {
        return NextResponse.json(
          { ok: false, error: 'title is required and must be a string' },
          { status: 400 }
        );
      }
      
      const updatedThread = await updateThreadTitle(threadId, title);
      
      if (!updatedThread) {
        return NextResponse.json(
          { ok: false, error: 'Thread not found' },
          { status: 404 }
        );
      }
      
      return NextResponse.json({ ok: true, thread: updatedThread });
    }
    
    return NextResponse.json(
      { ok: false, error: 'Either title, archived, or modelPreset must be provided' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('[THREADS-API] Error updating thread:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to update thread' },
      { status: 500 }
    );
  }
}
