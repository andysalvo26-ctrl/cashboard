import { Block, BlockCitation } from './artifacts';
import { Proposal } from './proposals';
import { getThreadMessages, type Message } from './threads';

/**
 * Convert proposals to blocks with strict grounding.
 * Every block must cite at least one messageId from selected threads.
 */
export async function proposalsToBlocks(
  proposals: Proposal[],
  selectedThreadIds: string[]
): Promise<Block[]> {
  const blocks: Block[] = [];
  
  // Group proposals by their group type
  const GROUP_TO_SECTION: Record<string, { title: string; type: 'heading' | 'bullets' }> = {
    key_ideas: { title: 'Key points', type: 'bullets' },
    tensions: { title: 'Open questions', type: 'bullets' },
    definitions: { title: 'Key points', type: 'bullets' },
    decisions: { title: 'Next steps', type: 'bullets' },
  };

  // Load all messages from selected threads for citation validation
  const allMessages = new Map<string, Message>();
  for (const threadId of selectedThreadIds) {
    const messages = await getThreadMessages(threadId);
    messages.forEach(msg => {
      allMessages.set(msg.id, msg);
    });
  }

  // Group proposals by section
  const groupedProposals: Record<string, Proposal[]> = {};
  for (const proposal of proposals) {
    const section = GROUP_TO_SECTION[proposal.group] || GROUP_TO_SECTION.key_ideas;
    const sectionKey = section.title;
    if (!groupedProposals[sectionKey]) {
      groupedProposals[sectionKey] = [];
    }
    groupedProposals[sectionKey].push(proposal);
  }

  // Create blocks for each section
  const sections = ['Key points', 'Open questions', 'Next steps'];
  let blockCounter = 1;

  for (const sectionName of sections) {
    const sectionProposals = groupedProposals[sectionName] || [];
    if (sectionProposals.length === 0) continue;

    // Add heading block
    blocks.push({
      id: `block-${blockCounter++}`,
      type: 'heading',
      content: sectionName,
      citations: [], // Headings don't need citations
    });

    // Add bullet blocks for each proposal
    for (const proposal of sectionProposals) {
      // Validate citation: must have messageId
      if (!proposal.sourceMessageId || proposal.sourceMessageId === '') {
        // Skip proposals without message citations (should not happen in strict mode)
        console.warn(`[BLOCKS] Skipping proposal ${proposal.id} - no messageId`);
        continue;
      }

      // Verify message exists
      const message = allMessages.get(proposal.sourceMessageId);
      if (!message) {
        console.warn(`[BLOCKS] Skipping proposal ${proposal.id} - message ${proposal.sourceMessageId} not found`);
        continue;
      }

      // Create citation
      const citation: BlockCitation = {
        threadId: proposal.sourceThreadId,
        messageId: proposal.sourceMessageId,
        excerpt: proposal.content.length > 100 ? proposal.content.substring(0, 100) + '...' : proposal.content,
      };

      // Create bullet block (skip headings for now, they're added per section)
      if (blockCounter === 1 || blocks[blocks.length - 1].type === 'heading') {
        // First block after heading - create bullet block
        blocks.push({
          id: `block-${blockCounter++}`,
          type: 'bullets',
          content: [proposal.content], // Single bullet item
          citations: [citation],
        });
      } else {
        // Append to existing bullets block
        const lastBlock = blocks[blocks.length - 1];
        if (lastBlock.type === 'bullets' && Array.isArray(lastBlock.content)) {
          lastBlock.content.push(proposal.content);
          // Merge citations
          lastBlock.citations.push(citation);
        } else {
          blocks.push({
            id: `block-${blockCounter++}`,
            type: 'bullets',
            content: [proposal.content],
            citations: [citation],
          });
        }
      }
    }
  }

  return blocks;
}

/**
 * Generate simple doc structure from thread messages (fallback when OpenAI unavailable).
 * Every block must cite at least one message.
 */
export async function generateSimpleDocBlocks(
  selectedThreadIds: string[],
  prompt?: string
): Promise<Block[]> {
  const blocks: Block[] = [];
  let blockCounter = 1;

  // Load all messages from selected threads
  const allMessages: Array<{ message: Message; threadId: string }> = [];
  for (const threadId of selectedThreadIds) {
    const messages = await getThreadMessages(threadId);
    messages.forEach(msg => {
      allMessages.push({ message: msg, threadId });
    });
  }

  if (allMessages.length === 0) {
    return blocks;
  }

  // Summary section
  blocks.push({
    id: `block-${blockCounter++}`,
    type: 'heading',
    content: 'Summary',
    citations: [],
  });

  // Create summary paragraph from first few user messages
  const userMessages = allMessages.filter(m => m.message.role === 'user').slice(0, 3);
  if (userMessages.length > 0) {
    const summaryText = userMessages.map(m => m.message.content).join(' ').substring(0, 300) + '...';
    blocks.push({
      id: `block-${blockCounter++}`,
      type: 'paragraph',
      content: summaryText,
      citations: userMessages.map(m => ({
        threadId: m.threadId,
        messageId: m.message.id,
      })),
    });
  }

  // Key points section
  blocks.push({
    id: `block-${blockCounter++}`,
    type: 'heading',
    content: 'Key points',
    citations: [],
  });

  // Extract key points from user messages
  const keyPoints = userMessages.slice(0, 5).map(m => m.message.content.substring(0, 150));
  for (const point of keyPoints) {
    const sourceMsg = userMessages[keyPoints.indexOf(point)];
    blocks.push({
      id: `block-${blockCounter++}`,
      type: 'bullets',
      content: [point],
      citations: [{
        threadId: sourceMsg.threadId,
        messageId: sourceMsg.message.id,
      }],
    });
  }

  return blocks;
}
