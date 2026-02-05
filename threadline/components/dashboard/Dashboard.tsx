'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface ThreadBundle {
  id: string;
  label: string;
  description: string;
  defaultPrompt: string;
  preselectedThreadIds: string[];
  topicChip?: string;
  kind?: string;
  why?: string;
}

interface Thread {
  id: string;
  title: string;
  summary?: string;
  lastActivityAt?: number;
  updatedAt: number;
}

interface Page {
  id: string;
  title: string;
  updatedAt: number;
}

/**
 * Dashboard - MVP Spec Compliant
 * 
 * Per the MVP Build Specification:
 * - At the top: buttons for starting a new chat or creating a new Page
 * - Below that: suggestion cards (3-5) proposing Pages to create
 *   - ONLY shown if there are qualifying threads (2+ threads with content)
 * - Below the suggestions: recent chat threads and recently saved Pages
 * - Overall design is clean, like ChatGPT's home with smart suggestions
 * 
 * Empty State:
 * - When there are no threads: show a welcoming message to start first chat
 * - When there are threads but no suggestions: show threads/pages only
 */
export default function Dashboard() {
  const router = useRouter();
  const [bundles, setBundles] = useState<ThreadBundle[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [loadingBundles, setLoadingBundles] = useState(true);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingPages, setLoadingPages] = useState(true);

  // Check if we have enough data for suggestions
  const hasEnoughDataForSuggestions = threads.length >= 2;
  const hasAnyData = threads.length > 0 || pages.length > 0;

  // Load suggestions
  const loadBundles = useCallback(async () => {
    setLoadingBundles(true);
    try {
      const response = await fetch('/api/v3/suggestions?maxBundles=5', { cache: 'no-store' });
      const data = await response.json();
      if (data.ok && data.bundles) {
        // Filter out fallback bundles that don't represent real insights
        const realBundles = data.bundles.filter((b: ThreadBundle) => 
          b.preselectedThreadIds && b.preselectedThreadIds.length >= 1
        );
        setBundles(realBundles.slice(0, 5));
      }
    } catch (error) {
      console.error('[DASHBOARD] Error loading suggestions:', error);
    } finally {
      setLoadingBundles(false);
    }
  }, []);

  // Load threads
  const loadThreads = useCallback(async () => {
    setLoadingThreads(true);
    try {
      const response = await fetch('/api/db/threads?includeArchived=false');
      const data = await response.json();
      if (data.ok && data.threads) {
        const sorted = (data.threads as Thread[]).sort((a, b) => {
          const aTime = a.lastActivityAt || a.updatedAt || 0;
          const bTime = b.lastActivityAt || b.updatedAt || 0;
          return bTime - aTime;
        });
        setThreads(sorted);
      }
    } catch (error) {
      console.error('[DASHBOARD] Error loading threads:', error);
    } finally {
      setLoadingThreads(false);
    }
  }, []);

  // Load pages
  const loadPages = useCallback(async () => {
    setLoadingPages(true);
    try {
      const response = await fetch('/api/v3/pages', { cache: 'no-store' });
      const data = await response.json();
      if (data.ok && data.pages) {
        const sorted = (data.pages as Page[]).sort((a, b) => b.updatedAt - a.updatedAt);
        setPages(sorted);
      }
    } catch (error) {
      console.error('[DASHBOARD] Error loading pages:', error);
    } finally {
      setLoadingPages(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadThreads();
    loadPages();
  }, [loadThreads, loadPages]);

  // Load suggestions only after we know we have enough threads
  useEffect(() => {
    if (!loadingThreads && threads.length >= 2) {
      loadBundles();
    } else if (!loadingThreads) {
      setLoadingBundles(false);
      setBundles([]);
    }
  }, [loadingThreads, threads.length, loadBundles]);

  // Handle new chat creation
  const handleNewChat = async () => {
    try {
      const response = await fetch('/api/db/threads', { method: 'POST' });
      const data = await response.json();
      if (data.ok && data.thread) {
        router.push(`/c/${data.thread.id}`);
      }
    } catch (error) {
      console.error('[DASHBOARD] Error creating thread:', error);
    }
  };

  // Handle suggestion click
  const handleUseSuggestion = (bundle: ThreadBundle) => {
    const params = new URLSearchParams();
    params.set('threads', bundle.preselectedThreadIds.join(','));
    if (bundle.defaultPrompt) {
      params.set('prompt', bundle.defaultPrompt);
    }
    router.push(`/p/new?${params.toString()}`);
  };

  // Format relative time
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const isLoading = loadingThreads || loadingPages;

  return (
    <div 
      className="flex-1 flex flex-col overflow-hidden"
      style={{ background: 'var(--bg)' }}
    >
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-6 py-12">
          
          {/* Empty State - No data at all */}
          {!isLoading && !hasAnyData && (
            <div className="text-center py-20">
              <div 
                className="w-16 h-16 mx-auto mb-6 rounded-full flex items-center justify-center"
                style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}
              >
                <svg 
                  className="w-8 h-8" 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                  style={{ color: 'var(--muted)' }}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h1 
                className="text-2xl font-semibold mb-3"
                style={{ color: 'var(--text)' }}
              >
                Welcome to Threadline
              </h1>
              <p 
                className="text-base mb-8 max-w-md mx-auto"
                style={{ color: 'var(--muted)' }}
              >
                Start a conversation with AI. As you chat, Threadline helps you 
                synthesize your thinking into reusable Pages.
              </p>
              <button
                onClick={handleNewChat}
                className="px-6 py-3 rounded-lg font-medium text-base transition-all duration-150 hover:opacity-90"
                style={{ 
                  background: 'var(--accent)', 
                  color: 'var(--accent-fg)',
                  boxShadow: 'var(--shadow-md)'
                }}
              >
                Start your first chat
              </button>
            </div>
          )}

          {/* Has Data - Show full dashboard */}
          {!isLoading && hasAnyData && (
            <>
              {/* Action Buttons */}
              <div className="flex items-center gap-3 mb-10">
                <button
                  onClick={handleNewChat}
                  className="px-5 py-2.5 rounded-lg font-medium transition-all duration-150 hover:opacity-90"
                  style={{ 
                    background: 'var(--accent)', 
                    color: 'var(--accent-fg)',
                    boxShadow: 'var(--shadow-sm)'
                  }}
                >
                  New Chat
                </button>
                {threads.length >= 1 && (
                  <Link
                    href="/p/new"
                    className="px-5 py-2.5 rounded-lg font-medium transition-all duration-150 hover:opacity-80"
                    style={{ 
                      border: '1px solid var(--border)',
                      color: 'var(--text)'
                    }}
                  >
                    Create Page
                  </Link>
                )}
              </div>

              {/* Suggestions Section - Only show if 2+ threads */}
              {hasEnoughDataForSuggestions && bundles.length > 0 && (
                <section className="mb-12">
                  <h2 
                    className="text-xs font-medium uppercase tracking-wider mb-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    Suggested Pages
                  </h2>
                  <div className="grid grid-cols-1 gap-3">
                    {bundles.map((bundle) => (
                      <button
                        key={bundle.id}
                        onClick={() => handleUseSuggestion(bundle)}
                        className="text-left p-4 rounded-lg transition-all duration-150 hover:shadow-md group"
                        style={{ 
                          background: 'var(--panel)', 
                          border: '1px solid var(--border)'
                        }}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div 
                              className="text-sm font-medium mb-1 group-hover:underline"
                              style={{ color: 'var(--text)' }}
                            >
                              {bundle.label}
                            </div>
                            <div 
                              className="text-sm"
                              style={{ color: 'var(--muted)' }}
                            >
                              {bundle.why || bundle.description}
                            </div>
                          </div>
                          <svg 
                            className="w-5 h-5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                            style={{ color: 'var(--muted)' }}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Recent Chats */}
              {threads.length > 0 && (
                <section className="mb-12">
                  <h2 
                    className="text-xs font-medium uppercase tracking-wider mb-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    Recent Chats
                  </h2>
                  <div className="space-y-1">
                    {threads.slice(0, 10).map((thread) => (
                      <Link
                        key={thread.id}
                        href={`/c/${thread.id}`}
                        className="flex items-center justify-between p-3 -mx-3 rounded-lg transition-all duration-150 hover:bg-opacity-50 group"
                        style={{ background: 'transparent' }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--panel)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <div className="flex-1 min-w-0 mr-4">
                          <div 
                            className="text-sm font-medium truncate"
                            style={{ color: 'var(--text)' }}
                          >
                            {thread.title}
                          </div>
                          {thread.summary && (
                            <div 
                              className="text-xs truncate mt-0.5"
                              style={{ color: 'var(--muted)' }}
                            >
                              {thread.summary}
                            </div>
                          )}
                        </div>
                        <div 
                          className="text-xs flex-shrink-0"
                          style={{ color: 'var(--muted)' }}
                        >
                          {formatTime(thread.lastActivityAt || thread.updatedAt)}
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* Recent Pages */}
              {pages.length > 0 && (
                <section>
                  <h2 
                    className="text-xs font-medium uppercase tracking-wider mb-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    Recent Pages
                  </h2>
                  <div className="space-y-1">
                    {pages.slice(0, 6).map((page) => (
                      <Link
                        key={page.id}
                        href={`/p/${page.id}`}
                        className="flex items-center justify-between p-3 -mx-3 rounded-lg transition-all duration-150 group"
                        style={{ background: 'transparent' }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--panel)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <svg 
                            className="w-4 h-4 flex-shrink-0"
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                            style={{ color: 'var(--muted)' }}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span 
                            className="text-sm font-medium truncate"
                            style={{ color: 'var(--text)' }}
                          >
                            {page.title}
                          </span>
                        </div>
                        <div 
                          className="text-xs flex-shrink-0 ml-4"
                          style={{ color: 'var(--muted)' }}
                        >
                          {formatTime(page.updatedAt)}
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* Loading State */}
          {isLoading && (
            <div className="py-20">
              <div className="flex items-center justify-center">
                <div 
                  className="w-8 h-8 border-2 rounded-full animate-spin"
                  style={{ 
                    borderColor: 'var(--border)',
                    borderTopColor: 'var(--accent)',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
