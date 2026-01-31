import { NextResponse } from 'next/server';
import { listArtifacts, createArtifact } from '@/lib/artifacts';

export async function GET() {
  try {
    const artifacts = await listArtifacts();
    return NextResponse.json({ ok: true, pages: artifacts });
  } catch (error: any) {
    console.error('[V3-PAGES-API] Error listing pages:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to list pages' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, pageDraft, sourceThreadIds } = body;

    if (!title || typeof title !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'title is required' },
        { status: 400 }
      );
    }

    if (pageDraft) {
      if (!pageDraft.sections || !Array.isArray(pageDraft.sections) || pageDraft.sections.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Page draft must have at least one section' },
          { status: 400 }
        );
      }

      const artifact = await createArtifact({ title, pageDraft, sourceThreadIds });
      return NextResponse.json({ ok: true, page: artifact });
    }

    return NextResponse.json(
      { ok: false, error: 'pageDraft is required' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('[V3-PAGES-API] Error creating page:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create page' },
      { status: 500 }
    );
  }
}
