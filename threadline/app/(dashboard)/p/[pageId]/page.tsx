'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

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

interface Page {
  id: string;
  title: string;
  pageDraft: PageDraft;
  sourceThreadIds?: string[];
  createdAt: number;
  updatedAt: number;
}

interface SourceThread {
  id: string;
  title: string;
}

/**
 * Page View - MVP Spec Compliant
 * 
 * Per the MVP Build Specification:
 * - Clean document reader with minimal chrome
 * - Content displayed as formatted Markdown
 * - Page title and metadata at top
 * - Provenance: source thread links at bottom
 * - "Chat with this Page" action to start new chat with Page attached
 */
export default function PageViewPage() {
  const params = useParams();
  const router = useRouter();
  const pageId = params.pageId as string;
  
  const [page, setPage] = useState<Page | null>(null);
  const [sourceThreads, setSourceThreads] = useState<SourceThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);

  // Load page
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/v3/pages/${pageId}`);
        const data = await res.json();
        
        if (data.ok && data.page) {
          setPage(data.page);
          
          // Load source thread titles
          if (data.page.sourceThreadIds?.length) {
            const threadsRes = await fetch('/api/db/threads');
            const threadsData = await threadsRes.json();
            if (threadsData.ok && threadsData.threads) {
              const sourceIds = new Set(data.page.sourceThreadIds);
              setSourceThreads(
                threadsData.threads.filter((t: SourceThread) => sourceIds.has(t.id))
              );
            }
          }
        } else {
          setError(data.error || 'Page not found');
        }
      } catch (e: any) {
        setError(e.message || 'Failed to load page');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [pageId]);

  // Start a new chat with this page attached
  const handleChatWithPage = useCallback(async () => {
    setStartingChat(true);
    try {
      const res = await fetch('/api/db/threads', { method: 'POST' });
      const data = await res.json();
      if (data.ok && data.thread) {
        router.push(`/c/${data.thread.id}?attachedPage=${pageId}`);
      }
    } catch (e) {
      console.error('[PAGE-VIEW] Error starting chat:', e);
    } finally {
      setStartingChat(false);
    }
  }, [pageId, router]);

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
      </div>
    );
  }

  if (error || !page) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="text-center">
          <h1 className="text-xl font-semibold mb-2" style={{ color: 'var(--text)' }}>
            Page not found
          </h1>
          <p className="mb-6" style={{ color: 'var(--muted)' }}>
            {error || 'This page could not be found.'}
          </p>
          <Link
            href="/"
            className="px-4 py-2 rounded-lg text-sm font-medium"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { pageDraft } = page;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <div 
        className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0"
        style={{ borderColor: 'var(--border)', background: 'var(--panel)' }}
      >
        <div className="flex items-center gap-4">
          <Link 
            href="/" 
            className="text-sm hover:opacity-70 transition-opacity"
            style={{ color: 'var(--muted)' }}
          >
            ← Home
          </Link>
          <span style={{ color: 'var(--border)' }}>·</span>
          <span className="text-sm" style={{ color: 'var(--muted)' }}>
            {formatDate(page.createdAt)}
          </span>
        </div>
        <button
          onClick={handleChatWithPage}
          disabled={startingChat}
          className="px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
          style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          {startingChat ? 'Starting...' : 'Chat with this Page'}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <article className="max-w-2xl mx-auto px-6 py-10">
          {/* Title */}
          <h1 
            className="text-3xl font-bold mb-3 leading-tight"
            style={{ color: 'var(--text)' }}
          >
            {pageDraft.title}
          </h1>
          
          {/* One-liner */}
          <p 
            className="text-lg mb-10 leading-relaxed"
            style={{ color: 'var(--muted)' }}
          >
            {pageDraft.one_liner}
          </p>

          {/* Sections */}
          {pageDraft.sections.map((section, i) => (
            <section key={i} className="mb-8">
              <h2 
                className="text-xl font-semibold mb-4"
                style={{ color: 'var(--text)' }}
              >
                {section.heading}
              </h2>
              {section.paragraphs.map((p, j) => (
                <p 
                  key={j} 
                  className="text-base mb-3 leading-relaxed"
                  style={{ color: 'var(--text)' }}
                >
                  {p}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="list-disc list-outside ml-5 space-y-2 mt-3">
                  {section.bullets.map((b, k) => (
                    <li 
                      key={k} 
                      className="text-base leading-relaxed"
                      style={{ color: 'var(--text)' }}
                    >
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {/* Highlights */}
          {pageDraft.highlights && pageDraft.highlights.length > 0 && (
            <section 
              className="p-5 rounded-lg mt-8"
              style={{ background: 'var(--panel)', border: '1px solid var(--border)' }}
            >
              <h3 
                className="text-xs font-medium uppercase tracking-wider mb-3"
                style={{ color: 'var(--muted)' }}
              >
                Key Takeaways
              </h3>
              <ul className="space-y-2">
                {pageDraft.highlights.map((h, i) => (
                  <li 
                    key={i} 
                    className="flex gap-3 text-base"
                  >
                    <span className="flex-shrink-0" style={{ color: 'var(--accent)' }}>•</span>
                    <span style={{ color: 'var(--text)' }}>{h}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Provenance - Source Threads */}
          {sourceThreads.length > 0 && (
            <footer 
              className="mt-12 pt-8 border-t"
              style={{ borderColor: 'var(--border)' }}
            >
              <h4 
                className="text-xs font-medium uppercase tracking-wider mb-4"
                style={{ color: 'var(--muted)' }}
              >
                Sources
              </h4>
              <div className="flex flex-wrap gap-2">
                {sourceThreads.map((thread) => (
                  <Link
                    key={thread.id}
                    href={`/c/${thread.id}`}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all hover:opacity-80"
                    style={{ 
                      background: 'var(--panel)', 
                      border: '1px solid var(--border)',
                      color: 'var(--text)'
                    }}
                  >
                    <svg 
                      className="w-4 h-4" 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                      style={{ color: 'var(--muted)' }}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    {thread.title}
                  </Link>
                ))}
              </div>
            </footer>
          )}
        </article>
      </div>
    </div>
  );
}
