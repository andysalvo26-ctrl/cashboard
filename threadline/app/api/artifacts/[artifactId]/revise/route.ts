import { NextResponse } from 'next/server';
import { getArtifact } from '@/lib/artifacts';
import { revisePageDraft } from '@/lib/page-draft';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ artifactId: string }> }
) {
  try {
    const { artifactId } = await params;
    const { revisionPrompt, draft } = await request.json();

    if (!revisionPrompt || typeof revisionPrompt !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'revisionPrompt is required' },
        { status: 400 }
      );
    }

    // Explicit guard: temp artifactId requires draft in body
    if (artifactId === 'temp' && !draft) {
      return NextResponse.json(
        { ok: false, error: 'draft required for temp revise' },
        { status: 400 }
      );
    }

    let pageDraftToRevise: any;

    // If draft provided in body (for preview revisions), use it directly
    if (draft) {
      pageDraftToRevise = draft;
      console.log(`[ARTIFACTS-REVISE-API] Revising draft from request body`);
    } else {
      // Otherwise, load from artifact
      const artifact = await getArtifact(artifactId);
      if (!artifact) {
        return NextResponse.json(
          { ok: false, error: 'Artifact not found' },
          { status: 404 }
        );
      }

      // Check if artifact has pageDraft
      if (!artifact.pageDraft) {
        return NextResponse.json(
          { ok: false, error: 'Artifact does not have a pageDraft to revise' },
          { status: 400 }
        );
      }

      pageDraftToRevise = artifact.pageDraft;
      console.log(`[ARTIFACTS-REVISE-API] Revising artifact ${artifactId}`);
    }

    // Revise the draft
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

    console.error('[ARTIFACTS-REVISE-API] Error revising draft:', error.message);
    return NextResponse.json(
      { ok: false, error: error.message || 'Failed to revise draft' },
      { status: 500 }
    );
  }
}
