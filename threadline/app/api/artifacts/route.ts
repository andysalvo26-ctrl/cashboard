import { NextResponse } from 'next/server';
import { listArtifacts, createArtifact, Citation, Block } from '@/lib/artifacts';
import { getThreadMessages, getThread } from '@/lib/threads';

export async function GET() {
  try {
    const artifacts = await listArtifacts();
    return NextResponse.json({ ok: true, artifacts });
  } catch (error: any) {
    console.error('[ARTIFACTS-API] Error listing artifacts:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to list artifacts' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {

    const body = await request.json();
    const { title, pageDraft, blocks, selectedProposalIds, proposals, userNotes, sourceThreadIds } = body;

    if (!title || typeof title !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'title is required' },
        { status: 400 }
      );
    }

    // Newest format: page draft (doc-like structure)
    if (pageDraft) {
      if (!pageDraft.sections || !Array.isArray(pageDraft.sections) || pageDraft.sections.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Page draft must have at least one section' },
          { status: 400 }
        );
      }

      const artifact = await createArtifact({ title, pageDraft, sourceThreadIds });
      return NextResponse.json({ ok: true, artifact });
    }

    // Legacy format: blocks
    if (blocks && Array.isArray(blocks)) {
      if (blocks.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Must include at least one block' },
          { status: 400 }
        );
      }

      // Validate all blocks have citations (except headings)
      for (const block of blocks) {
        if (block.type !== 'heading' && (!block.citations || block.citations.length === 0)) {
          return NextResponse.json(
            { ok: false, error: `Block ${block.id} (type: ${block.type}) must have at least one citation` },
            { status: 400 }
          );
        }
      }

      const artifact = await createArtifact({ title, blocks });
      return NextResponse.json({ ok: true, artifact });
    }

    // Legacy format: proposals (for backward compatibility)
    if (!selectedProposalIds || !Array.isArray(selectedProposalIds)) {
      return NextResponse.json(
        { ok: false, error: 'selectedProposalIds must be an array' },
        { status: 400 }
      );
    }

    if (!proposals || !Array.isArray(proposals)) {
      return NextResponse.json(
        { ok: false, error: 'proposals must be an array' },
        { status: 400 }
      );
    }

    if (!userNotes || !Array.isArray(userNotes)) {
      return NextResponse.json(
        { ok: false, error: 'userNotes must be an array' },
        { status: 400 }
      );
    }

    // Validate that at least one proposal is selected
    if (selectedProposalIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Must select at least one proposal. All content must be cited.' },
        { status: 400 }
      );
    }

    // Reject user notes without citations (constraint: no uncited content)
    if (userNotes.length > 0) {
      return NextResponse.json(
        { ok: false, error: 'User notes are not allowed. All content must be cited from source threads.' },
        { status: 400 }
      );
    }

    // Group proposals by section (group field)
    const GROUP_TO_SECTION: Record<string, string> = {
      key_ideas: 'Key points',
      tensions: 'Open questions',
      definitions: 'Key points',
      decisions: 'Next steps',
    };

    const proposalObjects = proposals || [];
    const selectedIdsSet = new Set(selectedProposalIds || []);
    
    // Group selected proposals by section
    const groupedProposals: Record<string, typeof proposalObjects> = {};
    const threadIdSet = new Set<string>();
    
    for (const proposal of proposalObjects) {
      if (!proposal.id || !selectedIdsSet.has(proposal.id)) {
        continue;
      }
      
      if (!proposal.sourceThreadId) {
        return NextResponse.json(
          { ok: false, error: 'All proposals must have a source thread (no uncited content)' },
          { status: 400 }
        );
      }
      
      threadIdSet.add(proposal.sourceThreadId);
      const section = GROUP_TO_SECTION[proposal.group] || 'Key points';
      if (!groupedProposals[section]) {
        groupedProposals[section] = [];
      }
      groupedProposals[section].push(proposal);
    }

    // Load thread titles for citations
    const threadMap = new Map<string, string>();
    await Promise.all(
      Array.from(threadIdSet).map(async threadId => {
        const thread = await getThread(threadId);
        if (thread) {
          threadMap.set(threadId, thread.title);
        }
      })
    );

    // Build citations map: threadId -> citation ID
    const citations: Citation[] = [];
    const threadToCitationId = new Map<string, string>();
    let citationCounter = 1;
    
    for (const threadId of Array.from(threadIdSet).sort()) {
      const citationId = citationCounter.toString();
      threadToCitationId.set(threadId, citationId);
      citations.push({
        id: citationId,
        threadId,
        threadTitle: threadMap.get(threadId),
      });
      citationCounter++;
    }

    // Build markdown content
    let markdown = '';
    const sections = ['Key points', 'Open questions', 'Next steps'];
    
    for (const sectionName of sections) {
      const sectionProposals = groupedProposals[sectionName] || [];
      if (sectionProposals.length === 0) continue;
      
      markdown += `## ${sectionName}\n\n`;
      
      for (const proposal of sectionProposals) {
        const citationId = threadToCitationId.get(proposal.sourceThreadId)!;
        // Escape markdown special characters in content
        const escapedContent = proposal.content.replace(/\n/g, ' ').trim();
        markdown += `- ${escapedContent} [${citationId}]\n`;
      }
      
      markdown += '\n';
    }

    if (markdown.trim().length === 0) {
      return NextResponse.json(
        { ok: false, error: 'No valid content to create' },
        { status: 400 }
      );
    }

    const artifact = await createArtifact({ 
      title, 
      markdown: markdown.trim(),
      citations 
    });

    return NextResponse.json({ ok: true, artifact });
  } catch (error: any) {
    console.error('[ARTIFACTS-API] Error creating artifact:', error.message);
    return NextResponse.json(
      { ok: false, error: error.message || 'Failed to create artifact' },
      { status: 500 }
    );
  }
}
