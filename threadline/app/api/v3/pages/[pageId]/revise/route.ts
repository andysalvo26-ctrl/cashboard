import { NextResponse } from 'next/server';
import { getArtifact } from '@/lib/artifacts';
import { revisePageDraft } from '@/lib/page-draft';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ pageId: string }> }
) {
  try {
    const { pageId } = await params();
    const { revisionPrompt, draft } = await request.json();

    if (!revisionPrompt || typeof revisionPrompt !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'revisionPrompt is required' },
        { status: 400 }
      );
    }

    if (pageId === 'temp' && !draft) {
      return NextResponse.json(
        { ok: false, error: 'draft required for temp revise' },
        { status: 400 }
      );
    }

    let pageDraftToRevise: any;

    if (draft) {
      pageDraftToRevise = draft;
    } else {
      const artifact = await getArtifact(pageId);
      if (!artifact) {
        return NextResponse.json(
          { ok: false, error: 'Page not found' },
          { status: 404 }
        );
      }

      if (!artifact.pageDraft) {
        return NextResponse.json(
          { ok: false, error: 'Page does not have a pageDraft to revise' },
          { status: 400 }
        );
      }

      pageDraftToRevise = artifact.pageDraft;
    }

    const revisedDraft = await revisePageDraft(pageDraftToRevise, revisionPrompt);

    return NextResponse.json({
      ok: true,
      draft: revisedDraft,
    });
  } catch (error: any) {
    if (error.message && error.message.includes('OPENAI_API_KEY')) {
      return NextResponse.json(
        { ok: false, error: 'LLM unavailable: OPENAI_API_KEY not set' },
        { status: 503 }
      );
    }

    console.error('[V3-REVISE-API] Error revising draft:', error.message);
    return NextResponse.json(
      { ok: false, error: error.message || 'Failed to revise draft' },
      { status: 500 }
    );
  }
}
