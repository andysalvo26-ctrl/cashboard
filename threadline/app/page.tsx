'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PromptInput from './components/prompt-input';
import { useKeyboardShortcuts } from './hooks/use-keyboard-shortcuts';

interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

interface ThreadBundle {
  id: string;
  threads: Thread[];
  score: number;
  label: string;
  description: string;
  defaultPrompt: string;
  preselectedThreadIds: string[];
  topicChip?: string;
  sharedKeywords: string[];
}

interface Page {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

const SUGGESTED_PROMPTS = [
  'Synthesis summary',
  'Tensions & contradictions',
  'Action plan',
];

import { formatDate } from '@/lib/date';

export default function HomePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [bundles, setBundles] = useState<ThreadBundle[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [showPagesList, setShowPagesList] = useState(false);

  const handleNewChat = useCallback(async () => {
    console.log('[HOME] New Chat clicked');
    
    try {
      const response = await fetch('/api/threads', {
        method: 'POST',
      });

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        console.error('[HOME] Non-JSON response:', response.status);
        alert(`Error: Server returned invalid response (${response.status})`);
        return;
      }

      const data = await response.json();

      if (!data.ok) {
        console.error('[HOME] Thread creation failed:', data.error);
        alert(`Error: ${data.error || 'Failed to create thread'}`);
        return;
      }

      if (!data.thread) {
        console.error('[HOME] Thread creation returned success but no thread');
        alert('Error: No thread received');
        return;
      }

      console.log('[HOME] Thread created, navigating to:', data.thread.id);
      router.push(`/threads/${data.thread.id}`);
    } catch (error) {
      console.error('[HOME] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  }, [router]);

  const handleCreatePage = useCallback(() => {
    router.push('/artifacts/new');
  }, [router]);

  useKeyboardShortcuts({
    onNewChat: handleNewChat,
    onCreatePage: handleCreatePage,
    onFocusSearch: () => {
      const input = document.querySelector('textarea') as HTMLTextAreaElement;
      if (input) input.focus();
    },
  });

  useEffect(() => {
    // Load thread bundles and pages in parallel
    Promise.all([
      fetch('/api/thread-bundles').then(res => res.json()),
      fetch('/api/artifacts').then(res => res.json()),
    ])
      .then(([bundlesData, pagesData]) => {
        if (bundlesData?.ok) {
          setBundles(bundlesData.bundles || []);
        }
        if (pagesData?.ok) {
          setPages(pagesData.artifacts || []);
        }
        setLoading(false);
      })
      .catch((error) => {
        console.error('[HOME] Error loading data:', error);
        setLoading(false);
      });
  }, []);

  const handlePromptClick = async (prompt: string) => {
    // Auto-select recent threads for one-shot creation
    try {
      const threadsResponse = await fetch('/api/threads');
      const threadsData = await threadsResponse.json();
      
      if (threadsData.ok && threadsData.threads && threadsData.threads.length > 0) {
        // Select up to 3 most recent threads
        const recentThreadIds = threadsData.threads
          .slice(0, 3)
          .map((t: Thread) => t.id)
          .join(',');
        
        router.push(`/artifacts/new?prompt=${encodeURIComponent(prompt)}&threads=${recentThreadIds}&autoGenerate=true`);
      } else {
        // No threads available, just set prompt
        router.push(`/artifacts/new?prompt=${encodeURIComponent(prompt)}`);
      }
    } catch (error) {
      console.error('[HOME] Error loading threads for prompt:', error);
      // Fallback: just set prompt
      router.push(`/artifacts/new?prompt=${encodeURIComponent(prompt)}`);
    }
  };

  const handleUseBundle = (bundle: ThreadBundle) => {
    const params = new URLSearchParams();
    params.set('threads', bundle.preselectedThreadIds.join(','));
    if (bundle.defaultPrompt) {
      params.set('prompt', bundle.defaultPrompt);
    }
    router.push(`/artifacts/new?${params.toString()}`);
  };

  const handleSendPrompt = async (prompt: string, attachedPageIds: string[]) => {
    if (!prompt.trim() && attachedPageIds.length === 0) return;

    try {
      const response = await fetch('/api/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attachedPageIds: attachedPageIds.length > 0 ? attachedPageIds : undefined,
        }),
      });

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        alert(`Error: Server returned invalid response (${response.status})`);
        return;
      }

      const data = await response.json();

      if (!data.ok) {
        alert(`Error: ${data.error || 'Failed to create thread'}`);
        return;
      }

      if (!data.thread) {
        alert('Error: No thread received');
        return;
      }

      // Navigate to thread and send first message if prompt provided
      if (prompt.trim()) {
        router.push(`/threads/${data.thread.id}?initialMessage=${encodeURIComponent(prompt)}`);
      } else {
        router.push(`/threads/${data.thread.id}`);
      }
    } catch (error) {
      console.error('[HOME] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-6 py-8">
            {/* Skeleton for pages grid */}
            <div className="mb-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg animate-pulse"
                  >
                    <div className="h-4 bg-zinc-200 dark:bg-zinc-700 rounded w-3/4 mb-2"></div>
                    <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded w-1/2"></div>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Skeleton for buttons */}
            <div className="mb-8 flex items-center gap-3">
              <div className="h-11 bg-zinc-200 dark:bg-zinc-700 rounded-lg w-32 animate-pulse"></div>
              <div className="h-11 bg-zinc-200 dark:bg-zinc-700 rounded-lg w-32 animate-pulse"></div>
            </div>
            
            {/* Skeleton for prompt chips */}
            <div className="mb-8">
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-9 bg-zinc-200 dark:bg-zinc-700 rounded-lg w-32 animate-pulse"
                  ></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      {/* Dashboard Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-8">
          {/* Empty state guidance */}
          {pages.length === 0 && (
            <div className="mb-8 text-center py-12">
              <p className="text-zinc-600 dark:text-zinc-400 mb-4">
                Start by creating a Page from your threads
              </p>
            </div>
          )}
          
          {/* Recent Pages - Show first to teach reuse pattern */}
          {pages.length > 0 && (
            <div className="mb-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pages.slice(0, 4).map((page) => (
                  <Link
                    key={page.id}
                    data-testid={`page-card-${page.id}`}
                    href={`/artifacts/${page.id}`}
                    className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-black dark:hover:border-white transition-all group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-black dark:text-zinc-50 truncate mb-1">
                          {page.title}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-500">
                          {formatDate(page.updatedAt)}
                        </div>
                      </div>
                      <span className="text-xs text-zinc-400 group-hover:text-black dark:group-hover:text-zinc-50 transition-colors">
                        →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Primary Actions - Side by side */}
          <div className="mb-8 flex items-center gap-3">
            <button
              data-testid="new-chat-button"
              onClick={handleNewChat}
              className="px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity font-medium"
            >
              New Chat
            </button>
            <button
              data-testid="create-page-button"
              onClick={handleCreatePage}
              className="px-6 py-3 border border-zinc-300 dark:border-zinc-700 rounded-lg text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors font-medium"
            >
              Create Page
            </button>
          </div>

          {/* Suggested Prompts */}
          <div className="mb-8">
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => {
                    const input = document.querySelector('textarea') as HTMLTextAreaElement;
                    if (input) {
                      input.value = prompt;
                      input.focus();
                    }
                  }}
                  className="px-4 py-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-sm text-black dark:text-zinc-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Suggested Thread Bundles */}
          {bundles.length > 0 && (
            <div className="mb-8 space-y-3">
              {bundles.map((bundle) => (
                <div
                  key={bundle.id}
                  className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-black dark:hover:border-white transition-all"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="text-sm font-semibold text-black dark:text-zinc-50">
                          {bundle.label}
                        </div>
                        {bundle.topicChip && (
                          <span className="px-2 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded">
                            {bundle.topicChip}
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-zinc-600 dark:text-zinc-400 mb-2">
                        {bundle.description}
                      </div>
                      <div className="space-y-1">
                        {bundle.threads.map((thread) => (
                          <div
                            key={thread.id}
                            className="text-xs text-zinc-500 dark:text-zinc-500"
                          >
                            {thread.title}
                          </div>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => handleUseBundle(bundle)}
                      className="px-4 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity text-sm font-medium whitespace-nowrap"
                    >
                      Create Page
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fixed Input Bar at Bottom */}
      <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
        <div className="max-w-4xl mx-auto">
          <PromptInput
            onSend={handleSendPrompt}
            placeholder="Start a conversation..."
            pages={pages}
          />
        </div>
      </div>
    </div>
  );
}
