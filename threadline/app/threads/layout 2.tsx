'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useKeyboardShortcuts } from '../hooks/use-keyboard-shortcuts';
import { CanvasShell } from '../components/ui/canvas-shell';
import { MotionWrapper } from '../components/ui/motion-wrapper';
import { Button } from '../components/ui/button';

interface Thread {
  id: string;
  title: string;
  updatedAt: number;
}

interface Page {
  id: string;
  title: string;
  updatedAt: number;
}

export default function ThreadsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [threadSearch, setThreadSearch] = useState('');
  const [pageSearch, setPageSearch] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    threads: Array<{ id: string; title: string; match: string }>;
    messages: Array<{ id: string; threadId: string; threadTitle: string; content: string; match: string }>;
    pages: Array<{ id: string; title: string; match: string }>;
  } | null>(null);
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [showThreadMenu, setShowThreadMenu] = useState<string | null>(null);
  
  // Determine active section based on current route
  const activeSection: 'threads' | 'pages' = pathname.startsWith('/artifacts') ? 'pages' : 'threads';

  const loadData = () => {
    Promise.all([
      fetch(`/api/threads?includeArchived=${showArchived}`).then(res => res.json()),
      fetch('/api/artifacts').then(res => res.json()),
    ]).then(([threadsData, pagesData]) => {
      if (threadsData?.ok) {
        const loadedThreads = (threadsData.threads || []).sort(
          (a: Thread, b: Thread) => {
            // Sort by lastActivityAt desc, fallback to createdAt
            const aTime = (a as any).lastActivityAt || a.createdAt;
            const bTime = (b as any).lastActivityAt || b.createdAt;
            return bTime - aTime;
          }
        );
        setThreads(loadedThreads);
      }
      if (pagesData?.ok) {
        const loadedPages = (pagesData.artifacts || []).sort(
          (a: Page, b: Page) => b.updatedAt - a.updatedAt
        );
        setPages(loadedPages);
      }
    });
  };

  // Global search
  useEffect(() => {
    if (!globalSearch.trim()) {
      setSearchResults(null);
      return;
    }

    const timeoutId = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(globalSearch.trim())}`)
        .then(res => res.json())
        .then(data => {
          if (data.ok) {
            setSearchResults({
              threads: data.threads || [],
              messages: data.messages || [],
              pages: data.pages || [],
            });
          }
        })
        .catch(error => {
          console.error('[SIDEBAR] Error searching:', error);
        });
    }, 300); // Debounce

    return () => clearTimeout(timeoutId);
  }, [globalSearch]);

  useEffect(() => {
    loadData();
  }, [showArchived]);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (showThreadMenu && !(e.target as Element).closest('.thread-menu-container')) {
        setShowThreadMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showThreadMenu]);

  const handleNewChat = async () => {
    // Optimistically add thread to sidebar
    const tempThreadId = `temp_${Date.now()}`;
    const optimisticThread: Thread = {
      id: tempThreadId,
      title: 'New chat',
      updatedAt: Date.now(),
      createdAt: Date.now(),
    } as Thread;
    
    setThreads(prev => [optimisticThread, ...prev]);
    
    try {
      const response = await fetch('/api/threads', {
        method: 'POST',
      });
      const data = await response.json();
      if (data.ok && data.thread) {
        // Replace optimistic thread with real one
        setThreads(prev => prev.map(t => t.id === tempThreadId ? data.thread : t));
        loadData();
        router.refresh();
        router.push(`/threads/${data.thread.id}`);
      } else {
        // Remove optimistic thread on error
        setThreads(prev => prev.filter(t => t.id !== tempThreadId));
        alert(`Error: ${data.error || 'Failed to create thread'}`);
      }
    } catch (error) {
      // Remove optimistic thread on error
      setThreads(prev => prev.filter(t => t.id !== tempThreadId));
      console.error('[SIDEBAR] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  };

  const filteredThreads = threads.filter(t => {
    if (!showArchived && (t as any).archived) return false;
    if (showArchived && !(t as any).archived) return false;
    return t.title.toLowerCase().includes(threadSearch.toLowerCase());
  });
  const filteredPages = pages.filter(p =>
    p.title.toLowerCase().includes(pageSearch.toLowerCase())
  );

  const handleArchiveThread = async (threadId: string) => {
    const oldThread = threads.find(t => t.id === threadId);
    
    // Optimistically remove from visible list
    setThreads(prev => prev.filter(t => t.id !== threadId));
    
    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: true }),
      });
      const data = await response.json();
      if (data.ok) {
        loadData();
        router.refresh();
        setShowThreadMenu(null);
      } else {
        // Revert on error
        if (oldThread) {
          setThreads(prev => [...prev, oldThread].sort((a, b) => {
            const aTime = (a as any).lastActivityAt || a.updatedAt;
            const bTime = (b as any).lastActivityAt || b.updatedAt;
            return bTime - aTime;
          }));
        }
        alert(`Error: ${data.error || 'Failed to archive thread'}`);
      }
    } catch (error) {
      // Revert on error
      if (oldThread) {
        setThreads(prev => [...prev, oldThread].sort((a, b) => {
          const aTime = (a as any).lastActivityAt || a.updatedAt;
          const bTime = (b as any).lastActivityAt || b.updatedAt;
          return bTime - aTime;
        }));
      }
      console.error('[SIDEBAR] Error archiving thread:', error);
      alert('Failed to archive thread');
    }
  };

  const handleUnarchiveThread = async (threadId: string) => {
    // Load thread data optimistically (will be replaced by loadData)
    try {
      const threadResponse = await fetch(`/api/threads/${threadId}`);
      const threadData = await threadResponse.json();
      if (threadData.ok && threadData.thread) {
        // Optimistically add to visible list
        setThreads(prev => {
          const updated = [...prev, threadData.thread].sort((a, b) => {
            const aTime = (a as any).lastActivityAt || a.updatedAt;
            const bTime = (b as any).lastActivityAt || b.updatedAt;
            return bTime - aTime;
          });
          return updated;
        });
      }
    } catch (error) {
      console.error('[SIDEBAR] Error preloading thread:', error);
    }
    
    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: false }),
      });
      const data = await response.json();
      if (data.ok) {
        loadData();
        router.refresh();
        setShowThreadMenu(null);
      } else {
        alert(`Error: ${data.error || 'Failed to unarchive thread'}`);
      }
    } catch (error) {
      console.error('[SIDEBAR] Error unarchiving thread:', error);
      alert('Failed to unarchive thread');
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const handleStartRename = (thread: Thread, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setRenamingThreadId(thread.id);
    setRenameValue(thread.title);
  };

  const handleSaveRename = async (threadId: string) => {
    if (!renameValue.trim()) {
      setRenamingThreadId(null);
      return;
    }

    const newTitle = renameValue.trim();
    const oldThread = threads.find(t => t.id === threadId);
    
    // Optimistically update thread title
    if (oldThread) {
      setThreads(prev => prev.map(t => t.id === threadId ? { ...t, title: newTitle } : t));
    }

    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle }),
      });

      const data = await response.json();
      if (data.ok) {
        loadData();
        router.refresh();
        setRenamingThreadId(null);
      } else {
        // Revert on error
        if (oldThread) {
          setThreads(prev => prev.map(t => t.id === threadId ? oldThread : t));
        }
        alert(`Error: ${data.error || 'Failed to rename thread'}`);
      }
    } catch (error) {
      // Revert on error
      if (oldThread) {
        setThreads(prev => prev.map(t => t.id === threadId ? oldThread : t));
      }
      console.error('[SIDEBAR] Error renaming thread:', error);
      alert('Failed to rename thread. Please try again.');
    }
  };

  const handleCancelRename = () => {
    setRenamingThreadId(null);
    setRenameValue('');
  };

  useKeyboardShortcuts({
    onNewChat: handleNewChat,
    onCreatePage: () => router.push('/artifacts/new'),
    onFocusSearch: () => {
      const input = document.querySelector('input[type="text"][placeholder*="Search"]') as HTMLInputElement;
      if (input) {
        input.focus();
        input.select();
      }
    },
  });

  return (
    <div className="flex h-screen bg-zinc-50 font-sans dark:bg-black">
      {/* Sidebar */}
      <div className="w-64 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col">
        {/* Header with Logo and New Chat */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
          <Link
            href="/"
            className="block px-3 py-2 text-base font-semibold text-black dark:text-zinc-50 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 rounded-md transition-colors"
          >
            Threadline
          </Link>
          <Button
            onClick={handleNewChat}
            variant="primary"
            size="sm"
            className="w-full"
          >
            + New Chat
          </Button>
        </div>

        {/* Home Button */}
        <div className="px-3 py-2 border-b border-zinc-200 dark:border-zinc-800">
          <Link
            href="/"
            className={`block px-3 py-2 text-sm font-medium rounded-md transition-colors ${
              pathname === '/'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
            }`}
          >
            Home
          </Link>
        </div>

        {/* Section Tabs */}
        <div className="flex border-b border-zinc-200 dark:border-zinc-800">
          <button
            onClick={() => {
              if (threads.length > 0) {
                router.push(`/threads/${threads[0].id}`);
              } else {
                router.push('/');
              }
            }}
            className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeSection === 'threads'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50 border-b-2 border-black dark:border-white'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
            }`}
          >
            Threads
          </button>
          <button
            onClick={() => {
              if (pages.length > 0) {
                router.push(`/artifacts/${pages[0].id}`);
              }
            }}
            className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
              activeSection === 'pages'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50 border-b-2 border-black dark:border-white'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900'
            }`}
          >
            Pages
          </button>
        </div>

        {/* Global Search */}
        <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
          <input
            type="text"
            data-testid="global-search-input"
            placeholder="Search threads, messages, pages..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
          />
        </div>

        {/* Search Results */}
        {searchResults && globalSearch.trim() && (
          <div className="flex-1 overflow-y-auto border-b border-zinc-200 dark:border-zinc-800">
            <div className="p-2 space-y-4">
              {searchResults.threads.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-xs font-semibold text-zinc-500 dark:text-zinc-500 uppercase">
                    Threads
                  </div>
                  {searchResults.threads.map((result) => (
                    <Link
                      key={result.id}
                      href={`/threads/${result.id}`}
                      onClick={() => setGlobalSearch('')}
                      className="block px-2 py-1.5 text-sm text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded"
                    >
                      {result.title}
                    </Link>
                  ))}
                </div>
              )}
              {searchResults.messages.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-xs font-semibold text-zinc-500 dark:text-zinc-500 uppercase">
                    Messages
                  </div>
                  {searchResults.messages.map((result) => (
                    <Link
                      key={result.id}
                      href={`/threads/${result.threadId}?message=${result.id}`}
                      onClick={() => setGlobalSearch('')}
                      className="block px-2 py-1.5 text-sm text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded"
                    >
                      <div className="font-medium">{result.threadTitle}</div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-500 truncate mt-0.5">
                        {result.content}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              {searchResults.pages.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-xs font-semibold text-zinc-500 dark:text-zinc-500 uppercase">
                    Pages
                  </div>
                  {searchResults.pages.map((result) => (
                    <Link
                      key={result.id}
                      href={`/artifacts/${result.id}`}
                      onClick={() => setGlobalSearch('')}
                      className="block px-2 py-1.5 text-sm text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded"
                    >
                      {result.title}
                    </Link>
                  ))}
                </div>
              )}
              {searchResults.threads.length === 0 && 
               searchResults.messages.length === 0 && 
               searchResults.pages.length === 0 && (
                <div className="px-2 py-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
                  No results found
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section Search Inputs (when not in global search) */}
        {!globalSearch.trim() && (
          <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
            <input
              type="text"
              placeholder={activeSection === 'threads' ? 'Search threads...' : 'Search pages...'}
              value={activeSection === 'threads' ? threadSearch : pageSearch}
              onChange={(e) => {
                if (activeSection === 'threads') {
                  setThreadSearch(e.target.value);
                } else {
                  setPageSearch(e.target.value);
                }
              }}
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
            />
          </div>
        )}

        {/* Threads List */}
        {activeSection === 'threads' && !globalSearch.trim() && (
          <>
            {/* Show Archived Toggle */}
            <div className="px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs text-zinc-500 dark:text-zinc-500">Threads</span>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="w-3 h-3 rounded border-zinc-300 dark:border-zinc-700 text-black dark:text-white focus:ring-1 focus:ring-black dark:focus:ring-white"
                />
                <span className="text-xs text-zinc-500 dark:text-zinc-500">Show archived</span>
              </label>
            </div>
            <div className="flex-1 overflow-y-auto">
              {filteredThreads.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">
                    {threadSearch ? 'No threads found' : showArchived ? 'No archived threads' : 'No threads yet'}
                  </p>
                  {!threadSearch && !showArchived && (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Start a conversation to create your first thread
                    </p>
                  )}
                </div>
              ) : (
                <div className="py-2">
                  {filteredThreads.map((thread) => (
                    <div
                      key={thread.id}
                      data-testid={`thread-item-${thread.id}`}
                      className={`group px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors relative thread-menu-container ${
                        pathname === `/threads/${thread.id}` ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                      }`}
                    >
                      {renamingThreadId === thread.id ? (
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleSaveRename(thread.id);
                            } else if (e.key === 'Escape') {
                              handleCancelRename();
                            }
                          }}
                          onBlur={() => handleSaveRename(thread.id)}
                          autoFocus
                          className="w-full px-2 py-1 text-sm font-medium text-black dark:text-zinc-50 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                        />
                      ) : (
                        <>
                          <Link
                            href={`/threads/${thread.id}`}
                            className="block"
                            onClick={() => setShowThreadMenu(null)}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
                                  {thread.title}
                                </div>
                                <div className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5">
                                  {formatDate((thread as any).lastActivityAt || thread.updatedAt || thread.createdAt)}
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setShowThreadMenu(showThreadMenu === thread.id ? null : thread.id);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 px-1 py-1 text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-opacity"
                                  title="Thread options"
                                >
                                  ⋮
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleStartRename(thread, e);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 px-1 py-1 text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-opacity"
                                  title="Rename thread"
                                >
                                  ✎
                                </button>
                              </div>
                            </div>
                          </Link>
                          {/* Thread Menu */}
                          {showThreadMenu === thread.id && (
                            <div className="absolute right-2 top-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-lg z-50 min-w-[120px]">
                              {(thread as any).archived ? (
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleUnarchiveThread(thread.id);
                                  }}
                                  className="w-full px-3 py-2 text-left text-sm text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-t-lg"
                                >
                                  Unarchive
                                </button>
                              ) : (
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleArchiveThread(thread.id);
                                  }}
                                  className="w-full px-3 py-2 text-left text-sm text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-t-lg"
                                >
                                  Archive
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Pages List */}
        {activeSection === 'pages' && !globalSearch.trim() && (
          <div className="flex-1 overflow-y-auto">
            {filteredPages.length === 0 ? (
              <div className="p-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
                <div className="p-6 text-center">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">
                    {pageSearch ? 'No pages found' : 'No pages yet'}
                  </p>
                  {!pageSearch && (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Create a page from your threads
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-2">
                {filteredPages.map((page) => (
                  <Link
                    key={page.id}
                    href={`/artifacts/${page.id}`}
                    className={`block px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
                      pathname === `/artifacts/${page.id}` ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                    }`}
                  >
                    <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
                      {page.title}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5">
                      {formatDate(page.updatedAt)}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <MotionWrapper>
          {children}
        </MotionWrapper>
      </div>
    </div>
  );
}
