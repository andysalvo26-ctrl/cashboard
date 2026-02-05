'use client';

import { useEffect, useState, useCallback, useRef, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

interface Thread {
  id: string;
  title: string;
}

interface AttachedPage {
  id: string;
  title: string;
}

interface AvailablePage {
  id: string;
  title: string;
}

/**
 * Chat Page - MVP Spec Compliant
 * 
 * Per the MVP Build Specification:
 * - Interface resembles a standard chat or messaging app
 * - Conversation history area (user and assistant messages alternating)
 * - Prompt input box at the bottom
 * - If Pages are attached, show as small context chips
 * - Behaves like ChatGPT - no special formatting, just scrollable chat
 */
function ChatPageContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const threadId = params.threadId as string;
  
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [attachedPages, setAttachedPages] = useState<AttachedPage[]>([]);
  const [availablePages, setAvailablePages] = useState<AvailablePage[]>([]);
  const [showPagePicker, setShowPagePicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [inputValue, setInputValue] = useState('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load thread, messages, and attached pages
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [threadRes, messagesRes, pagesRes] = await Promise.all([
          fetch(`/api/db/threads/${threadId}`),
          fetch(`/api/db/threads/${threadId}/messages`),
          fetch(`/api/db/threads/${threadId}/pages`),
        ]);

        const threadData = await threadRes.json();
        const messagesData = await messagesRes.json();
        const pagesData = await pagesRes.json();

        if (threadData?.ok) setThread(threadData.thread);
        if (messagesData?.ok) setMessages(messagesData.messages || []);
        if (pagesData?.ok) setAttachedPages(pagesData.pages || []);

        // Auto-attach page from URL params
        const attachedPageId = searchParams.get('attachedPage');
        if (attachedPageId) {
          await fetch(`/api/db/threads/${threadId}/pages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pageId: attachedPageId }),
          });
          const refreshRes = await fetch(`/api/db/threads/${threadId}/pages`);
          const refreshData = await refreshRes.json();
          if (refreshData?.ok) setAttachedPages(refreshData.pages || []);
        }
      } catch (error) {
        console.error('[CHAT] Error loading data:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [threadId, searchParams]);

  // Focus input on load
  useEffect(() => {
    if (!loading && inputRef.current) {
      inputRef.current.focus();
    }
  }, [loading]);

  const loadMessages = useCallback(async () => {
    const response = await fetch(`/api/db/threads/${threadId}/messages`);
    const data = await response.json();
    if (data.ok) setMessages(data.messages || []);
  }, [threadId]);

  const handleSend = async () => {
    if (!inputValue.trim() || sending) return;

    const content = inputValue.trim();
    setInputValue('');

    // Optimistic update
    const tempMessage: Message = {
      id: `temp_${Date.now()}`,
      role: 'user',
      content,
      createdAt: Date.now(),
    };
    setMessages(prev => [...prev, tempMessage]);
    setSending(true);

    try {
      const response = await fetch(`/api/db/threads/${threadId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, role: 'user' }),
      });

      const data = await response.json();
      if (data.ok) {
        await loadMessages();
      } else {
        setMessages(prev => prev.filter(m => m.id !== tempMessage.id));
      }
    } catch (error) {
      setMessages(prev => prev.filter(m => m.id !== tempMessage.id));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Load available pages for picker
  const loadAvailablePages = async () => {
    const response = await fetch('/api/v3/pages');
    const data = await response.json();
    if (data.ok) setAvailablePages(data.pages || []);
  };

  const handleAttachPage = async (pageId: string) => {
    await fetch(`/api/db/threads/${threadId}/pages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageId }),
    });
    const response = await fetch(`/api/db/threads/${threadId}/pages`);
    const data = await response.json();
    if (data.ok) setAttachedPages(data.pages || []);
    setShowPagePicker(false);
  };

  const handleDetachPage = async (pageId: string) => {
    await fetch(`/api/db/threads/${threadId}/pages`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageId }),
    });
    setAttachedPages(prev => prev.filter(p => p.id !== pageId));
  };

  return (
    <div 
      className="flex-1 flex flex-col h-full overflow-hidden"
      style={{ background: 'var(--bg)' }}
    >
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div 
                className="w-6 h-6 border-2 rounded-full animate-spin"
                style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }}
              />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-20">
              <h2 
                className="text-xl font-medium mb-2"
                style={{ color: 'var(--text)' }}
              >
                {thread?.title || 'New chat'}
              </h2>
              <p style={{ color: 'var(--muted)' }}>
                Send a message to start the conversation
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      message.role === 'user' ? 'rounded-br-md' : 'rounded-bl-md'
                    }`}
                    style={
                      message.role === 'user'
                        ? { background: 'var(--accent)', color: 'var(--accent-fg)' }
                        : { background: 'var(--panel)', border: '1px solid var(--border)', color: 'var(--text)' }
                    }
                  >
                    <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
                      {message.content}
                    </p>
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div 
                    className="rounded-2xl rounded-bl-md px-4 py-3"
                    style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}
                  >
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--muted)' }} />
                      <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--muted)', animationDelay: '0.2s' }} />
                      <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--muted)', animationDelay: '0.4s' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input Area */}
      <div 
        className="border-t px-4 py-4"
        style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
      >
        <div className="max-w-3xl mx-auto">
          {/* Attached Pages Chips */}
          {attachedPages.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {attachedPages.map((page) => (
                <div 
                  key={page.id}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs"
                  style={{ background: 'var(--panel)', border: '1px solid var(--border)', color: 'var(--text)' }}
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--muted)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>{page.title}</span>
                  <button
                    onClick={() => handleDetachPage(page.id)}
                    className="hover:opacity-70 ml-0.5"
                    style={{ color: 'var(--muted)' }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input Box */}
          <div 
            className="relative flex items-end gap-2 rounded-2xl p-1"
            style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}
          >
            {/* Add Page Button */}
            <div className="relative">
              <button
                onClick={() => {
                  loadAvailablePages();
                  setShowPagePicker(!showPagePicker);
                }}
                className="p-2.5 rounded-xl transition-colors hover:opacity-70"
                style={{ color: 'var(--muted)' }}
                title="Add page context"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </button>
              
              {/* Page Picker Dropdown */}
              {showPagePicker && (
                <div 
                  className="absolute bottom-full left-0 mb-2 w-64 max-h-60 overflow-y-auto rounded-lg shadow-lg z-10"
                  style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}
                >
                  {availablePages.length === 0 ? (
                    <div className="p-4 text-sm" style={{ color: 'var(--muted)' }}>
                      No pages available
                    </div>
                  ) : (
                    <div className="py-1">
                      {availablePages
                        .filter(p => !attachedPages.some(ap => ap.id === p.id))
                        .map((page) => (
                          <button
                            key={page.id}
                            onClick={() => handleAttachPage(page.id)}
                            className="w-full px-4 py-2.5 text-left text-sm hover:opacity-80 transition-colors"
                            style={{ color: 'var(--text)' }}
                          >
                            {page.title}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Text Input */}
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message..."
              disabled={loading || sending}
              rows={1}
              className="flex-1 resize-none py-2.5 px-1 bg-transparent focus:outline-none text-[15px]"
              style={{ color: 'var(--text)', minHeight: '24px', maxHeight: '200px' }}
            />

            {/* Send Button */}
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || loading || sending}
              className="p-2.5 rounded-xl transition-colors disabled:opacity-30"
              style={{ 
                background: inputValue.trim() ? 'var(--accent)' : 'transparent',
                color: inputValue.trim() ? 'var(--accent-fg)' : 'var(--muted)'
              }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
      </div>
    }>
      <ChatPageContent />
    </Suspense>
  );
}
