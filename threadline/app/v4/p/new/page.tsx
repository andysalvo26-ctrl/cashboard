'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Button from '@/components/v4/shared/Button';
import Input from '@/components/v4/shared/Input';
import LoadingSkeleton from '@/components/v4/shared/LoadingSkeleton';
import EmptyState from '@/components/v4/shared/EmptyState';
import PagePreview from '@/components/v4/page/PagePreview';
import ErrorMessage from '@/components/v4/shared/ErrorMessage';

interface Thread {
  id: string;
  title: string;
  summary?: string;
  updatedAt: number;
  lastActivityAt?: number;
}

interface PageDraft {
  title: string;
  one_liner: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  highlights: string[];
  sources: Array<{
    threadId: string;
    messageIds: string[];
  }>;
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function V4NewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThreadIds, setSelectedThreadIds] = useState<Set<string>>(new Set());
  const [prompt, setPrompt] = useState('');
  const [pageDraft, setPageDraft] = useState<PageDraft | null>(null);
  const [previousPageDraft, setPreviousPageDraft] = useState<PageDraft | null>(null);
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadThreads = async () => {
      setLoadingThreads(true);
      try {
        const response = await fetch('/api/v3/threads?includeArchived=false', { cache: 'no-store' });
        const data = await response.json();
        if (data.ok && data.threads) {
          const sorted = (data.threads as Thread[]).sort((a, b) => {
            const aTime = a.lastActivityAt || a.updatedAt || 0;
            const bTime = b.lastActivityAt || b.updatedAt || 0;
            return bTime - aTime;
          });
          setThreads(sorted);
          
          // Pre-select threads from URL params
          const threadParam = searchParams.get('threads');
          if (threadParam) {
            const ids = threadParam.split(',').filter(Boolean);
            setSelectedThreadIds(new Set(ids));
          }
          
          // Pre-fill prompt from URL params
          const promptParam = searchParams.get('prompt');
          if (promptParam) {
            setPrompt(promptParam);
          }
        }
      } catch (error) {
        console.error('[V4-NEW-PAGE] Error loading threads:', error);
      } finally {
        setLoadingThreads(false);
      }
    };
    loadThreads();
  }, [searchParams]);

  const handleToggleThread = (threadId: string) => {
    const newSet = new Set(selectedThreadIds);
    if (newSet.has(threadId)) {
      newSet.delete(threadId);
    } else {
      newSet.add(threadId);
    }
    setSelectedThreadIds(newSet);
  };

  const handleGeneratePreview = async () => {
    if (selectedThreadIds.size === 0) {
      setError('Please select at least one thread');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/v3/pages/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadIds: Array.from(selectedThreadIds),
          intent: prompt || undefined,
        }),
      });

      const data = await response.json();
      if (data.ok && data.draft) {
        if (pageDraft) {
          setPreviousPageDraft(pageDraft);
        }
        setPageDraft(data.draft);
        setRevisionPrompt('');
      } else {
        throw new Error(data.error || 'Failed to generate preview');
      }
    } catch (error: any) {
      console.error('[V4-NEW-PAGE] Error generating preview:', error);
      setError(error.message || 'Failed to generate preview');
    } finally {
      setLoading(false);
    }
  };

  const handleRevisePreview = async () => {
    if (!pageDraft || !revisionPrompt.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/v3/pages/temp/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revisionPrompt: revisionPrompt.trim(),
          draft: pageDraft,
        }),
      });

      const data = await response.json();
      if (data.ok && data.draft) {
        setPreviousPageDraft(pageDraft);
        setPageDraft(data.draft);
        setRevisionPrompt('');
      } else {
        throw new Error(data.error || 'Failed to revise preview');
      }
    } catch (error: any) {
      console.error('[V4-NEW-PAGE] Error revising preview:', error);
      setError(error.message || 'Failed to revise preview');
    } finally {
      setLoading(false);
    }
  };

  const handleRevertPreview = () => {
    if (previousPageDraft) {
      setPageDraft(previousPageDraft);
      setPreviousPageDraft(null);
      setRevisionPrompt('');
    }
  };

  const handleSave = async () => {
    if (!pageDraft) return;

    setSaving(true);
    setError(null);
    try {
      const response = await fetch('/api/v3/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: pageDraft.title,
          pageDraft,
          sourceThreadIds: Array.from(selectedThreadIds),
        }),
      });

      const data = await response.json();
      if (data.ok && data.page) {
        // Use the artifact ID directly from the response (may include "artifact_" prefix)
        const artifactId = data.page.id;
        console.log('[V4-NEW-PAGE] Saved page, navigating to:', `/v4/p/${artifactId}`);
        router.push(`/v4/p/${artifactId}`);
      } else {
        throw new Error(data.error || 'Failed to save page');
      }
    } catch (error: any) {
      console.error('[V4-NEW-PAGE] Error saving page:', error);
      setError(error.message || 'Failed to save page');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <h1 className="text-2xl font-semibold text-black dark:text-zinc-50 mb-6">Create Page</h1>
          
          {error && (
            <div className="mb-4">
              <ErrorMessage onRetry={() => setError(null)}>{error}</ErrorMessage>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Pane: Thread Selector */}
            <div className="space-y-4">
              <h2 className="text-lg font-medium text-black dark:text-zinc-50">Select Threads</h2>
              {loadingThreads ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <LoadingSkeleton key={i} className="h-16" />
                  ))}
                </div>
              ) : threads.length === 0 ? (
                <EmptyState
                  title="No threads available"
                  description="Create a chat first to generate a page"
                />
              ) : (
                <div className="space-y-2 max-h-[600px] overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-lg p-3">
                  {threads.map((thread) => (
                    <label
                      key={thread.id}
                      className="flex items-start gap-3 p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedThreadIds.has(thread.id)}
                        onChange={() => handleToggleThread(thread.id)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-black dark:text-zinc-50 truncate">
                          {thread.title}
                        </div>
                        {thread.summary && (
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                            {thread.summary}
                          </div>
                        )}
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                          {formatDate(thread.lastActivityAt || thread.updatedAt)}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Right Pane: Prompt + Preview */}
            <div className="space-y-4">
              <h2 className="text-lg font-medium text-black dark:text-zinc-50">Prompt</h2>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe what you want to synthesize from these threads..."
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none"
                rows={3}
              />

              {!pageDraft ? (
                <Button
                  onClick={handleGeneratePreview}
                  disabled={selectedThreadIds.size === 0 || loading}
                  variant="primary"
                >
                  {loading ? 'Generating...' : 'Generate Preview'}
                </Button>
              ) : (
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <Input
                      value={revisionPrompt}
                      onChange={(e) => setRevisionPrompt(e.target.value)}
                      placeholder="How would you like to revise the preview?"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && revisionPrompt.trim()) {
                          handleRevisePreview();
                        }
                      }}
                    />
                    <Button
                      onClick={handleRevisePreview}
                      disabled={!revisionPrompt.trim() || loading}
                      variant="primary"
                    >
                      {loading ? 'Revising...' : 'Revise'}
                    </Button>
                    {previousPageDraft && (
                      <Button onClick={handleRevertPreview} variant="secondary">
                        Revert
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {pageDraft && (
                <>
                  <div>
                    <h2 className="text-lg font-medium text-black dark:text-zinc-50 mb-3">Preview</h2>
                    <PagePreview draft={pageDraft} />
                  </div>
                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    variant="primary"
                  >
                    {saving ? 'Saving...' : 'Save Page'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
