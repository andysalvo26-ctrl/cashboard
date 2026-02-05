import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/auth';
import { 
  listMessages, 
  addMessage, 
  getThread, 
  updateThread,
  countMessages,
  generateThreadTitle,
  getAttachedSources
} from '@/lib/db';
import { generateChatReply, type ChatMessage, listAvailableModelIds } from '@/lib/ai/openai';
import { OPENAI_API_KEY } from '@/lib/env';
import { debouncedSummarizeThread } from '@/lib/jobs/job-queue';

export const runtime = 'nodejs';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { threadId } = await params;
    const messages = await listMessages(user.id, threadId);
    
    // Transform to match expected format
    const formattedMessages = messages.map(m => ({
      id: m.id,
      threadId: m.thread_id,
      role: m.role,
      content: m.content,
      createdAt: new Date(m.created_at).getTime(),
    }));

    return NextResponse.json({ ok: true, messages: formattedMessages });
  } catch (error: any) {
    console.error('[API-DB-MESSAGES] Error getting messages:', error.message);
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
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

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

    // Verify thread exists and belongs to user
    const thread = await getThread(user.id, threadId);
    if (!thread) {
      return NextResponse.json(
        { ok: false, error: 'Thread not found' },
        { status: 404 }
      );
    }

    // Add user message
    const userMessage = await addMessage(user.id, threadId, 'user', content);
    
    // Update thread title if it's the first message
    if (thread.title === 'New chat') {
      const messageCount = await countMessages(user.id, threadId);
      if (messageCount === 1) {
        const newTitle = generateThreadTitle(content);
        await updateThread(user.id, threadId, { title: newTitle });
      }
    }

    // Generate assistant response
    let assistantContent: string;
    
    if (!OPENAI_API_KEY) {
      // STUB: No OpenAI key, return deterministic response
      assistantContent = `I received your message: "${content.substring(0, 50)}${content.length > 50 ? '...' : ''}"\n\n(AI responses are disabled - OPENAI_API_KEY not set)`;
    } else {
      try {
        // Get existing messages for context
        const existingMessages = await listMessages(user.id, threadId);
        
        // Get attached pages for context
        const attachedPages = await getAttachedSources(user.id, threadId);
        
        // Build system message with attached page context
        let systemContent = 'You are a helpful assistant.';
        
        if (attachedPages.length > 0) {
          systemContent += '\n\n--- ATTACHED PAGES (User-provided reference material) ---\n';
          for (const page of attachedPages) {
            if (page.page_draft) {
              const draft = page.page_draft as any;
              systemContent += `\n## ${draft.title || page.title}\n`;
              if (draft.one_liner) {
                systemContent += `${draft.one_liner}\n`;
              }
              if (draft.sections) {
                for (const section of draft.sections) {
                  systemContent += `\n### ${section.heading}\n`;
                  for (const p of section.paragraphs || []) {
                    systemContent += `${p}\n`;
                  }
                  for (const b of section.bullets || []) {
                    systemContent += `• ${b}\n`;
                  }
                }
              }
            }
          }
          systemContent += '\n--- END ATTACHED PAGES ---\n\nUse the above pages as authoritative context when answering. Cite them when relevant.';
        }
        
        const messages: ChatMessage[] = [
          { role: 'system', content: systemContent },
        ];
        
        // Add recent messages for context (last 20)
        const recentMessages = existingMessages.slice(-20);
        for (const msg of recentMessages) {
          if (msg.role === 'user' || msg.role === 'assistant') {
            messages.push({
              role: msg.role,
              content: msg.content,
            });
          }
        }
        
        const result = await generateChatReply({ 
          messages, 
          stream: false,
        });
        assistantContent = result.content;
      } catch (error: any) {
        console.error('[API-DB-MESSAGES] Error generating AI response:', error.message);
        // Fallback to stub response
        assistantContent = `I received your message but encountered an error generating a response.\n\nError: ${error.message}`;
      }
    }
    
    // Add assistant message
    const assistantMessage = await addMessage(user.id, threadId, 'assistant', assistantContent);

    // Transform to match expected format
    const formattedUserMessage = {
      id: userMessage.id,
      threadId: userMessage.thread_id,
      role: userMessage.role,
      content: userMessage.content,
      createdAt: new Date(userMessage.created_at).getTime(),
    };
    
    const formattedAssistantMessage = {
      id: assistantMessage.id,
      threadId: assistantMessage.thread_id,
      role: assistantMessage.role,
      content: assistantMessage.content,
      createdAt: new Date(assistantMessage.created_at).getTime(),
    };

    // Trigger background summary generation (debounced)
    debouncedSummarizeThread(threadId);

    return NextResponse.json({ 
      ok: true, 
      messages: [formattedUserMessage, formattedAssistantMessage] 
    });
  } catch (error: any) {
    console.error('[API-DB-MESSAGES] Error creating message:', error.message);
    return NextResponse.json(
      { ok: false, error: 'Failed to create message' },
      { status: 500 }
    );
  }
}
