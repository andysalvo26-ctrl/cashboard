import { NextResponse } from 'next/server';
import { getArtifact, listArtifacts } from '@/lib/artifacts';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ pageId: string }> }
) {
  try {
    const { pageId } = await params;
    
    // Next.js already decodes route params, so pageId is the raw ID
    if (process.env.NODE_ENV === 'development') {
      console.log(`[V3-PAGES-API] GET /api/v3/pages/${pageId} (raw pageId: "${pageId}")`);
    }
    
    const artifact = await getArtifact(pageId);
    
    if (!artifact) {
      // Enhanced error logging
      let availableIds: string[] = [];
      try {
        const allArtifacts = await listArtifacts();
        availableIds = allArtifacts.map(a => a.id);
      } catch (e) {
        // Ignore errors in debug logging
      }
      
      console.error(`[V3-PAGES-API] Page not found: "${pageId}"`);
      if (process.env.NODE_ENV === 'development') {
        console.error(`[V3-PAGES-API] Available artifact IDs (first 10):`, availableIds.slice(0, 10));
      }
      
      return NextResponse.json(
        { 
          ok: false, 
          error: `Page not found: ${pageId}`,
          debug: process.env.NODE_ENV === 'development' ? {
            requestedId: pageId,
            availableIds: availableIds.slice(0, 5)
          } : undefined
        },
        { status: 404 }
      );
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`[V3-PAGES-API] Found artifact:`, { id: artifact.id, title: artifact.title });
    }

    return NextResponse.json({
      ok: true,
      page: artifact,
      pageDraft: artifact.pageDraft,
    });
  } catch (error: any) {
    console.error('[V3-PAGES-API] Error getting page:', error.message, error.stack);
    return NextResponse.json(
      { ok: false, error: `Failed to get page: ${error.message}` },
      { status: 500 }
    );
  }
}
