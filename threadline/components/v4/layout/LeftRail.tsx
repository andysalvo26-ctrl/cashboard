'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

interface Thread {
  id: string;
  title: string;
  summary?: string;
  archived?: boolean;
  lastActivityAt?: number;
  updatedAt: number;
}

interface Page {
  id: string;
  title: string;
  updatedAt: number;
}

export default function LeftRail() {
  const pathname = usePathname();
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<'threads' | 'pages'>('threads');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingPages, setLoadingPages] = useState(true);

  // Determine active section based on pathname
  useEffect(() => {
    if (pathname.startsWith('/v4/p')) {
      setActiveSection('pages');
    } else {
      setActiveSection('threads');
    }
  }, [pathname]);

  // Load threads
  useEffect(() => {
    const loadThreads = async () => {
      setLoadingThreads(true);
      try {
        const response = await fetch(`/api/v3/threads?includeArchived=${showArchived}`);
        const data = await response.json();
        if (data.ok && data.threads) {
          // Sort by recency (lastActivityAt or updatedAt)
          const sorted = (data.threads as Thread[]).sort((a: any, b: any) => {
            const aTime = a.lastActivityAt || a.updatedAt || 0;
            const bTime = b.lastActivityAt || b.updatedAt || 0;
            return bTime - aTime;
          });
          setThreads(sorted);
        }
      } catch (error) {
        console.error('[V4-LEFT-RAIL] Error loading threads:', error);
      } finally {
        setLoadingThreads(false);
      }
    };
    loadThreads();
  }, [showArchived]);

  // Load pages
  useEffect(() => {
    const loadPages = async () => {
      setLoadingPages(true);
      try {
        const response = await fetch('/api/v3/pages', { cache: 'no-store' });
        const data = await response.json();
        if (data.ok && data.pages) {
          // Sort by recency (updatedAt)
          const sorted = (data.pages as Page[]).sort((a, b) => {
            return (b as any).updatedAt - (a as any).updatedAt;
          });
          setPages(sorted);
        }
      } catch (error) {
        console.error('[V4-LEFT-RAIL] Error loading pages:', error);
      } finally {
        setLoadingPages(false);
      }
    };
    loadPages();
  }, []);

  // Refresh pages when navigating back to pages section
  useEffect(() => {
    if (pathname.startsWith('/v4/p')) {
      const loadPages = async () => {
        try {
          const response = await fetch('/api/v3/pages', { cache: 'no-store' });
          const data = await response.json();
          if (data.ok && data.pages) {
            const sorted = (data.pages as Page[]).sort((a, b) => {
              return (b as any).updatedAt - (a as any).updatedAt;
            });
            setPages(sorted);
          }
        } catch (error) {
          console.error('[V4-LEFT-RAIL] Error refreshing pages:', error);
        }
      };
      loadPages();
    }
  }, [pathname]);

  const handleNewChat = useCallback(async () => {
    try {
      const response = await fetch('/api/v3/threads', {
        method: 'POST',
      });
      const data = await response.json();
      if (data.ok && data.thread) {
        // Refresh threads list
        const refreshResponse = await fetch('/api/v3/threads?includeArchived=false');
        const refreshData = await refreshResponse.json();
        if (refreshData.ok && refreshData.threads) {
          const sorted = (refreshData.threads as Thread[]).sort((a: any, b: any) => {
            const aTime = a.lastActivityAt || a.updatedAt || 0;
            const bTime = b.lastActivityAt || b.updatedAt || 0;
            return bTime - aTime;
          });
          setThreads(sorted);
        }
        router.push(`/v4/t/${data.thread.id}`);
      } else {
        alert(`Error: ${data.error || 'Failed to create thread'}`);
      }
    } catch (error) {
      console.error('[V4-LEFT-RAIL] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  }, [router]);

  const filteredThreads = threads.filter(t => {
    if (!showArchived && t.archived) return false;
    if (showArchived && !t.archived) return false;
    return true;
  });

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

  return (
    <div className="w-[280px] border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800">
        <Link
          href="/v4"
          className="block text-lg font-semibold text-black dark:text-zinc-50 hover:opacity-80 transition-opacity"
        >
          Threadline
        </Link>
      </div>

      {/* Navigation */}
      <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 space-y-1">
        <Link
          href="/v4"
          className={`block px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            pathname === '/v4'
              ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          Home
        </Link>
        <Link
          href="/v4/settings"
          className={`block px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
            pathname === '/v4/settings'
              ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          Settings
        </Link>
      </div>

      {/* Section Tabs */}
      <div className="flex border-b border-zinc-200 dark:border-zinc-800">
        <button
          onClick={() => setActiveSection('threads')}
          className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
            activeSection === 'threads'
              ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50 border-b-2 border-black dark:border-white'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900'
          }`}
        >
          Threads
        </button>
        <button
          onClick={() => setActiveSection('pages')}
          className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
            activeSection === 'pages'
              ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50 border-b-2 border-black dark:border-white'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900'
          }`}
        >
          Pages
        </button>
      </div>

      {/* Threads List */}
      {activeSection === 'threads' && (
        <>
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
            {loadingThreads ? (
              <div className="p-4 text-sm text-zinc-500 dark:text-zinc-400 text-center">
                Loading...
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="p-4 text-sm text-zinc-500 dark:text-zinc-400 text-center">
                {showArchived ? 'No archived threads' : 'No threads yet'}
              </div>
            ) : (
              <div className="py-2">
                {filteredThreads.map((thread) => (
                  <Link
                    key={thread.id}
                    href={`/v4/t/${thread.id}`}
                    className={`block px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
                      pathname === `/v4/t/${thread.id}` ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                    }`}
                  >
                    <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
                      {thread.title}
                    </div>
                    {thread.summary && (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                        {thread.summary}
                      </div>
                    )}
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {formatDate(thread.lastActivityAt || thread.updatedAt)}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Pages List */}
      {activeSection === 'pages' && (
        <div className="flex-1 overflow-y-auto">
          {loadingPages ? (
            <div className="p-4 text-sm text-zinc-500 dark:text-zinc-400 text-center">
              Loading...
            </div>
          ) : pages.length === 0 ? (
            <div className="p-4 text-sm text-zinc-500 dark:text-zinc-400 text-center">
              No pages yet
            </div>
          ) : (
            <div className="py-2">
              {pages.map((page) => (
                <Link
                  key={page.id}
                  href={`/v4/p/${page.id}`}
                  className={`block px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
                    pathname === `/v4/p/${page.id}` ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                  }`}
                >
                  <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
                    {page.title}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {formatDate(page.updatedAt)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Buttons */}
      <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
        <button
          onClick={handleNewChat}
          className="block w-full px-4 py-2 text-sm font-medium bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-90 transition-opacity"
        >
          New Chat
        </button>
        <Link
          href="/v4/p/new"
          className="block w-full px-4 py-2 text-sm font-medium bg-zinc-200 dark:bg-zinc-800 text-black dark:text-zinc-50 rounded-lg hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-colors text-center"
        >
          Create Page
        </Link>
      </div>
    </div>
  );
}
