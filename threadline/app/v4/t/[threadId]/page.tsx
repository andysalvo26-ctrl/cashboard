'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ThreadHeader from '@/components/v4/thread/ThreadHeader';
import MessageList from '@/components/v4/thread/MessageList';
import Composer from '@/components/v4/composer/Composer';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

interface Thread {
  id: string;
  title: string;
  attachedPageIds?: string[];
}

interface Page {
  id: string;
  title: string;
}

export default function V4ThreadPage() {
  const params = useParams();
  const threadId = params.threadId as string;
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [attachedPages, setAttachedPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [threadResponse, messagesResponse] = await Promise.all([
          fetch(`/api/v3/threads/${threadId}`),
          fetch(`/api/v3/threads/${threadId}/messages`),
        ]);

        const threadData = await threadResponse.json();
        const messagesData = await messagesResponse.json();

        if (threadData?.ok) {
          setThread(threadData.thread);
          
          // Load attached pages if any
          if (threadData.thread.attachedPageIds && threadData.thread.attachedPageIds.length > 0) {
            const pagePromises = threadData.thread.attachedPageIds.map((pageId: string) =>
              fetch(`/api/v3/pages/${pageId}`).then(res => res.json())
            );
            const pageResults = await Promise.all(pagePromises);
            const pages = pageResults
              .filter((r: any) => r.ok)
              .map((r: any) => r.page);
            setAttachedPages(pages);
          }
        }

        if (messagesData?.ok) {
          const loadedMessages = messagesData.messages || [];
          if (process.env.NODE_ENV === 'development') {
            console.log(`[V4-THREAD] Initial load: ${loadedMessages.length} messages`);
          }
          setMessages(loadedMessages);
        }
      } catch (error) {
        console.error('[V4-THREAD] Error loading thread:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [threadId]);

  const loadMessages = async () => {
    try {
      const response = await fetch(`/api/v3/threads/${threadId}/messages`);
      const data = await response.json();
      if (data.ok && data.messages) {
        if (process.env.NODE_ENV === 'development') {
          console.log(`[V4-THREAD] Loaded ${data.messages.length} messages`);
        }
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error('[V4-THREAD] Error loading messages:', error);
    }
  };

  const handleSend = async (content: string) => {
    if (sending) return;

    // Optimistic update: add user message immediately
    const tempUserMessage: Message = {
      id: `temp_${Date.now()}`,
      role: 'user',
      content,
      createdAt: Date.now(),
    };
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`[V4-THREAD] Before send: ${messages.length} messages`);
    }
    
    setMessages(prev => [...prev, tempUserMessage]);
    setSending(true);
    setGenerating(true);

    try {
      const response = await fetch(`/api/v3/threads/${threadId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, role: 'user' }),
      });

      const data = await response.json();
      if (data.ok) {
        // Refresh full message history from server (POST may only return last 2 messages)
        await loadMessages();
        
        // Dispatch event to trigger suggestions refetch on dashboard
        window.dispatchEvent(new CustomEvent('threadline:message-sent'));
        
        if (process.env.NODE_ENV === 'development') {
          console.log(`[V4-THREAD] After send: refreshed messages, dispatched refetch event`);
        }
      } else {
        // Remove optimistic message on error
        setMessages(prev => prev.filter(m => m.id !== tempUserMessage.id));
        throw new Error(data.error || 'Failed to send message');
      }
    } catch (error: any) {
      console.error('[V4-THREAD] Error sending message:', error);
      // Remove optimistic message on error
      setMessages(prev => prev.filter(m => m.id !== tempUserMessage.id));
      alert(`Error: ${error.message || 'Failed to send message'}`);
    } finally {
      setSending(false);
      setGenerating(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <ThreadHeader
        title={thread?.title || 'Loading...'}
        attachedPages={attachedPages}
      />
      <MessageList
        messages={messages}
        loading={loading}
        generating={generating}
      />
      <Composer
        onSend={handleSend}
        disabled={loading}
        sending={sending}
      />
    </div>
  );
}
