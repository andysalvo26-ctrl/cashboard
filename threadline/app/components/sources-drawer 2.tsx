'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageDraft } from '@/lib/ai/openai';

interface SourcesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  pageDraft: PageDraft | null;
}

interface Source {
  threadId: string;
  threadTitle: string;
  messages: Array<{
    messageId: string;
    message: {
      id: string;
      content: string;
      role: string;
      createdAt: number;
    };
  }>;
}

export function SourcesDrawer({
  isOpen,
  onClose,
  pageDraft,
}: SourcesDrawerProps) {
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && pageDraft && pageDraft.sources.length > 0) {
      buildSourcesFromPageDraft();
    }
  }, [isOpen, pageDraft]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const buildSourcesFromPageDraft = async () => {
    if (!pageDraft) return;

    setLoading(true);
    try {
      // Fetch threads for titles
      const threadPromises = pageDraft.sources.map(source =>
        fetch(`/api/threads/${source.threadId}`)
          .then(res => res.json())
          .then(data => data.ok ? data.thread : null)
          .catch(() => null)
      );

      const threads = await Promise.all(threadPromises);
      const threadMap = new Map<string, { id: string; title: string }>();
      threads.forEach((thread: { id: string; title: string } | null) => {
        if (thread) {
          threadMap.set(thread.id, thread);
        }
      });

      // Fetch messages
      const allMessageIds = pageDraft.sources.flatMap(s => s.messageIds || []);
      if (allMessageIds.length === 0) {
        setSources([]);
        setLoading(false);
        return;
      }

      const messagesResponse = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageIds: allMessageIds }),
      });
      const messagesData = await messagesResponse.json();

      if (!messagesData.ok) {
        setSources([]);
        setLoading(false);
        return;
      }

      const messagesMap = new Map(
        messagesData.messages.map((msg: any) => [msg.id, msg])
      );

      // Build sources array
      const sourcesArray = pageDraft.sources.map(source => {
        const threadTitle = threadMap.get(source.threadId)?.title || `Thread ${source.threadId.substring(0, 8)}`;
        const messages = (source.messageIds || [])
          .map(messageId => {
            const message = messagesMap.get(messageId);
            if (!message) return null;
            return {
              messageId,
              message: {
                id: message.id,
                content: message.content,
                role: message.role,
                createdAt: message.createdAt,
              },
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
          .sort((a, b) => a.message.createdAt - b.message.createdAt);

        return {
          threadId: source.threadId,
          threadTitle,
          messages,
        };
      }).filter(source => source.messages.length > 0)
        .sort((a, b) => {
          const aLatest = Math.max(...a.messages.map(m => m.message.createdAt));
          const bLatest = Math.max(...b.messages.map(m => m.message.createdAt));
          return bLatest - aLatest;
        });

      setSources(sourcesArray);
    } catch (error) {
      console.error('[SOURCES-DRAWER] Error building sources:', error);
      setSources([]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-start bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div
        className="bg-white dark:bg-zinc-900 w-full max-w-md h-full shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xl font-semibold text-black dark:text-zinc-50">
              Sources
            </h2>
            <button
              onClick={onClose}
              className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p data-testid="sources-list-count" className="text-sm text-zinc-600 dark:text-zinc-400">
            {sources.length} source thread{sources.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center text-zinc-600 dark:text-zinc-400 py-8">
              Loading sources...
            </div>
          ) : sources.length === 0 ? (
            <div className="text-center text-zinc-600 dark:text-zinc-400 py-8">
              No sources available
            </div>
          ) : (
            <div className="space-y-6">
              {sources.map((source) => (
                <div key={source.threadId} className="border-b border-zinc-200 dark:border-zinc-800 pb-6 last:border-0 last:pb-0">
                  <Link
                    href={`/threads/${source.threadId}`}
                    className="text-lg font-semibold text-black dark:text-zinc-50 hover:underline mb-3 block"
                  >
                    {source.threadTitle}
                  </Link>
                  <div className="space-y-3">
                    {source.messages.map(({ messageId, message }) => (
                      <Link
                        key={messageId}
                        href={`/threads/${source.threadId}?message=${messageId}`}
                        className="block p-3 bg-zinc-50 dark:bg-zinc-800 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-750 transition-colors"
                      >
                        <div className="text-xs text-zinc-500 dark:text-zinc-500 mb-1">
                          {message.role === 'user' ? 'You' : 'Assistant'} • {new Date(message.createdAt).toLocaleDateString()}
                        </div>
                        <div className="text-sm text-black dark:text-zinc-50 line-clamp-3">
                          {message.content}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
