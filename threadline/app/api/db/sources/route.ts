import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/auth';
import { listSources, createSource } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const sources = await listSources(user.id);
    
    // Transform to match expected format (compatible with old "pages" API)
    const formattedSources = sources.map(s => ({
      id: s.id,
      title: s.title || 'Untitled Source',
      pageDraft: s.page_draft,
      createdAt: new Date(s.created_at).getTime(),
      updatedAt: new Date(s.updated_at).getTime(),
    }));

    return NextResponse.json(
      { ok: true, sources: formattedSources, pages: formattedSources },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (error: any) {
    console.error('[API-DB-SOURCES] Error getting sources:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get sources' },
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

    const { title, pageDraft, sourceThreadIds } = await request.json();
    
    if (!title || typeof title !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'title is required' },
        { status: 400 }
      );
    }

    const source = await createSource(user.id, title, pageDraft, sourceThreadIds);
    
    // Transform to match expected format
    const formattedSource = {
      id: source.id,
      title: source.title || 'Untitled Source',
      pageDraft: source.page_draft,
      createdAt: new Date(source.created_at).getTime(),
      updatedAt: new Date(source.updated_at).getTime(),
    };

    return NextResponse.json({ ok: true, source: formattedSource, page: formattedSource });
  } catch (error: any) {
    console.error('[API-DB-SOURCES] Error creating source:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create source' },
      { status: 500 }
    );
  }
}
