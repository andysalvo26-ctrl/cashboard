'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

interface Thread {
  id: string;
  title: string;
  summary?: string;
  updatedAt: number;
  lastActivityAt?: number;
}

interface PageSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface PageDraft {
  title: string;
  one_liner: string;
  sections: PageSection[];
  highlights: string[];
  sources?: Array<{ threadId: string; messageIds?: string[] }>;
}

/**
 * Page Creation Workspace - MVP Spec Compliant
 * 
 * Per the MVP Build Specification:
 * - Split screen: left = thread list with summaries, right = prompt + preview
 * - User multi-selects threads to include
 * - User enters an intent prompt describing what they want
 * - "Generate Preview" invokes LLM and shows draft
 * - "Revise" allows natural language edits
 * - "Save Page" commits the final version
 */
function PageCreationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [prompt, setPrompt] = useState('');
  const [draft, setDraft] = useState<PageDraft | null>(null);
  const [previousDraft, setPreviousDraft] = useState<PageDraft | null>(null);
  const [revisionPrompt, setRevisionPrompt] = useState('');
  
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load threads
  useEffect(() => {
    const load = async () => {
      setLoadingThreads(true);
      try {
        const res = await fetch('/api/db/threads?includeArchived=false');
        const data = await res.json();
        if (data.ok && data.threads) {
          const sorted = (data.threads as Thread[]).sort((a, b) => {
            const aTime = a.lastActivityAt || a.updatedAt || 0;
            const bTime = b.lastActivityAt || b.updatedAt || 0;
            return bTime - aTime;
          });
          setThreads(sorted);
          
          // Pre-select from URL
          const threadParam = searchParams.get('threads');
          if (threadParam) {
            setSelectedIds(new Set(threadParam.split(',').filter(Boolean)));
          }
          
          const promptParam = searchParams.get('prompt');
          if (promptParam) {
            setPrompt(promptParam);
          }
        }
      } catch (e) {
        console.error('[PAGE-NEW] Error loading threads:', e);
      } finally {
        setLoadingThreads(false);
      }
    };
    load();
  }, [searchParams]);

  const toggleThread = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleGenerate = async () => {
    if (selectedIds.size === 0) {
      setError('Select at least one thread');
      return;
    }

    setGenerating(true);
    setError(null);
    
    try {
      const res = await fetch('/api/v3/pages/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadIds: Array.from(selectedIds),
          intent: prompt || undefined,
        }),
      });

      const data = await res.json();
      if (data.ok && data.draft) {
        if (draft) setPreviousDraft(draft);
        setDraft(data.draft);
        setRevisionPrompt('');
      } else {
        throw new Error(data.error || 'Failed to generate');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleRevise = async () => {
    if (!draft || !revisionPrompt.trim()) return;

    setGenerating(true);
    setError(null);
    
    try {
      const res = await fetch('/api/v3/pages/temp/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revisionPrompt: revisionPrompt.trim(),
          draft,
        }),
      });

      const data = await res.json();
      if (data.ok && data.draft) {
        setPreviousDraft(draft);
        setDraft(data.draft);
        setRevisionPrompt('');
      } else {
        throw new Error(data.error || 'Failed to revise');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleRevert = () => {
    if (previousDraft) {
      setDraft(previousDraft);
      setPreviousDraft(null);
    }
  };

  const handleSave = async () => {
    if (!draft) return;

    setSaving(true);
    setError(null);
    
    try {
      const res = await fetch('/api/v3/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          pageDraft: draft,
          sourceThreadIds: Array.from(selectedIds),
        }),
      });

      const data = await res.json();
      if (data.ok && data.page) {
        router.push(`/p/${data.page.id}`);
      } else {
        throw new Error(data.error || 'Failed to save');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const formatTime = (ts: number) => {
    const diff = Date.now() - ts;
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <div 
        className="flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--panel)' }}
      >
        <div className="flex items-center gap-4">
          <Link 
            href="/" 
            className="text-sm hover:opacity-70 transition-opacity"
            style={{ color: 'var(--muted)' }}
          >
            ← Back
          </Link>
          <h1 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            Create Page
          </h1>
        </div>
        {draft && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {saving ? 'Saving...' : 'Save Page'}
          </button>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div 
          className="px-6 py-3 text-sm"
          style={{ background: '#fef2f2', color: '#dc2626' }}
        >
          {error}
          <button onClick={() => setError(null)} className="ml-3 underline">Dismiss</button>
        </div>
      )}

      {/* Main Content - Split View */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Thread Selector */}
        <div 
          className="w-[320px] flex-shrink-0 flex flex-col border-r overflow-hidden"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="p-4 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>
              Select Threads
            </div>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              {selectedIds.size} selected
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-2">
            {loadingThreads ? (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
              </div>
            ) : threads.length === 0 ? (
              <div className="text-center py-8 text-sm" style={{ color: 'var(--muted)' }}>
                No threads available
              </div>
            ) : (
              <div className="space-y-1">
                {threads.map((thread) => {
                  const isSelected = selectedIds.has(thread.id);
                  return (
                    <button
                      key={thread.id}
                      onClick={() => toggleThread(thread.id)}
                      className="w-full text-left p-3 rounded-lg transition-all"
                      style={{
                        background: isSelected ? 'var(--accent)' : 'transparent',
                        color: isSelected ? 'var(--accent-fg)' : 'var(--text)',
                      }}
                    >
                      <div className="text-sm font-medium truncate">{thread.title}</div>
                      {thread.summary && (
                        <div 
                          className="text-xs mt-1 line-clamp-2"
                          style={{ opacity: isSelected ? 0.8 : 0.6 }}
                        >
                          {thread.summary}
                        </div>
                      )}
                      <div 
                        className="text-xs mt-1"
                        style={{ opacity: isSelected ? 0.7 : 0.5 }}
                      >
                        {formatTime(thread.lastActivityAt || thread.updatedAt)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Prompt + Preview */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Prompt Input */}
          <div className="p-6 border-b" style={{ borderColor: 'var(--border)' }}>
            <label className="block text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>
              What would you like to synthesize?
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Summarize key decisions and next steps from these chats..."
              rows={2}
              className="w-full px-4 py-3 rounded-lg resize-none focus:outline-none focus:ring-2 text-sm"
              style={{ 
                background: 'var(--panel)', 
                border: '1px solid var(--border)',
                color: 'var(--text)',
              }}
            />
            {!draft && (
              <button
                onClick={handleGenerate}
                disabled={selectedIds.size === 0 || generating}
                className="mt-3 px-5 py-2.5 rounded-lg text-sm font-medium disabled:opacity-50"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {generating ? 'Generating...' : 'Generate Preview'}
              </button>
            )}
          </div>

          {/* Preview Area */}
          <div className="flex-1 overflow-y-auto p-6">
            {generating && !draft && (
              <div className="flex items-center justify-center py-20">
                <div className="text-center">
                  <div className="w-8 h-8 border-2 rounded-full animate-spin mx-auto mb-4" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
                  <div style={{ color: 'var(--muted)' }}>Generating preview...</div>
                </div>
              </div>
            )}

            {draft && (
              <div className="max-w-2xl">
                {/* Revision Input */}
                <div className="flex gap-2 mb-6">
                  <input
                    value={revisionPrompt}
                    onChange={(e) => setRevisionPrompt(e.target.value)}
                    placeholder="Revise: e.g., Focus more on action items..."
                    className="flex-1 px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2"
                    style={{ 
                      background: 'var(--panel)', 
                      border: '1px solid var(--border)',
                      color: 'var(--text)',
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleRevise()}
                  />
                  <button
                    onClick={handleRevise}
                    disabled={!revisionPrompt.trim() || generating}
                    className="px-4 py-2.5 rounded-lg text-sm font-medium disabled:opacity-50"
                    style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    Revise
                  </button>
                  {previousDraft && (
                    <button
                      onClick={handleRevert}
                      className="px-4 py-2.5 rounded-lg text-sm font-medium"
                      style={{ border: '1px solid var(--border)', color: 'var(--text)' }}
                    >
                      Undo
                    </button>
                  )}
                  <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="px-4 py-2.5 rounded-lg text-sm font-medium"
                    style={{ border: '1px solid var(--border)', color: 'var(--text)' }}
                  >
                    Regenerate
                  </button>
                </div>

                {/* Rendered Preview */}
                <article>
                  <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>
                    {draft.title}
                  </h1>
                  <p className="text-base mb-6" style={{ color: 'var(--muted)' }}>
                    {draft.one_liner}
                  </p>

                  {draft.sections.map((section, i) => (
                    <section key={i} className="mb-6">
                      <h2 className="text-lg font-semibold mb-3" style={{ color: 'var(--text)' }}>
                        {section.heading}
                      </h2>
                      {section.paragraphs.map((p, j) => (
                        <p key={j} className="text-sm mb-2 leading-relaxed" style={{ color: 'var(--text)' }}>
                          {p}
                        </p>
                      ))}
                      {section.bullets && section.bullets.length > 0 && (
                        <ul className="list-disc list-inside space-y-1 mt-2">
                          {section.bullets.map((b, k) => (
                            <li key={k} className="text-sm" style={{ color: 'var(--text)' }}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}

                  {draft.highlights && draft.highlights.length > 0 && (
                    <div className="p-4 rounded-lg mt-6" style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}>
                      <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>
                        Key Highlights
                      </div>
                      <ul className="space-y-1">
                        {draft.highlights.map((h, i) => (
                          <li key={i} className="text-sm flex gap-2" style={{ color: 'var(--text)' }}>
                            <span style={{ color: 'var(--accent)' }}>•</span>
                            {h}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              </div>
            )}

            {!draft && !generating && (
              <div className="text-center py-20" style={{ color: 'var(--muted)' }}>
                Select threads and generate a preview to see your Page here
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewPagePage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
      </div>
    }>
      <PageCreationContent />
    </Suspense>
  );
}
