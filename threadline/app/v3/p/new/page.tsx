'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

interface Thread {
  id: string;
  title: string;
  summary?: string;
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

export default function V3NewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThreadIds, setSelectedThreadIds] = useState<Set<string>>(new Set());
  const [prompt, setPrompt] = useState('');
  const [pageDraft, setPageDraft] = useState<PageDraft | null>(null);
  const [previousPageDraft, setPreviousPageDraft] = useState<PageDraft | null>(null);
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/v3/threads')
      .then(res => res.json())
      .then(data => {
        if (data.ok) {
          setThreads(data.threads || []);
          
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
      });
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
      alert('Please select at least one thread');
      return;
    }

    setLoading(true);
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
        // Store previous draft for revert
        if (pageDraft) {
          setPreviousPageDraft(pageDraft);
        }
        setPageDraft(data.draft);
        setRevisionPrompt('');
      } else {
        throw new Error(data.error || 'Failed to generate preview');
      }
    } catch (error: any) {
      console.error('[V3-NEW-PAGE] Error generating preview:', error);
      alert(`Error: ${error.message || 'Failed to generate preview'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRevisePreview = async () => {
    if (!pageDraft || !revisionPrompt.trim()) return;

    setLoading(true);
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
        // Store previous draft for revert
        setPreviousPageDraft(pageDraft);
        setPageDraft(data.draft);
        setRevisionPrompt('');
      } else {
        throw new Error(data.error || 'Failed to revise preview');
      }
    } catch (error: any) {
      console.error('[V3-NEW-PAGE] Error revising preview:', error);
      alert(`Error: ${error.message || 'Failed to revise preview'}`);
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
        router.push(`/v3/p/${data.page.id}`);
      } else {
        throw new Error(data.error || 'Failed to save page');
      }
    } catch (error: any) {
      console.error('[V3-NEW-PAGE] Error saving page:', error);
      alert(`Error: ${error.message || 'Failed to save page'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <h1 className="text-2xl font-semibold text-black dark:text-zinc-50 mb-6">Create Page</h1>

          {/* Step 1: Select Threads */}
          <div className="mb-6">
            <h2 className="text-lg font-medium text-black dark:text-zinc-50 mb-3">Select Threads</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-lg p-3">
              {threads.length === 0 ? (
                <div className="text-sm text-zinc-500 dark:text-zinc-400">No threads available</div>
              ) : (
                threads.map((thread) => (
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
                    <div className="flex-1">
                      <div className="text-sm font-medium text-black dark:text-zinc-50">
                        {thread.title}
                      </div>
                      {thread.summary && (
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                          {thread.summary}
                        </div>
                      )}
                    </div>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Step 2: Enter Prompt */}
          <div className="mb-6">
            <h2 className="text-lg font-medium text-black dark:text-zinc-50 mb-3">Prompt (Optional)</h2>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe what you want to synthesize from these threads..."
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white resize-none"
              rows={3}
            />
          </div>

          {/* Step 3: Generate/Revise Preview */}
          <div className="mb-6 flex items-center gap-3">
            {!pageDraft ? (
              <button
                onClick={handleGeneratePreview}
                disabled={selectedThreadIds.size === 0 || loading}
                className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity font-medium"
              >
                {loading ? 'Generating...' : 'Generate Preview'}
              </button>
            ) : (
              <>
                <div className="flex-1">
                  <input
                    type="text"
                    value={revisionPrompt}
                    onChange={(e) => setRevisionPrompt(e.target.value)}
                    placeholder="How would you like to revise the preview?"
                    className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && revisionPrompt.trim()) {
                        handleRevisePreview();
                      }
                    }}
                  />
                </div>
                <button
                  onClick={handleRevisePreview}
                  disabled={!revisionPrompt.trim() || loading}
                  className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity font-medium"
                >
                  {loading ? 'Revising...' : 'Revise Preview'}
                </button>
                {previousPageDraft && (
                  <button
                    onClick={handleRevertPreview}
                    className="px-4 py-2 bg-zinc-200 dark:bg-zinc-800 text-black dark:text-zinc-50 rounded-lg hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-colors font-medium"
                  >
                    Revert
                  </button>
                )}
              </>
            )}
          </div>

          {/* Step 4: Preview */}
          {pageDraft && (
            <div className="mb-6">
              <h2 className="text-lg font-medium text-black dark:text-zinc-50 mb-3">Preview</h2>
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6">
                <h3 className="text-xl font-semibold text-black dark:text-zinc-50 mb-2">
                  {pageDraft.title}
                </h3>
                <p className="text-zinc-600 dark:text-zinc-400 mb-4">{pageDraft.one_liner}</p>
                {pageDraft.sections && pageDraft.sections.length > 0 && (
                  <div className="space-y-4">
                    {pageDraft.sections.map((section, idx) => (
                      <div key={idx}>
                        <h4 className="font-medium text-black dark:text-zinc-50 mb-2">
                          {section.heading}
                        </h4>
                        {section.paragraphs && section.paragraphs.length > 0 && (
                          <div className="space-y-2">
                            {section.paragraphs.map((para, pIdx) => (
                              <p key={pIdx} className="text-sm text-black dark:text-zinc-50">
                                {para}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 5: Save */}
          {pageDraft && (
            <div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity font-medium"
              >
                {saving ? 'Saving...' : 'Save Page'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
