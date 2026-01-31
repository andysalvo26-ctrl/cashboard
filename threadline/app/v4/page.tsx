'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Button from '@/components/v4/shared/Button';
import LoadingSkeleton from '@/components/v4/shared/LoadingSkeleton';
import EmptyState from '@/components/v4/shared/EmptyState';
import SuggestionCard from '@/components/v4/cards/SuggestionCard';
import PageCard from '@/components/v4/cards/PageCard';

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

export default function V4Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const [bundles, setBundles] = useState<ThreadBundle[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [loadingBundles, setLoadingBundles] = useState(true);
  const [loadingPages, setLoadingPages] = useState(true);
  const [errorBundles, setErrorBundles] = useState<string | null>(null);
  const [errorPages, setErrorPages] = useState<string | null>(null);
  const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const loadBundles = useCallback(async () => {
    setLoadingBundles(true);
    setErrorBundles(null);
    try {
      const response = await fetch('/api/v3/suggestions', { cache: 'no-store' });
      const data = await response.json();
      if (data.ok && data.bundles) {
        setBundles(data.bundles);
      } else {
        setErrorBundles(data.error || 'Failed to load suggestions');
      }
    } catch (error) {
      console.error('[V4-DASHBOARD] Error loading suggestions:', error);
      setErrorBundles('Failed to load suggestions');
    } finally {
      setLoadingBundles(false);
    }
  }, []);

  const loadPages = useCallback(async () => {
    setLoadingPages(true);
    setErrorPages(null);
    try {
      const response = await fetch('/api/v3/pages', { cache: 'no-store' });
      const data = await response.json();
      if (data.ok && data.pages) {
        const sorted = (data.pages as Page[]).sort((a, b) => b.updatedAt - a.updatedAt);
        setPages(sorted.slice(0, 4)); // Show only 4 most recent
      } else {
        setErrorPages(data.error || 'Failed to load pages');
      }
    } catch (error) {
      console.error('[V4-DASHBOARD] Error loading pages:', error);
      setErrorPages('Failed to load pages');
    } finally {
      setLoadingPages(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadBundles();
    loadPages();
  }, [loadBundles, loadPages]);

  // Refresh when navigating back to dashboard
  useEffect(() => {
    if (pathname === '/v4') {
      loadBundles();
      loadPages();
    }
  }, [pathname, loadBundles, loadPages]);

  // Poll every 5 seconds for fresh suggestions
  useEffect(() => {
    if (pathname === '/v4') {
      refreshIntervalRef.current = setInterval(() => {
        loadBundles();
        loadPages();
      }, 5000);

      return () => {
        if (refreshIntervalRef.current) {
          clearInterval(refreshIntervalRef.current);
        }
      };
    }
  }, [pathname, loadBundles, loadPages]);

  const handleNewChat = useCallback(async () => {
    try {
      const response = await fetch('/api/v3/threads', {
        method: 'POST',
      });
      const data = await response.json();
      if (data.ok && data.thread) {
        router.push(`/v4/t/${data.thread.id}`);
      } else {
        alert(`Error: ${data.error || 'Failed to create thread'}`);
      }
    } catch (error) {
      console.error('[V4-DASHBOARD] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  }, [router]);

  const handleUseBundle = useCallback((bundle: ThreadBundle) => {
    const params = new URLSearchParams();
    params.set('threads', bundle.preselectedThreadIds.join(','));
    if (bundle.defaultPrompt) {
      params.set('prompt', bundle.defaultPrompt);
    }
    router.push(`/v4/p/new?${params.toString()}`);
  }, [router]);

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-8">
          {/* Hero Actions */}
          <div className="mb-8 flex items-center gap-3">
            <Button onClick={handleNewChat} variant="primary">
              New Chat
            </Button>
            <Button onClick={() => router.push('/v4/p/new')} variant="secondary">
              Create Page
            </Button>
          </div>

          {/* Suggestions */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-black dark:text-zinc-50 mb-4">Suggestions</h2>
            {loadingBundles ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <LoadingSkeleton key={i} className="h-24" />
                ))}
              </div>
            ) : errorBundles ? (
              <div className="text-sm text-red-600 dark:text-red-400">{errorBundles}</div>
            ) : bundles.length === 0 ? (
              <EmptyState
                title="No suggestions available"
                description="Create more threads to see suggestions"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bundles.map((bundle) => (
                  <SuggestionCard
                    key={bundle.id}
                    bundle={bundle}
                    onClick={() => handleUseBundle(bundle)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Recent Pages */}
          <div>
            <h2 className="text-lg font-semibold text-black dark:text-zinc-50 mb-4">Recent Pages</h2>
            {loadingPages ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <LoadingSkeleton key={i} className="h-16" />
                ))}
              </div>
            ) : errorPages ? (
              <div className="text-sm text-red-600 dark:text-red-400">{errorPages}</div>
            ) : pages.length === 0 ? (
              <EmptyState
                title="No pages yet"
                description="Create a page by selecting threads and generating a preview"
                action={
                  <Button onClick={() => router.push('/v4/p/new')} variant="secondary">
                    Create Page
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pages.map((page) => (
                  <PageCard key={page.id} page={page} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
