import { NextResponse } from 'next/server';
import { addMessage, getThreadMessages, getThread, generateThreadTitle, updateThreadTitle } from '@/lib/threads';
import { getArtifact, listArtifactItems } from '@/lib/artifacts';
import { generateChatReply, type ChatMessage } from '@/lib/ai/openai';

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

    const items = await listArtifactItems(pageId);
    if (items.length === 0) {
      continue;
    }

    contextParts.push(`\n--- Page: ${page.title} ---\n`);
    
    for (const item of items) {
      if (item.type === 'excerpt') {
        contextParts.push(`[Excerpt from Thread ${item.sourceThreadId}]: ${item.content}`);
      } else if (item.type === 'note') {
        contextParts.push(`[User Note]: ${item.content}`);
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
            messages.push({
              role: 'system',
              content: `You are a helpful assistant. Use the following context from attached Pages to inform your responses:\n\n${systemContext}`,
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
          
          // Call wrapper with streaming
          const result = await generateChatReply({ messages, stream: true });
          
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
          const isDev = process.env.NODE_ENV === 'development';
          const errorMessage = isDev
            ? 'LLM disabled: set OPENAI_API_KEY in .env.local'
            : 'LLM service unavailable. Please contact support.';
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: errorMessage })}\n\n`));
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
