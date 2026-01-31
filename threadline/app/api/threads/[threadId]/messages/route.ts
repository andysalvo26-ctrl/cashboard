import { NextResponse } from 'next/server';
import { addMessage, getThreadMessages, getThread, generateThreadTitle, updateThreadTitle, clearThreadMessages } from '@/lib/threads';
import { getArtifact, listArtifactItems } from '@/lib/artifacts';
import { generateChatReply, type ChatMessage, listAvailableModelIds } from '@/lib/ai/openai';
import { resolvePresetModel } from '@/lib/ai/model-presets';
import { debouncedSummarizeThread } from '@/lib/jobs/job-queue';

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
      console.warn(`[MESSAGES-API] Page ${pageId} not found, skipping`);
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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    const messages = await getThreadMessages(threadId);
    return NextResponse.json({ ok: true, messages });
  } catch (error: any) {
    console.error('[MESSAGES-API] Error getting messages:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to get messages' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    await clearThreadMessages(threadId);
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[MESSAGES-API] Error clearing messages:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to clear messages' },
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

    // Only allow user messages from client (assistant messages are server-generated)
    if (role !== 'user') {
      return NextResponse.json(
        { ok: false, error: 'Only user messages can be created via API' },
        { status: 400 }
      );
    }

    // Get thread to check for attached Pages (Flow B)
    const thread = await getThread(threadId);
    if (!thread) {
      return NextResponse.json(
        { ok: false, error: 'Thread not found' },
        { status: 404 }
      );
    }

    // Build system context from attached Pages if present
    let systemContext = '';
    if (thread.attachedPageIds && thread.attachedPageIds.length > 0) {
      console.log(`[MESSAGES-API] Thread ${threadId} has ${thread.attachedPageIds.length} attached page(s), building context`);
      systemContext = await buildPageContext(thread.attachedPageIds);
      console.log(`[MESSAGES-API] Built context from attached Pages (${systemContext.length} chars):`);
      console.log(`[MESSAGES-API] Context preview: ${systemContext.substring(0, 200)}...`);
    } else {
      console.log(`[MESSAGES-API] Thread ${threadId} has no attached Pages (Flow A)`);
    }

    // Add user message
    const userMessage = await addMessage(threadId, 'user', content);
    
    // Auto-generate title if thread is still "New chat" and this is the first user message
    if (thread && thread.title === 'New chat') {
      const existingMessages = await getThreadMessages(threadId);
      const userMessages = existingMessages.filter(m => m.role === 'user');
      // Only auto-name if this is the first user message
      if (userMessages.length === 1) {
        const newTitle = generateThreadTitle(content);
        await updateThreadTitle(threadId, newTitle);
        console.log(`[MESSAGES-API] Auto-generated thread title: "${newTitle}"`);
      }
    }

    // Generate assistant reply using OpenAI (required, no stub fallback)
    let assistantContent: string;
    
    try {
      console.log(`[MESSAGES-API] Generating OpenAI response for thread ${threadId}`);
      
      // Get conversation history
      const existingMessages = await getThreadMessages(threadId);
      
      // Build messages array for OpenAI
      const messages: ChatMessage[] = [];
      
      // Add system context if available (Flow B)
      if (systemContext) {
        // Get page titles for explicit acknowledgment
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
        console.log(`[MESSAGES-API] Added system context (${systemContext.length} chars) with ${pageTitles.length} Page(s)`);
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
      
      console.log(`[MESSAGES-API] Sending ${messages.length} messages to OpenAI`);
      
      // Resolve preset to model ID with availability fallback
      const availableModels = await listAvailableModelIds();
      const { preset, model: resolvedModel } = await resolvePresetModel(thread.modelPreset, availableModels);
      console.log(`[CHAT_MODEL_USED]`, { preset, model: resolvedModel });
      
      // Call wrapper, passing resolved model
      const result = await generateChatReply({ 
        messages, 
        stream: false,
        model: resolvedModel,
      });
      assistantContent = result.content;
      console.log(`[MESSAGES-API] OpenAI response generated (${assistantContent.length} chars)`);
    } catch (error: any) {
      console.error('[MESSAGES-API] OpenAI error:', error.message);
      // Let requireClient() error propagate naturally - don't duplicate the error message
      return NextResponse.json(
        { ok: false, error: error.message || 'Failed to generate response' },
        { status: 500 }
      );
    }
    
    const assistantMessage = await addMessage(threadId, 'assistant', assistantContent);

    // Trigger background job: summarize thread if it has 3+ total messages
    const allMessages = await getThreadMessages(threadId);
    if (allMessages.length >= 3) {
      // Debounced: wait 5 seconds after last message before summarizing
      debouncedSummarizeThread(threadId);
    }

    return NextResponse.json({ 
      ok: true, 
      messages: [userMessage, assistantMessage] 
    });
  } catch (error: any) {
    console.error('[MESSAGES-API] Error creating message:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create message' },
      { status: 500 }
    );
  }
}
