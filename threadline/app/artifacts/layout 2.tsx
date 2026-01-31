'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { MotionWrapper } from '../components/ui/motion-wrapper';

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

export default function ArtifactsLayout({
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
  const [searchResults, setSearchResults] = useState<{
    threads: Array<{ id: string; title: string; match: string }>;
    messages: Array<{ id: string; threadId: string; threadTitle: string; content: string; match: string }>;
    pages: Array<{ id: string; title: string; match: string }>;
  } | null>(null);
  
  // Determine active section based on current route
  const activeSection: 'threads' | 'pages' = pathname.startsWith('/artifacts') ? 'pages' : 'threads';

  useEffect(() => {
    // Load threads and pages
    Promise.all([
      fetch('/api/threads').then(res => res.json()),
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
  }, []);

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

  const handleNewChat = async () => {
    try {
      const response = await fetch('/api/threads', {
        method: 'POST',
      });
      const data = await response.json();
      if (data.ok && data.thread) {
        router.push(`/threads/${data.thread.id}`);
      } else {
        alert(`Error: ${data.error || 'Failed to create thread'}`);
      }
    } catch (error) {
      console.error('[SIDEBAR] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  };

  const filteredThreads = threads.filter(t =>
    t.title.toLowerCase().includes(threadSearch.toLowerCase())
  );
  const filteredPages = pages.filter(p =>
    p.title.toLowerCase().includes(pageSearch.toLowerCase())
  );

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
            href="/app"
            className={`block px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              pathname === '/app'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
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
            className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
              activeSection === 'threads'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-black dark:text-zinc-50 border-b-2 border-black dark:border-white'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900'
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
          <div className="flex-1 overflow-y-auto">
            {filteredThreads.length === 0 ? (
              <div className="p-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
                {threadSearch ? 'No threads found' : 'No threads yet'}
              </div>
            ) : (
              <div className="py-2">
                {filteredThreads.map((thread) => (
                  <Link
                    key={thread.id}
                    href={`/threads/${thread.id}`}
                    className={`block px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
                      pathname === `/threads/${thread.id}` ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                    }`}
                  >
                    <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
                      {thread.title}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5">
                      {formatDate((thread as any).lastActivityAt || thread.updatedAt || thread.createdAt)}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pages List */}
        {activeSection === 'pages' && !globalSearch.trim() && (
          <div className="flex-1 overflow-y-auto">
            {filteredPages.length === 0 ? (
              <div className="p-4 text-sm text-zinc-500 dark:text-zinc-500 text-center">
                {pageSearch ? 'No pages found' : 'No pages yet'}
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
