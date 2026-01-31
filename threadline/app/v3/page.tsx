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
}

interface Page {
  id: string;
  title: string;
  updatedAt: number;
}

export default function V3Dashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [bundles, setBundles] = useState<ThreadBundle[]>([]);
  const [pages, setPages] = useState<Page[]>([]);

  const handleNewChat = useCallback(async () => {
    try {
      const response = await fetch('/api/v3/threads', {
        method: 'POST',
      });
      const data = await response.json();
      if (data.ok && data.thread) {
        router.push(`/v3/t/${data.thread.id}`);
      } else {
        alert(`Error: ${data.error || 'Failed to create thread'}`);
      }
    } catch (error) {
      console.error('[V3-DASHBOARD] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  }, [router]);

  const handleCreatePage = useCallback(() => {
    router.push('/v3/p/new');
  }, [router]);

  const handleUseBundle = (bundle: ThreadBundle) => {
    const params = new URLSearchParams();
    params.set('threads', bundle.preselectedThreadIds.join(','));
    if (bundle.defaultPrompt) {
      params.set('prompt', bundle.defaultPrompt);
    }
    router.push(`/v3/p/new?${params.toString()}`);
  };

  useEffect(() => {
    Promise.all([
      fetch('/api/v3/suggestions').then(res => res.json()),
      fetch('/api/v3/pages').then(res => res.json()),
    ]).then(([bundlesData, pagesData]) => {
      if (bundlesData?.ok) {
        setBundles(bundlesData.bundles || []);
      }
      if (pagesData?.ok) {
        setPages(pagesData.pages || []);
      }
      setLoading(false);
    }).catch((error) => {
      console.error('[V3-DASHBOARD] Error loading data:', error);
      setLoading(false);
    });
  }, []);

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

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="text-black dark:text-zinc-50">Loading...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-8">
          {/* Primary Actions */}
          <div className="mb-8 flex items-center gap-3">
            <button
              onClick={handleNewChat}
              className="px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity font-medium"
            >
              New Chat
            </button>
            <button
              onClick={handleCreatePage}
              className="px-6 py-3 bg-zinc-200 dark:bg-zinc-800 text-black dark:text-zinc-50 rounded-lg hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-colors font-medium"
            >
              Create Page
            </button>
          </div>

          {/* Suggestions */}
          {bundles.length > 0 && (
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-black dark:text-zinc-50 mb-4">Suggestions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bundles.map((bundle) => (
                  <button
                    key={bundle.id}
                    onClick={() => handleUseBundle(bundle)}
                    className="text-left p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-black dark:hover:border-white transition-all"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-black dark:text-zinc-50 truncate">
                          {bundle.label}
                        </div>
                        {bundle.topicChip && (
                          <span className="inline-block mt-1 px-2 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded">
                            {bundle.topicChip}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-2 mb-2">
                      {bundle.description}
                    </div>
                    {bundle.defaultPrompt && (
                      <div className="text-xs text-zinc-500 dark:text-zinc-500 italic mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                        Prompt: {bundle.defaultPrompt}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Recent Pages */}
          {pages.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-black dark:text-zinc-50 mb-4">Recent Pages</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pages.slice(0, 4).map((page) => (
                  <Link
                    key={page.id}
                    href={`/v3/p/${page.id}`}
                    className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-black dark:hover:border-white transition-all"
                  >
                    <div className="text-sm font-semibold text-black dark:text-zinc-50 truncate mb-1">
                      {page.title}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-500">
                      {formatDate(page.updatedAt)}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
