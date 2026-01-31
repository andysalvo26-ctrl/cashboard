import { NextResponse } from 'next/server';
import { revisePageDraft } from '@/lib/page-draft';

export async function POST(request: Request) {
  try {
    const { revisionPrompt, draft } = await request.json();

    if (!revisionPrompt || typeof revisionPrompt !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'revisionPrompt is required' },
        { status: 400 }
      );
    }

    if (!draft) {
      return NextResponse.json(
        { ok: false, error: 'draft is required for temp revise' },
        { status: 400 }
      );
    }

    const revisedDraft = await revisePageDraft(draft, revisionPrompt);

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

    console.error('[V3-TEMP-REVISE-API] Error revising draft:', error.message);
    return NextResponse.json(
      { ok: false, error: error.message || 'Failed to revise draft' },
      { status: 500 }
    );
  }
}
