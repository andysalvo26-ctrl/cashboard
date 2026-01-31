import { NextResponse } from 'next/server';
import { createThread, getAllThreads } from '@/lib/threads';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get('includeArchived') === 'true';
    const threads = await getAllThreads(includeArchived);
    return NextResponse.json({ ok: true, threads });
  } catch (error: any) {
    console.error('[THREADS-API] Error getting threads:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get threads' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { title, attachedPageIds, modelPreset } = await request.json().catch(() => ({}));
    
    // Validate modelPreset if provided
    if (modelPreset !== undefined) {
      if (!['fast', 'balanced', 'deep'].includes(modelPreset)) {
        return NextResponse.json(
          { ok: false, error: 'modelPreset must be one of: fast, balanced, deep' },
          { status: 400 }
        );
      }
    }
    
    // Validate attachedPageIds if provided
    if (attachedPageIds !== undefined) {
      if (!Array.isArray(attachedPageIds)) {
        return NextResponse.json(
          { ok: false, error: 'attachedPageIds must be an array' },
          { status: 400 }
        );
      }
      // Filter out empty strings and validate all are strings
      const validPageIds = attachedPageIds.filter((id: any) => typeof id === 'string' && id.trim() !== '');
      if (validPageIds.length === 0) {
        // If array was provided but empty/invalid, treat as undefined
        const thread = await createThread(title, undefined, modelPreset);
        return NextResponse.json({ ok: true, thread });
      }
      const thread = await createThread(title, validPageIds, modelPreset);
      return NextResponse.json({ ok: true, thread });
    }
    
    const thread = await createThread(title, undefined, modelPreset);
    return NextResponse.json({ ok: true, thread });
  } catch (error: any) {
    console.error('[THREADS-API] Error creating thread:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create thread' },
      { status: 500 }
    );
  }
}
