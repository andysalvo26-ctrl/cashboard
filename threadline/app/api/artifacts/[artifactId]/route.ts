import { NextResponse } from 'next/server';
import { getArtifact, listArtifactItems } from '@/lib/artifacts';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ artifactId: string }> }
) {
  try {

    const { artifactId } = await params;
    const artifact = await getArtifact(artifactId);

    if (!artifact) {
      return NextResponse.json(
        { ok: false, error: 'Artifact not found' },
        { status: 404 }
      );
    }

    // Return artifact with page draft (newest format)
    if (artifact.pageDraft) {
      return NextResponse.json({
        ok: true,
        artifact,
        pageDraft: artifact.pageDraft,
      });
    }

    // Return artifact with blocks (legacy format)
    if (artifact.blocks && artifact.blocks.length > 0) {
      return NextResponse.json({
        ok: true,
        artifact,
        blocks: artifact.blocks,
      });
    }

    // Legacy format: markdown + citations
    if (artifact.markdown && artifact.citations) {
      return NextResponse.json({
        ok: true,
        artifact,
        markdown: artifact.markdown,
        citations: artifact.citations,
      });
    }

    // Legacy format: items
    const items = await listArtifactItems(artifactId);
    return NextResponse.json({
      ok: true,
      artifact,
      items, // Legacy format
    });
  } catch (error: any) {
    console.error('[ARTIFACTS-API] Error getting artifact:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get artifact' },
      { status: 500 }
    );
  }
}
