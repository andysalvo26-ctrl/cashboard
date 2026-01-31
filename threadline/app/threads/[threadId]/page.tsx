'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import PromptInput from '../../components/prompt-input';

interface Message {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  attachedPageIds?: string[];
  modelPreset?: 'fast' | 'balanced' | 'deep';
}

interface Page {
  id: string;
  title: string;
}

interface Artifact {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export default function ThreadPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const threadId = params.threadId as string;
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [attachedPages, setAttachedPages] = useState<Page[]>([]);
  const [availablePages, setAvailablePages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [toast, setToast] = useState<{ message: string; visible: boolean }>({ message: '', visible: false });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [pagePreview, setPagePreview] = useState<any>(null);
  const [creatingPage, setCreatingPage] = useState(false);
  const [createdPageId, setCreatedPageId] = useState<string | null>(null);
  const [createdPageTitle, setCreatedPageTitle] = useState<string | null>(null);
  const [createdPageBody, setCreatedPageBody] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const shouldAutoScrollRef = useRef<boolean>(true);

  useEffect(() => {
    // Check for message anchor in URL
    const messageId = searchParams.get('message');
    
    // Load thread, messages, and available pages
    Promise.all([
      fetch(`/api/threads/${threadId}`).then(res => res.json()),
      fetch(`/api/threads/${threadId}/messages`).then(res => res.json()),
      fetch('/api/artifacts').then(res => res.json()),
    ])
      .then(([threadData, messagesData, pagesData]) => {
        if (threadData.ok) {
          const loadedThread = threadData.thread;
          setThread(loadedThread);

          // Load attached Pages if present (Flow B)
          if (loadedThread.attachedPageIds && loadedThread.attachedPageIds.length > 0) {
            Promise.all(
              loadedThread.attachedPageIds.map(pageId =>
                fetch(`/api/artifacts/${pageId}`)
                  .then(res => res.json())
                  .then(data => data.ok ? { id: data.artifact.id, title: data.artifact.title } : null)
              )
            ).then(pages => {
              setAttachedPages(pages.filter((p): p is Page => p !== null));
            });
          }
        }
        if (messagesData.ok) {
          setMessages(messagesData.messages || []);
          
          // Scroll to message if anchor present
          const messageId = searchParams.get('message');
          if (messageId && messagesData.messages) {
            setTimeout(() => {
              const element = document.getElementById(`msg-${messageId}`);
              if (element) {
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                // Highlight briefly
                element.classList.add('ring-2', 'ring-blue-500', 'rounded-lg', 'p-2');
                setTimeout(() => {
                  element.classList.remove('ring-2', 'ring-blue-500', 'rounded-lg', 'p-2');
                }, 2000);
              }
            }, 100);
          }
        }
        if (pagesData?.ok) {
          setAvailablePages(pagesData.artifacts || []);
        }
        setLoading(false);
      })
      .catch((error) => {
        console.error('[THREAD] Error loading thread:', error);
        setLoading(false);
      });
  }, [threadId, searchParams]);

  // Handle initial message from query string
  useEffect(() => {
    const initialMessage = searchParams.get('initialMessage');
    if (initialMessage && messages.length === 0 && !sending && !loading) {
      // Auto-send initial message after a brief delay
      const timer = setTimeout(() => {
        handleSendMessage(initialMessage, []);
      }, 300);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, messages.length, sending, loading]);

  // Close model selector when clicking outside
  useEffect(() => {
    if (!showModelSelector) return;
    
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.model-selector-container')) {
        setShowModelSelector(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showModelSelector]);

  // Auto-scroll helper: only scroll if user is near bottom
  const checkAndScroll = () => {
    if (!messagesContainerRef.current || !messagesEndRef.current) return;
    
    const container = messagesContainerRef.current;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
    
    if (isNearBottom || shouldAutoScrollRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      shouldAutoScrollRef.current = true;
    }
  };

  useEffect(() => {
    // Scroll to bottom when messages change (only if user is at bottom)
    checkAndScroll();
  }, [messages]);

  // Track scroll position to determine if user scrolled up
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
      shouldAutoScrollRef.current = isNearBottom;
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  const showToast = (message: string) => {
    setToast({ message, visible: true });
    setTimeout(() => setToast({ message: '', visible: false }), 2000);
  };

  const handleCopyMessage = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      showToast('Copied to clipboard');
    } catch (error) {
      console.error('[THREAD] Error copying:', error);
      showToast('Failed to copy');
    }
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setStreaming(false);
      setSending(false);
    }
  };

  const handleRegenerate = async () => {
    if (messages.length < 2) return;
    
    // Find last user message and its assistant reply
    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    
    if (lastUserIndex === -1) return;
    
    const lastUserMessage = messages[lastUserIndex];
    const lastAssistantIndex = lastUserIndex + 1;
    
    // Remove last assistant message(s) if present
    if (lastAssistantIndex < messages.length && messages[lastAssistantIndex].role === 'assistant') {
      setMessages(prev => prev.slice(0, lastAssistantIndex));
    }
    
    // Re-send the user message
    await handleSendMessage(lastUserMessage.content, attachedPages.map(p => p.id));
  };

  const handleSendMessage = async (prompt: string, attachedPageIds: string[]) => {
    if (!prompt.trim() || sending) return;

    setErrorMessage(null); // Clear previous errors
    setSending(true);
    setStreaming(true);
    shouldAutoScrollRef.current = true; // Ensure scroll on new message

    // Optimistically add user message
    const tempUserMessage: Message = {
      id: `temp_${Date.now()}`,
      threadId,
      role: 'user',
      content: prompt,
      createdAt: Date.now(),
    };
    setMessages(prev => [...prev, tempUserMessage]);

    // Create abort controller for stop functionality
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    // Create temp assistant message for streaming
    const tempAssistantMessageId = `temp_assistant_${Date.now()}`;
    const tempAssistantMessage: Message = {
      id: tempAssistantMessageId,
      threadId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };
    setMessages(prev => [...prev, tempAssistantMessage]);

    try {
      const response = await fetch(`/api/threads/${threadId}/messages/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          content: prompt, 
          attachedPageIds: attachedPageIds.length > 0 ? attachedPageIds : undefined 
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullAssistantContent = '';

      if (!reader) {
        throw new Error('No response body');
      }

      let currentEvent = '';
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('event: ')) {
            currentEvent = line.substring(7).trim();
            continue;
          }
          if (line.startsWith('data: ')) {
            const data = line.substring(6).trim();
            if (!data) continue;
            
            try {
              const parsed = JSON.parse(data);
              
              if (currentEvent === 'error') {
                throw new Error(parsed.error || 'Unknown error');
              }
              
              if (currentEvent === 'user_message' && parsed.message) {
                // Replace temp user message with real one (maintain order)
                setMessages(prev => {
                  const index = prev.findIndex(msg => msg.id === tempUserMessage.id);
                  if (index === -1) {
                    // Temp message already replaced or not found, just ensure real message exists
                    const exists = prev.some(msg => msg.id === parsed.message.id);
                    return exists ? prev : [...prev, parsed.message];
                  }
                  // Replace temp with real message at same position
                  const updated = [...prev];
                  updated[index] = parsed.message;
                  return updated;
                });
              }
              
              if (currentEvent === 'token' && parsed.token) {
                // Stream token - update placeholder assistant message in place
                fullAssistantContent += parsed.token;
                setMessages(prev => prev.map(msg => 
                  msg.id === tempAssistantMessageId 
                    ? { ...msg, content: fullAssistantContent }
                    : msg
                ));
                // Auto-scroll during streaming if user is at bottom
                checkAndScroll();
              }
              
              if (currentEvent === 'done' && parsed.message) {
                // Replace temp assistant message with final persisted message
                setMessages(prev => prev.map(msg => 
                  msg.id === tempAssistantMessageId 
                    ? parsed.message
                    : msg
                ));
                // Ensure scroll after completion
                setTimeout(() => checkAndScroll(), 100);
              }
              
              if (currentEvent === 'thread_title' && parsed.title) {
                // Update thread title
                setThread(prev => prev ? { ...prev, title: parsed.title } : null);
              }
            } catch (e: any) {
              // If it's an error event, throw it
              if (currentEvent === 'error') {
                const errorMsg = typeof parsed === 'object' && parsed?.error 
                  ? parsed.error 
                  : (typeof data === 'string' ? data : 'Unknown error');
                throw new Error(errorMsg);
              }
              // Otherwise ignore JSON parse errors for incomplete data
            }
          }
        }
      }

      // Reload thread to get updated title (if auto-named)
      const threadResponse = await fetch(`/api/threads/${threadId}`);
      const threadData = await threadResponse.json();
      if (threadData.ok && threadData.thread) {
        setThread(threadData.thread);
      }

      // Clear query string if present
      if (searchParams.get('initialMessage')) {
        router.replace(`/threads/${threadId}`, { scroll: false });
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        // User stopped generation - remove temp assistant message
        setMessages(prev => prev.filter(msg => msg.id !== tempAssistantMessageId));
      } else {
        console.error('[THREAD] Error sending message:', error);
        // Remove temp messages on error
        setMessages(prev => prev.filter(msg => 
          msg.id !== tempUserMessage.id && msg.id !== tempAssistantMessageId
        ));
        
        // Show error message inline
        const errorMsg = error.message || 'Failed to send message. Please try again.';
        setErrorMessage(errorMsg);
      }
    } finally {
      setSending(false);
      setStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleStartRename = () => {
    if (thread) {
      setIsRenaming(true);
      setRenameValue(thread.title);
      setTimeout(() => renameInputRef.current?.focus(), 0);
    }
  };

  const handleSaveRename = async () => {
    if (!thread || !renameValue.trim()) {
      setIsRenaming(false);
      return;
    }

    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: renameValue.trim() }),
      });

      const data = await response.json();
      if (data.ok && data.thread) {
        setThread(data.thread);
        setIsRenaming(false);
      } else {
        setErrorMessage(data.error || 'Failed to rename thread');
      }
    } catch (error) {
      console.error('[THREAD] Error renaming thread:', error);
      setErrorMessage('Failed to rename thread. Please try again.');
    }
  };

  const handleCancelRename = () => {
    setIsRenaming(false);
    setRenameValue('');
  };

  const handlePresetChange = async (preset: 'fast' | 'balanced' | 'deep') => {
    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelPreset: preset }),
      });

      const data = await response.json();
      if (data.ok && data.thread) {
        setThread(data.thread);
        setShowModelSelector(false);
      } else {
        setErrorMessage(data.error || 'Failed to update model preset');
      }
    } catch (error) {
      console.error('[THREAD] Error updating model preset:', error);
      setErrorMessage('Failed to update model preset. Please try again.');
    }
  };

  const handleClearConversation = async () => {
    try {
      const response = await fetch(`/api/threads/${threadId}/messages`, {
        method: 'DELETE',
      });

      const data = await response.json();
      if (data.ok) {
        setMessages([]);
        showToast('Messages cleared');
        // Note: Pages remain attached (ship-safe default)
      } else {
        setErrorMessage(data.error || 'Failed to clear conversation');
      }
    } catch (error) {
      console.error('[THREAD] Error clearing conversation:', error);
      setErrorMessage('Failed to clear conversation');
    }
  };

  const handleCreatePageFromThread = () => {
    // Navigate to create page with current thread preselected
    router.push(`/artifacts/new?threads=${threadId}`);
  };

  const handleCommitPage = async () => {
    if (!pagePreview) {
      setErrorMessage('No page preview to commit');
      return;
    }

    setCreatingPage(true);
    setErrorMessage(null);

    try {
      const title = pagePreview.title || `Page from ${thread?.title || 'thread'}`;
      
      const response = await fetch('/api/artifacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          pageDraft: pagePreview,
        }),
      });

      const data = await response.json();
      if (data.ok && data.artifact) {
        setCreatedPageId(data.artifact.id);
        setCreatedPageTitle(data.artifact.title);
        setCreatedPageBody(pagePreview.one_liner || '');
        setPagePreview(null);
        showToast('Page created successfully');
        
        // Reload available pages
        const pagesResponse = await fetch('/api/artifacts');
        const pagesData = await pagesResponse.json();
        if (pagesData.ok) {
          setAvailablePages(pagesData.artifacts || []);
        }
      } else {
        setErrorMessage(data.error || 'Failed to create page');
      }
    } catch (error: any) {
      console.error('[THREAD] Error committing page:', error);
      setErrorMessage('Failed to create page');
    } finally {
      setCreatingPage(false);
    }
  };

  const handleAttachCreatedPage = async () => {
    if (!createdPageId) return;

    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attachedPageIds: [...(thread?.attachedPageIds || []), createdPageId],
        }),
      });

      const data = await response.json();
      if (data.ok && data.thread) {
        setThread(data.thread);
        // Reload attached pages
        if (data.thread.attachedPageIds && data.thread.attachedPageIds.length > 0) {
          const pages = await Promise.all(
            data.thread.attachedPageIds.map((pageId: string) =>
              fetch(`/api/artifacts/${pageId}`)
                .then(res => res.json())
                .then(data => data.ok ? { id: data.artifact.id, title: data.artifact.title } : null)
            )
          );
          setAttachedPages(pages.filter((p): p is Page => p !== null));
        }
        showToast('Page attached');
      } else {
        setErrorMessage(data.error || 'Failed to attach page');
      }
    } catch (error) {
      console.error('[THREAD] Error attaching page:', error);
      setErrorMessage('Failed to attach page');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="text-black dark:text-zinc-50">Loading...</div>
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="max-w-md px-6 py-12 text-center">
          <h1 className="text-2xl font-semibold mb-4 text-black dark:text-zinc-50">
            Thread not found
          </h1>
          <Link
            href="/"
            className="inline-block px-4 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      {/* Header */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-3">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-2 mb-2">
            {isRenaming ? (
              <>
                <input
                  ref={renameInputRef}
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleSaveRename();
                    } else if (e.key === 'Escape') {
                      handleCancelRename();
                    }
                  }}
                  onBlur={handleSaveRename}
                  className="flex-1 px-2 py-1 text-lg font-semibold text-black dark:text-zinc-50 bg-transparent border border-zinc-300 dark:border-zinc-700 rounded focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                />
              </>
            ) : (
              <>
                <h1 className="text-lg font-semibold text-black dark:text-zinc-50 flex-1">
                  {thread.title}
                </h1>
                {/* SHIP-DAY FIX: Remove model preset selector - choice creates confusion, default to balanced */}
                {/* Users don't need to understand Fast/Balanced/Deep on day 1. Clear beats flexible. */}
                <button
                  onClick={handleStartRename}
                  className="px-2 py-1 text-xs text-zinc-500 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded transition-colors"
                  title="Rename thread"
                >
                  Rename
                </button>
              </>
            )}
          </div>
          
          {/* Attached Pages (Flow B) - Only show when Pages exist (removes "No Pages attached" confusion) */}
          {attachedPages.length > 0 && (
            <div data-testid="attached-pages" className="flex flex-wrap items-center gap-2 mt-2 px-3 py-2 bg-zinc-50 dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Assistant will use:</span>
              {attachedPages.map((page) => (
                <Link
                  key={page.id}
                  data-testid={`attached-page-${page.id}`}
                  href={`/artifacts/${page.id}`}
                  className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
                >
                  {page.title}
                </Link>
              ))}
            </div>
          )}
          
          {/* Create Page CTA - Primary in header */}
          {messages.length > 0 && (
            <div className="mt-2">
              <button
                data-testid="create-page-from-thread"
                onClick={handleCreatePageFromThread}
                className="px-4 py-2 text-sm bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity font-medium"
              >
                Create Page
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="px-4 py-3 bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800">
          <div className="max-w-3xl mx-auto flex items-start justify-between gap-2">
            <div className="flex-1">
              <p className="text-sm text-red-800 dark:text-red-200 font-medium">
                {errorMessage}
              </p>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200"
              aria-label="Dismiss error"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-zinc-600 dark:text-zinc-400 mb-2">
                No messages yet. Start the conversation.
              </p>
              {attachedPages.length > 0 && (
                <p className="text-xs text-zinc-500 dark:text-zinc-500">
                  Assistant will reference: {attachedPages.map(p => p.title).join(', ')}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message, index) => {
                const isLastAssistant = message.role === 'assistant' && index === messages.length - 1;
                const isLastMessage = index === messages.length - 1;
                
                return (
                  <div
                    key={message.id}
                    id={`msg-${message.id}`}
                    data-testid={`message-${message.role}-${message.id}`}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'} group`}
                  >
                    <div
                      className={`max-w-[85%] relative rounded-lg px-4 py-2.5 ${
                        message.role === 'user'
                          ? 'bg-black dark:bg-white text-white dark:text-black'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50'
                      }`}
                    >
                      {/* Page Context Indicator - Only for assistant messages when Pages attached */}
                      {message.role === 'assistant' && attachedPages.length > 0 && (
                        <div className="mb-3 pb-2 border-b border-zinc-300 dark:border-zinc-700">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wide">
                              Referencing:
                            </span>
                            {attachedPages.map((page) => (
                              <Link
                                key={page.id}
                                href={`/artifacts/${page.id}`}
                                className="px-2 py-0.5 text-xs font-medium bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded border border-zinc-300 dark:border-zinc-600 hover:bg-zinc-300 dark:hover:bg-zinc-600 transition-colors"
                              >
                                {page.title}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {message.content || (streaming && message.role === 'assistant' && index === messages.length - 1 ? '...' : '')}
                      </p>
                      
                      {/* Message actions */}
                      <div className={`flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <button
                          onClick={() => handleCopyMessage(message.content)}
                          className={`px-2 py-1 text-xs rounded transition-colors ${
                            message.role === 'user'
                              ? 'text-white/70 hover:text-white hover:bg-white/20'
                              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                          }`}
                          title="Copy message"
                        >
                          Copy
                        </button>
                        {isLastAssistant && !streaming && (
                          <button
                            onClick={handleRegenerate}
                            className={`px-2 py-1 text-xs rounded transition-colors ${
                              message.role === 'user'
                                ? 'text-white/70 hover:text-white hover:bg-white/20'
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                            title="Regenerate response"
                          >
                            Regenerate
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input - Pinned to bottom */}
      <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <div className="max-w-3xl mx-auto">
          {streaming && (
            <div className="mb-2 flex items-center justify-between" data-testid="streaming-indicator">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Streaming...</span>
              <button
                data-testid="stop-generating-button"
                onClick={handleStopGeneration}
                className="px-4 py-1.5 text-sm bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium"
              >
                Stop generating
              </button>
            </div>
          )}
          {/* Clear button - SHIP-DAY FIX: Explicitly state Pages stay attached (removes trust confusion) */}
          {messages.length > 0 && (
            <div className="mb-2 flex items-center justify-end gap-2">
              <button
                data-testid="clear-conversation-button"
                onClick={handleClearConversation}
                disabled={streaming}
                className="px-3 py-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded transition-colors disabled:opacity-50"
                title={attachedPages.length > 0 ? "Clear messages (Pages stay attached)" : "Clear conversation"}
              >
                Clear {attachedPages.length > 0 && <span className="text-zinc-400">messages</span>}
              </button>
            </div>
          )}
          <PromptInput
            onSend={handleSendMessage}
            placeholder="Type your message..."
            disabled={sending}
            pages={availablePages}
          />
        </div>
      </div>

      {/* Toast notification */}
      {toast.visible && (
        <div className="fixed bottom-24 left-1/2 transform -translate-x-1/2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-black px-4 py-2 rounded-lg shadow-lg z-50 text-sm">
          {toast.message}
        </div>
      )}
    </div>
  );
}
