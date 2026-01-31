'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';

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

export default function V3ThreadPage() {
  const router = useRouter();
  const params = useParams();
  const threadId = params.threadId as string;
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [attachedPages, setAttachedPages] = useState<Page[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      fetch(`/api/v3/threads/${threadId}`).then(res => res.json()),
      fetch(`/api/v3/threads/${threadId}/messages`).then(res => res.json()),
    ]).then(([threadData, messagesData]) => {
      if (threadData?.ok) {
        setThread(threadData.thread);
        if (threadData.thread.attachedPageIds && threadData.thread.attachedPageIds.length > 0) {
          Promise.all(
            threadData.thread.attachedPageIds.map((pageId: string) =>
              fetch(`/api/v3/pages/${pageId}`).then(res => res.json())
            )
          ).then(pageResults => {
            const pages = pageResults
              .filter((r: any) => r.ok)
              .map((r: any) => r.page);
            setAttachedPages(pages);
          });
        }
      }
      if (messagesData?.ok) {
        setMessages(messagesData.messages || []);
      }
    });
  }, [threadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    
    const userMessage: Message = {
      id: `temp_${Date.now()}`,
      role: 'user',
      content: input.trim(),
      createdAt: Date.now(),
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setSending(true);

    try {
      const response = await fetch(`/api/v3/threads/${threadId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: userMessage.content, role: 'user' }),
      });

      const data = await response.json();
      if (data.ok && data.messages) {
        setMessages(data.messages);
        router.refresh();
      } else {
        throw new Error(data.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('[V3-THREAD] Error sending message:', error);
      setMessages(prev => prev.filter(m => m.id !== userMessage.id));
      alert('Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      {/* Header */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-4">
        <h1 className="text-lg font-semibold text-black dark:text-zinc-50">
          {thread?.title || 'Loading...'}
        </h1>
        {attachedPages.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {attachedPages.map((page) => (
              <span
                key={page.id}
                className="px-2 py-1 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded"
              >
                {page.title}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {messages.length === 0 ? (
          <div className="text-center text-zinc-500 dark:text-zinc-400 py-12">
            No messages yet. Start the conversation below.
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-3xl px-4 py-2 rounded-lg ${
                    message.role === 'user'
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-black dark:text-zinc-50'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{message.content}</div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Prompt Input */}
      <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-4">
        <div className="flex gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Type your message..."
            className="flex-1 px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none"
            rows={1}
            disabled={sending}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || sending}
            className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity font-medium"
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}
