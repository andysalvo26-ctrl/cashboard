'use client';

import { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble';
import LoadingSkeleton from '@/components/v4/shared/LoadingSkeleton';
import EmptyState from '@/components/v4/shared/EmptyState';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

interface MessageListProps {
  messages: Message[];
  loading?: boolean;
  generating?: boolean;
}

export default function MessageList({ messages, loading = false, generating = false }: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, generating]);

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="max-w-3xl mx-auto space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex justify-start">
              <LoadingSkeleton className="h-16 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <EmptyState
          title="Start the conversation"
          description="Send a message to begin"
        />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      <div className="max-w-3xl mx-auto">
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {generating && (
          <div className="flex justify-start mb-4">
            <div className="px-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-pulse" />
                <div className="w-2 h-2 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                <div className="w-2 h-2 bg-zinc-400 dark:bg-zinc-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                <span className="text-xs text-zinc-500 dark:text-zinc-400 ml-2">Generating...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
