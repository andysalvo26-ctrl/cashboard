import { NextResponse } from 'next/server';
import { addMessage, getThreadMessages, getThread, generateThreadTitle, updateThreadTitle } from '@/lib/threads';
import { getArtifact, listArtifactItems } from '@/lib/artifacts';
import { generateChatReply, type ChatMessage, listAvailableModelIds } from '@/lib/ai/openai';
import { resolvePresetModel } from '@/lib/ai/model-presets';

export const runtime = 'nodejs';

/**
 * Build system context from attached Pages (Flow B).
 * Returns context string built ONLY from committed items in the attached Pages.
 */
async function buildPageContext(attachedPageIds: string[]): Promise<string> {
  const contextParts: string[] = [];
  
  for (const pageId of attachedPageIds) {
    const page = await getArtifact(pageId);
    if (!page) {
      console.warn(`[MESSAGES-STREAM-API] Page ${pageId} not found, skipping`);
      continue;
    }

    contextParts.push(`\n--- Page: ${page.title} ---\n`);
    
    // Newest format: page draft (doc-like structure)
    if (page.pageDraft) {
      // Include one-liner
      if (page.pageDraft.one_liner) {
        contextParts.push(`Summary: ${page.pageDraft.one_liner}`);
      }
      
      // Include sections content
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
      
      // Include highlights
      if (page.pageDraft.highlights && Array.isArray(page.pageDraft.highlights)) {
        contextParts.push('\nKey highlights:');
        for (const highlight of page.pageDraft.highlights) {
          contextParts.push(`- ${highlight}`);
        }
      }
    } else {
      // Legacy format: items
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
  console.log('[STREAM_ENV]', {
    nodeEnv: process.env.NODE_ENV,
    cwd: process.cwd(),
    hasKey: !!process.env.OPENAI_API_KEY,
    chatModel: process.env.OPENAI_CHAT_MODEL ?? null,
    pageModel: process.env.OPENAI_PAGE_MODEL ?? null,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const { threadId } = await params;
        const { content, attachedPageIds } = await request.json();

        if (!content || typeof content !== 'string') {
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: 'content is required' })}\n\n`));
          controller.close();
          return;
        }

        // Get thread to check for attached Pages (Flow B)
        const thread = await getThread(threadId);
        if (!thread) {
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: 'Thread not found' })}\n\n`));
          controller.close();
          return;
        }

        // Use attachedPageIds from request if provided, otherwise use thread's attachedPageIds
        // attachedPageIds from request takes precedence for this message
        const pageIds = (attachedPageIds && attachedPageIds.length > 0) 
          ? attachedPageIds 
          : (thread.attachedPageIds || []);

        // Build system context from attached Pages if present
        let systemContext = '';
        if (pageIds.length > 0) {
          console.log(`[MESSAGES-STREAM-API] Thread ${threadId} has ${pageIds.length} attached page(s), building context`);
          systemContext = await buildPageContext(pageIds);
          console.log(`[MESSAGES-STREAM-API] Built context from attached Pages (${systemContext.length} chars)`);
        } else {
          console.log(`[MESSAGES-STREAM-API] Thread ${threadId} has no attached Pages (Flow A)`);
        }

        // Add user message
        const userMessage = await addMessage(threadId, 'user', content);
        controller.enqueue(encoder.encode(`event: user_message\ndata: ${JSON.stringify({ message: userMessage })}\n\n`));
        
        // Auto-generate title if thread is still "New chat" and this is the first user message
        if (thread && thread.title === 'New chat') {
          const existingMessages = await getThreadMessages(threadId);
          const userMessages = existingMessages.filter(m => m.role === 'user');
          if (userMessages.length === 1) {
            const newTitle = generateThreadTitle(content);
            await updateThreadTitle(threadId, newTitle);
            console.log(`[MESSAGES-STREAM-API] Auto-generated thread title: "${newTitle}"`);
            controller.enqueue(encoder.encode(`event: thread_title\ndata: ${JSON.stringify({ title: newTitle })}\n\n`));
          }
        }

        // Generate assistant reply using OpenAI streaming
        try {
          console.log(`[MESSAGES-STREAM-API] Generating OpenAI streaming response for thread ${threadId}`);
          
          // Get conversation history
          const existingMessages = await getThreadMessages(threadId);
          
          // Build messages array for OpenAI
          const messages: ChatMessage[] = [];
          
          // Add system context if available (Flow B)
          if (systemContext) {
            // Get page titles for explicit acknowledgment
            const pageTitles: string[] = [];
            for (const pageId of pageIds) {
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
          
          // Add conversation history (last 20 messages to avoid token limits)
          const recentMessages = existingMessages.slice(-20);
          for (const msg of recentMessages) {
            if (msg.role === 'user' || msg.role === 'assistant') {
              messages.push({
                role: msg.role,
                content: msg.content,
              });
            }
          }
          
          // Add the new user message
          messages.push({
            role: 'user',
            content: content,
          });
          
          console.log(`[MESSAGES-STREAM-API] Sending ${messages.length} messages to OpenAI (streaming)`);
          
          // Resolve preset to model ID with availability fallback
          const availableModels = await listAvailableModelIds();
          const { preset, model: resolvedModel } = await resolvePresetModel(thread.modelPreset, availableModels);
          console.log(`[CHAT_MODEL_USED]`, { preset, model: resolvedModel });
          
          // Call wrapper with streaming, passing resolved model
          const result = await generateChatReply({ 
            messages, 
            stream: true,
            model: resolvedModel,
          });
          
          if (!result.stream) {
            throw new Error('Streaming not available');
          }
          
          let fullContent = '';
          
          try {
            for await (const chunk of result.stream) {
              const delta = chunk.choices[0]?.delta?.content;
              if (delta) {
                fullContent += delta;
                controller.enqueue(encoder.encode(`event: token\ndata: ${JSON.stringify({ token: delta })}\n\n`));
              }
            }
            
            // Persist assistant message only if we have content
            if (fullContent.trim().length > 0) {
              const assistantMessage = await addMessage(threadId, 'assistant', fullContent);
              controller.enqueue(encoder.encode(`event: done\ndata: ${JSON.stringify({ message: assistantMessage })}\n\n`));
            } else {
              controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: 'Empty response from LLM' })}\n\n`));
            }
          } catch (streamError: any) {
            // Handle stream interruption
            console.error('[MESSAGES-STREAM-API] Stream error:', streamError.message);
            // Don't persist partial content if stream was interrupted
            controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: 'Stream interrupted' })}\n\n`));
          }
          
        } catch (error: any) {
          console.error('[MESSAGES-STREAM-API] OpenAI error:', error.message);
          // Let requireClient() error propagate naturally - don't duplicate the error message
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: error.message || 'Failed to generate response' })}\n\n`));
        }
        
        controller.close();
      } catch (error: any) {
        console.error('[MESSAGES-STREAM-API] Error:', error.message);
        controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: error.message || 'Failed to process request' })}\n\n`));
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
