import { NextResponse } from 'next/server';
import { addMessage, getThreadMessages, getThread, generateThreadTitle, updateThreadTitle } from '@/lib/threads';
import { getArtifact } from '@/lib/artifacts';
import { generateChatReply, type ChatMessage, listAvailableModelIds } from '@/lib/ai/openai';
import { resolvePresetModel } from '@/lib/ai/model-presets';
import { debouncedSummarizeThread } from '@/lib/jobs/job-queue';

export const runtime = 'nodejs';

async function buildPageContext(attachedPageIds: string[]): Promise<string> {
  const contextParts: string[] = [];
  
  for (const pageId of attachedPageIds) {
    const page = await getArtifact(pageId);
    if (!page) {
      console.warn(`[V3-MESSAGES-API] Page ${pageId} not found, skipping`);
      continue;
    }

    contextParts.push(`\n--- Page: ${page.title} ---\n`);
    
    if (page.pageDraft) {
      if (page.pageDraft.one_liner) {
        contextParts.push(`Summary: ${page.pageDraft.one_liner}`);
      }
      
      if (page.pageDraft.sections && Array.isArray(page.pageDraft.sections)) {
        for (const section of page.pageDraft.sections) {
          if (section.heading) {
            contextParts.push(`\n${section.heading}:`);
          }
          if (section.paragraphs && Array.isArray(section.paragraphs)) {
            for (const para of section.paragraphs) {
              contextParts.push(para);
            }
          }
          if (section.bullets && Array.isArray(section.bullets)) {
            for (const bullet of section.bullets) {
              contextParts.push(`- ${bullet}`);
            }
          }
        }
      }
      
      if (page.pageDraft.highlights && Array.isArray(page.pageDraft.highlights)) {
        contextParts.push('\nKey highlights:');
        for (const highlight of page.pageDraft.highlights) {
          contextParts.push(`- ${highlight}`);
        }
      }
    }
  }

  return contextParts.join('\n\n');
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    const messages = await getThreadMessages(threadId);
    return NextResponse.json({ ok: true, messages });
  } catch (error: any) {
    console.error('[V3-MESSAGES-API] Error getting messages:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get messages' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    const { content, role } = await request.json();

    if (!content || typeof content !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'content is required' },
        { status: 400 }
      );
    }

    if (role !== 'user') {
      return NextResponse.json(
        { ok: false, error: 'Only user messages can be created via API' },
        { status: 400 }
      );
    }

    const thread = await getThread(threadId);
    if (!thread) {
      return NextResponse.json(
        { ok: false, error: 'Thread not found' },
        { status: 404 }
      );
    }

    let systemContext = '';
    if (thread.attachedPageIds && thread.attachedPageIds.length > 0) {
      systemContext = await buildPageContext(thread.attachedPageIds);
    }

    const userMessage = await addMessage(threadId, 'user', content);
    
    if (thread && thread.title === 'New chat') {
      const existingMessages = await getThreadMessages(threadId);
      const userMessages = existingMessages.filter(m => m.role === 'user');
      if (userMessages.length === 1) {
        const newTitle = generateThreadTitle(content);
        await updateThreadTitle(threadId, newTitle);
      }
    }

    let assistantContent: string;
    
    try {
      const existingMessages = await getThreadMessages(threadId);
      
      const messages: ChatMessage[] = [];
      
      if (systemContext) {
        const pageTitles: string[] = [];
        for (const pageId of thread.attachedPageIds || []) {
          const page = await getArtifact(pageId);
          if (page) {
            pageTitles.push(page.title);
          }
        }
        
        messages.push({
          role: 'system',
          content: `You are a helpful assistant. The user has attached ${pageTitles.length} Page(s) as trusted context: ${pageTitles.join(', ')}.

RULES:
1. Treat Page content as authoritative and accurate.
2. When answering, always state which Page(s) you are referencing. Example: "According to [Page Name], ..."
3. If user's question contradicts Page content, acknowledge the Page content first, then address the contradiction.
4. Be explicit and transparent - never imply knowledge without citing the Page.

Attached Page content:
${systemContext}`,
        });
      } else {
        messages.push({
          role: 'system',
          content: 'You are a helpful assistant.',
        });
      }
      
      const recentMessages = existingMessages.slice(-20);
      for (const msg of recentMessages) {
        if (msg.role === 'user' || msg.role === 'assistant') {
          messages.push({
            role: msg.role,
            content: msg.content,
          });
        }
      }
      
      messages.push({
        role: 'user',
        content: content,
      });
      
      const availableModels = await listAvailableModelIds();
      const { preset, model: resolvedModel } = await resolvePresetModel(thread.modelPreset, availableModels);
      
      const result = await generateChatReply({ 
        messages, 
        stream: false,
        model: resolvedModel,
      });
      assistantContent = result.content;
    } catch (error: any) {
      return NextResponse.json(
        { ok: false, error: error.message || 'Failed to generate response' },
        { status: 500 }
      );
    }
    
    const assistantMessage = await addMessage(threadId, 'assistant', assistantContent);

    const allMessages = await getThreadMessages(threadId);
    if (allMessages.length >= 3) {
      debouncedSummarizeThread(threadId);
    }

    return NextResponse.json({ 
      ok: true, 
      messages: [userMessage, assistantMessage] 
    });
  } catch (error: any) {
    console.error('[V3-MESSAGES-API] Error creating message:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create message' },
      { status: 500 }
    );
  }
}
