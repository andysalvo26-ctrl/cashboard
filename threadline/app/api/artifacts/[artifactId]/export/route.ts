import { NextResponse } from 'next/server';
import { getArtifact, listArtifactItems, Block } from '@/lib/artifacts';
import { getThread } from '@/lib/threads';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ artifactId: string }> }
) {
  try {

    const { artifactId } = await params;
    const url = new URL(request.url);
    const format = url.searchParams.get('format') || 'md';

    if (format !== 'md') {
      return NextResponse.json(
        { ok: false, error: 'Only markdown format is supported' },
        { status: 400 }
      );
    }

    const artifact = await getArtifact(artifactId);
    if (!artifact) {
      return NextResponse.json(
        { ok: false, error: 'Artifact not found' },
        { status: 404 }
      );
    }

    // New format: blocks
    if (artifact.blocks && artifact.blocks.length > 0) {
      let markdown = `# ${artifact.title}\n\n`;
      const threadIds = new Set<string>();
      const citationMap = new Map<string, number>();
      let citationCounter = 1;

      // Collect all thread IDs and build citation map
      artifact.blocks.forEach(block => {
        if (block.citations) {
          block.citations.forEach(cit => {
            if (!threadIds.has(cit.threadId)) {
              threadIds.add(cit.threadId);
              citationMap.set(cit.threadId, citationCounter++);
            }
          });
        }
      });

      // Load thread titles
      const threadMap = new Map<string, string>();
      await Promise.all(
        Array.from(threadIds).map(async threadId => {
          const thread = await getThread(threadId);
          if (thread) {
            threadMap.set(threadId, thread.title);
          }
        })
      );

      // Convert blocks to markdown
      for (const block of artifact.blocks) {
        if (block.type === 'heading') {
          markdown += `## ${typeof block.content === 'string' ? block.content : block.content[0]}\n\n`;
        } else if (block.type === 'paragraph') {
          const content = typeof block.content === 'string' ? block.content : block.content.join(' ');
          const citationRefs = block.citations?.map(cit => {
            const citNum = citationMap.get(cit.threadId);
            return citNum ? `[^${citNum}]` : '';
          }).filter(Boolean).join(' ') || '';
          markdown += `${content}${citationRefs ? ' ' + citationRefs : ''}\n\n`;
        } else if (block.type === 'bullets') {
          const bullets = Array.isArray(block.content) ? block.content : [block.content];
          bullets.forEach(bullet => {
            const citationRefs = block.citations?.map(cit => {
              const citNum = citationMap.get(cit.threadId);
              return citNum ? `[^${citNum}]` : '';
            }).filter(Boolean).join(' ') || '';
            markdown += `- ${bullet}${citationRefs ? ' ' + citationRefs : ''}\n`;
          });
          markdown += '\n';
        } else if (block.type === 'quote') {
          const content = typeof block.content === 'string' ? block.content : block.content[0];
          markdown += `> ${content}\n\n`;
        }
      }

      // Add sources section
      if (citationMap.size > 0) {
        markdown += '---\n\n## Sources\n\n';
        for (const [threadId, citNum] of Array.from(citationMap.entries()).sort((a, b) => a[1] - b[1])) {
          const threadTitle = threadMap.get(threadId) || `Thread ${threadId.substring(0, 8)}`;
          markdown += `[^${citNum}]: ${threadTitle}\n`;
        }
      }

      return new NextResponse(markdown, {
        headers: {
          'Content-Type': 'text/markdown',
          'Content-Disposition': `attachment; filename="${artifact.title.replace(/[^a-z0-9]/gi, '_')}.md"`,
        },
      });
    }

    // Legacy format: markdown + citations
    if (artifact.markdown && artifact.citations) {
      // Build sources section
      const sourcesSection = artifact.citations.length > 0
        ? `\n---\n\n## Sources\n\n${artifact.citations.map(cit => `[${cit.id}] ${cit.threadTitle || `Thread ${cit.threadId.substring(0, 8)}`}`).join('\n')}`
        : '';
      
      const fullMarkdown = `# ${artifact.title}\n\n${artifact.markdown}${sourcesSection}`;
      
      return new NextResponse(fullMarkdown, {
        headers: {
          'Content-Type': 'text/markdown',
          'Content-Disposition': `attachment; filename="${artifact.title.replace(/[^a-z0-9]/gi, '_')}.md"`,
        },
      });
    }

    // Legacy format: convert items to markdown
    const items = await listArtifactItems(artifactId);
    const threadIds = new Set<string>();
    items.forEach(item => {
      if (item.type === 'excerpt' && item.sourceThreadId) {
        threadIds.add(item.sourceThreadId);
      }
    });

    const threadMap = new Map<string, string>();
    await Promise.all(
      Array.from(threadIds).map(async threadId => {
        const thread = await getThread(threadId);
        if (thread) {
          threadMap.set(threadId, thread.title);
        }
      })
    );

    const excerptItems = items.filter(item => item.type === 'excerpt');
    const noteItems = items.filter(item => item.type === 'note');

    const sections: Array<{ title: string; items: typeof items }> = [];
    if (noteItems.length > 0) {
      sections.push({ title: 'Summary', items: noteItems });
    }
    if (excerptItems.length > 0) {
      sections.push({ title: 'Key points', items: excerptItems });
    }

    let markdown = `# ${artifact.title}\n\n`;
    sections.forEach((section) => {
      markdown += `## ${section.title}\n\n`;
      section.items.forEach((item) => {
        markdown += `- ${item.content}\n`;
      });
      markdown += '\n';
    });

    return new NextResponse(markdown, {
      headers: {
        'Content-Type': 'text/markdown',
        'Content-Disposition': `attachment; filename="${artifact.title.replace(/[^a-z0-9]/gi, '_')}.md"`,
      },
    });
  } catch (error: any) {
    console.error('[ARTIFACTS-EXPORT-API] Error exporting artifact:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to export artifact' },
      { status: 500 }
    );
  }
}
