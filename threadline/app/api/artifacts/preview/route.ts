import { NextResponse } from 'next/server';
import { generateSynthesisPreview } from '@/lib/proposals';
import { proposalsToBlocks, generateSimpleDocBlocks } from '@/lib/blocks';
import { generatePageDraftFromThreads } from '@/lib/page-draft';

export async function POST(request: Request) {
  try {

    const body = await request.json();
    const { threadIds, intent, format } = body; // format: 'legacy' | 'doc' (default: 'doc')

    if (!threadIds || !Array.isArray(threadIds) || threadIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'threadIds must be a non-empty array' },
        { status: 400 }
      );
    }

    console.log(`[ARTIFACTS-PREVIEW-API] Generating synthesis preview for ${threadIds.length} threads (format: ${format || 'doc'})`);

    // Use new doc format by default, legacy format if explicitly requested
    if (format === 'legacy') {
      // Legacy format: blocks from proposals
      let blocks;
      let threadPreviews;
      let crossThread;
      let proposals;

      try {
        const previewResult = await generateSynthesisPreview(threadIds, intent);
        threadPreviews = previewResult.threadPreviews;
        crossThread = previewResult.crossThread;
        proposals = previewResult.proposals;

        // Convert proposals to blocks with strict grounding
        blocks = await proposalsToBlocks(proposals, threadIds);

        // Validate all blocks have citations
        for (const block of blocks) {
          if (block.type !== 'heading' && (!block.citations || block.citations.length === 0)) {
            throw new Error(`Block ${block.id} (type: ${block.type}) missing citations`);
          }
        }
      } catch (error: any) {
        if (error.message && error.message.includes('OPENAI_API_KEY')) {
          return NextResponse.json(
            { ok: false, error: 'LLM unavailable: OPENAI_API_KEY not set' },
            { status: 503 }
          );
        }

        console.warn(`[ARTIFACTS-PREVIEW-API] OpenAI failed, using fallback: ${error.message}`);
        blocks = await generateSimpleDocBlocks(threadIds, intent);
        threadPreviews = [];
        crossThread = { overlaps: [], conflicts: [], openQuestions: [] };
        proposals = [];
      }

      return NextResponse.json({
        ok: true,
        blocks,
        threadPreviews,
        crossThread,
        proposals,
        meta: {
          threadIds,
          prompt: intent,
        },
      });
    } else {
      // New doc format
      try {
        const draft = await generatePageDraftFromThreads(threadIds, intent);
        
        return NextResponse.json({
          ok: true,
          draft, // New doc-like structure
          meta: {
            threadIds,
            prompt: intent,
          },
        });
      } catch (error: any) {
        if (error.message && error.message.includes('OPENAI_API_KEY')) {
          return NextResponse.json(
            { ok: false, error: 'LLM unavailable: OPENAI_API_KEY not set' },
            { status: 503 }
          );
        }

        console.error('[ARTIFACTS-PREVIEW-API] Error generating page draft:', error.message);
        return NextResponse.json(
          { ok: false, error: error.message || 'Failed to generate page draft' },
          { status: 500 }
        );
      }
    }
  } catch (error: any) {
    console.error('[ARTIFACTS-PREVIEW-API] Error generating preview:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to generate preview' },
      { status: 500 }
    );
  }
}
