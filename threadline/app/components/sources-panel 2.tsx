'use client';

import Link from 'next/link';
import { BlockCitation } from '@/lib/artifacts';

interface Message {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  createdAt: number;
}

interface ThreadSource {
  threadId: string;
  threadTitle: string;
  messages: Array<{
    messageId: string;
    message: Message;
    excerpt?: string;
  }>;
}

interface SourcesPanelProps {
  sources: ThreadSource[];
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function SourcesPanel({ sources, collapsed, onToggleCollapse }: SourcesPanelProps) {
  if (collapsed) {
    return (
      <div className="w-12 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col items-center py-4">
        <button
          onClick={onToggleCollapse}
          className="p-2 text-zinc-500 dark:text-zinc-500 hover:text-black dark:hover:text-zinc-50 transition-colors"
          title="Show sources"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="w-80 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col">
      {/* Header - Subtle, secondary */}
      <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50 dark:bg-zinc-950">
        <h2 className="text-xs font-medium text-zinc-500 dark:text-zinc-500 uppercase tracking-wide">Source Threads</h2>
        <button
          onClick={onToggleCollapse}
          className="p-1 text-zinc-400 dark:text-zinc-600 hover:text-zinc-600 dark:hover:text-zinc-400 transition-colors"
          title="Hide sources"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      </div>

      {/* Sources List */}
      <div className="flex-1 overflow-y-auto">
        {sources.length === 0 ? (
          <div className="p-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
            No sources
          </div>
        ) : (
          <div className="py-2">
            {sources.map((source) => (
              <div key={source.threadId} className="mb-4">
                {/* Thread Header */}
                <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800">
                  <Link
                    href={`/threads/${source.threadId}`}
                    className="text-sm font-medium text-black dark:text-zinc-50 hover:text-zinc-600 dark:hover:text-zinc-400 transition-colors"
                  >
                    {source.threadTitle}
                  </Link>
                  <div className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5">
                    {source.messages.length} citation{source.messages.length !== 1 ? 's' : ''}
                  </div>
                </div>

                {/* Messages */}
                <div className="px-2 py-1">
                  {source.messages.map(({ messageId, message, excerpt }) => (
                    <Link
                      key={messageId}
                      href={`/threads/${source.threadId}?message=${messageId}`}
                      className="block px-2 py-2 mb-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors group"
                    >
                      <div className="flex items-start gap-2">
                        <div className={`flex-shrink-0 w-1.5 h-1.5 rounded-full mt-1.5 ${
                          message.role === 'user' 
                            ? 'bg-blue-500' 
                            : 'bg-green-500'
                        }`} />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs text-zinc-500 dark:text-zinc-500 mb-1">
                            {message.role === 'user' ? 'You' : 'Assistant'}
                          </div>
                          {excerpt ? (
                            <div className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-2 group-hover:text-black dark:group-hover:text-zinc-50 transition-colors">
                              {excerpt}
                            </div>
                          ) : (
                            <div className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-2 group-hover:text-black dark:group-hover:text-zinc-50 transition-colors">
                              {message.content.substring(0, 100)}
                              {message.content.length > 100 ? '...' : ''}
                            </div>
                          )}
                        </div>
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
  );
}
