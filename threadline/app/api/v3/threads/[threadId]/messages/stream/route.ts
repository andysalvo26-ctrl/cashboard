import { NextResponse } from 'next/server';
import { addMessage, getThreadMessages, getThread, generateThreadTitle, updateThreadTitle } from '@/lib/threads';
import { getArtifact, listArtifactItems } from '@/lib/artifacts';
import { generateChatReply, type ChatMessage, listAvailableModelIds } from '@/lib/ai/openai';
import { resolvePresetModel } from '@/lib/ai/model-presets';
import { debouncedSummarizeThread } from '@/lib/jobs/job-queue';

export const runtime = 'nodejs';

async function buildPageContext(attachedPageIds: string[]): Promise<string> {
  const contextParts: string[] = [];
  
  for (const pageId of attachedPageIds) {
    const page = await getArtifact(pageId);
    if (!page) {
      console.warn(`[V3-STREAM-API] Page ${pageId} not found, skipping`);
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
    } else {
      const items = await listArtifactItems(pageId);
      for (const item of items) {
        if (item.type === 'excerpt') {
          contextParts.push(`[Excerpt from Thread ${item.sourceThreadId}]: ${item.content}`);
        } else if (item.type === 'note') {
          contextParts.push(`[User Note]: ${item.content}`);
        }
      }
    }
  }

  return contextParts.join('\n\n');
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const { threadId } = await params();
        const { content, attachedPageIds } = await request.json();

        if (!content || typeof content !== 'string') {
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: 'content is required' })}\n\n`));
          controller.close();
          return;
        }

        const thread = await getThread(threadId);
        if (!thread) {
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: 'Thread not found' })}\n\n`));
          controller.close();
          return;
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

        let systemContext = '';
        const finalAttachedPageIds = attachedPageIds || thread.attachedPageIds || [];
        if (finalAttachedPageIds.length > 0) {
          systemContext = await buildPageContext(finalAttachedPageIds);
        }

        const existingMessages = await getThreadMessages(threadId);
        
        const messages: ChatMessage[] = [];
        
        if (systemContext) {
          const pageTitles: string[] = [];
          for (const pageId of finalAttachedPageIds) {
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
        
        controller.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify({ message: userMessage })}\n\n`));
        
        const result = await generateChatReply({ 
          messages, 
          stream: true,
          model: resolvedModel,
        });

        if ('content' in result) {
          const assistantMessage = await addMessage(threadId, 'assistant', result.content);
          controller.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify({ message: assistantMessage })}\n\n`));
        } else {
          let fullContent = '';
          for await (const chunk of result) {
            const content = chunk.choices[0]?.delta?.content || '';
            if (content) {
              fullContent += content;
              controller.enqueue(encoder.encode(`event: chunk\ndata: ${JSON.stringify({ content })}\n\n`));
            }
          }
          const assistantMessage = await addMessage(threadId, 'assistant', fullContent);
          controller.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify({ message: assistantMessage })}\n\n`));
        }

        const allMessages = await getThreadMessages(threadId);
        if (allMessages.length >= 3) {
          debouncedSummarizeThread(threadId);
        }

        controller.enqueue(encoder.encode(`event: done\ndata: {}\n\n`));
        controller.close();
      } catch (error: any) {
        console.error('[V3-STREAM-API] Error:', error);
        controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: error.message || 'Failed to generate response' })}\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
