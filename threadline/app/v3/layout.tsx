'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';

interface Thread {
  id: string;
  title: string;
  updatedAt: number;
  summary?: string;
  archived?: boolean;
}

interface Page {
  id: string;
  title: string;
  updatedAt: number;
}

export default function V3Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [activeSection, setActiveSection] = useState<'threads' | 'pages'>('threads');
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    if (pathname.startsWith('/v3/p')) {
      setActiveSection('pages');
    } else {
      setActiveSection('threads');
    }
  }, [pathname]);

  const loadData = () => {
    Promise.all([
      fetch(`/api/v3/threads?includeArchived=${showArchived}`).then(res => res.json()),
      fetch('/api/v3/pages').then(res => res.json()),
    ]).then(([threadsData, pagesData]) => {
      if (threadsData?.ok) {
        const loadedThreads = (threadsData.threads || []).sort(
          (a: Thread, b: Thread) => {
            const aTime = (a as any).lastActivityAt || a.updatedAt;
            const bTime = (b as any).lastActivityAt || b.updatedAt;
            return bTime - aTime;
          }
        );
        setThreads(loadedThreads);
      }
      if (pagesData?.ok) {
        const loadedPages = (pagesData.pages || []).sort(
          (a: Page, b: Page) => b.updatedAt - a.updatedAt
        );
        setPages(loadedPages);
      }
    });
  };

  useEffect(() => {
    loadData();
  }, [showArchived]);

  const handleArchiveThread = async (threadId: string) => {
    try {
      const response = await fetch(`/api/v3/threads/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: true }),
      });
      const data = await response.json();
      if (data.ok) {
        loadData();
        router.refresh();
      }
    } catch (error) {
      console.error('[V3-LAYOUT] Error archiving thread:', error);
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

  const filteredThreads = threads.filter(t => {
    if (!showArchived && t.archived) return false;
    if (showArchived && !t.archived) return false;
    return true;
  });

  return (
    <div className="flex h-screen bg-zinc-50 dark:bg-black">
      {/* Sidebar */}
      <div className="w-64 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col">
        {/* Header */}
        <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
          <Link
            href="/v3"
            className="block px-4 py-2 text-sm font-semibold text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
          >
            Threadline
          </Link>
        </div>

        {/* Home & Settings */}
        <div className="px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 space-y-1">
          <Link
            href="/v3"
            className={`block px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              pathname === '/v3'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Home
          </Link>
          <Link
            href="/v3/settings"
            className={`block px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              pathname === '/v3/settings'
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
              {filteredThreads.length === 0 ? (
                <div className="p-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
                  {showArchived ? 'No archived threads' : 'No threads yet'}
                </div>
              ) : (
                <div className="py-2">
                  {filteredThreads.map((thread) => (
                    <div
                      key={thread.id}
                      className={`group px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
                        pathname === `/v3/t/${thread.id}` ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                      }`}
                    >
                      <Link
                        href={`/v3/t/${thread.id}`}
                        className="block"
                      >
                        <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
                          {thread.title}
                        </div>
                        {thread.summary && (
                          <div className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5 truncate">
                            {thread.summary}
                          </div>
                        )}
                        <div className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5">
                          {formatDate((thread as any).lastActivityAt || thread.updatedAt)}
                        </div>
                      </Link>
                      {!thread.archived && (
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            handleArchiveThread(thread.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 mt-1 text-xs text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-opacity"
                        >
                          Archive
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Pages List */}
        {activeSection === 'pages' && (
          <div className="flex-1 overflow-y-auto">
            {pages.length === 0 ? (
              <div className="p-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
                No pages yet
              </div>
            ) : (
              <div className="py-2">
                {pages.map((page) => (
                  <Link
                    key={page.id}
                    href={`/v3/p/${page.id}`}
                    className={`block px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
                      pathname === `/v3/p/${page.id}` ? 'bg-zinc-100 dark:bg-zinc-800' : ''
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

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
}
