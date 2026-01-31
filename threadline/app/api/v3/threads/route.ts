import { NextResponse } from 'next/server';
import { createThread, getAllThreads } from '@/lib/threads';

// Prevent caching to ensure fresh thread data
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get('includeArchived') === 'true';
    const threads = await getAllThreads(includeArchived);
    return NextResponse.json(
      { ok: true, threads },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (error: any) {
    console.error('[V3-THREADS-API] Error getting threads:', error.message);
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
      const validPageIds = attachedPageIds.filter((id: any) => typeof id === 'string' && id.trim() !== '');
      if (validPageIds.length === 0) {
        const thread = await createThread(title, undefined, modelPreset);
        return NextResponse.json({ ok: true, thread });
      }
      const thread = await createThread(title, validPageIds, modelPreset);
      return NextResponse.json({ ok: true, thread });
    }
    
    const thread = await createThread(title, undefined, modelPreset);
    return NextResponse.json({ ok: true, thread });
  } catch (error: any) {
    console.error('[V3-THREADS-API] Error creating thread:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create thread' },
      { status: 500 }
    );
  }
}
