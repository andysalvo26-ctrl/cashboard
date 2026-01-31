'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import PageDocument from '@/components/v4/page/PageDocument';
import LoadingSkeleton from '@/components/v4/shared/LoadingSkeleton';
import EmptyState from '@/components/v4/shared/EmptyState';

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

interface Page {
  id: string;
  title: string;
  pageDraft?: PageDraft;
  sourceThreadIds?: string[];
}

export default function V4PageView() {
  const params = useParams();
  const router = useRouter();
  const pageId = params.pageId as string;
  const [page, setPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPage = async () => {
      setLoading(true);
      try {
        // Encode pageId for the fetch URL (Next.js route handler will decode it)
        const url = `/api/v3/pages/${encodeURIComponent(pageId)}`;
        if (process.env.NODE_ENV === 'development') {
          console.log(`[V4-PAGE] Loading page with ID: ${pageId}, URL: ${url}`);
        }
        
        const response = await fetch(url, { cache: 'no-store' });
        const data = await response.json();
        
        if (process.env.NODE_ENV === 'development') {
          console.log(`[V4-PAGE] Response from ${url}:`, { 
            ok: data.ok, 
            hasPage: !!data.page, 
            error: data.error,
            status: response.status,
            statusText: response.statusText,
            debug: data.debug
          });
        }
        
        if (data.ok && data.page) {
          setPage(data.page);
        } else {
          console.error('[V4-PAGE] Page not found:', { 
            pageId, 
            url,
            error: data.error, 
            responseStatus: response.status,
            responseStatusText: response.statusText,
            debug: data.debug
          });
        }
      } catch (error) {
        console.error('[V4-PAGE] Error loading page:', error);
      } finally {
        setLoading(false);
      }
    };
    loadPage();
  }, [pageId]);

  const handleStartChat = async () => {
    try {
      // Create new thread
      const response = await fetch('/api/v3/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attachedPageIds: page ? [page.id] : undefined,
        }),
      });
      
      const data = await response.json();
      if (data.ok && data.thread) {
        router.push(`/v4/t/${data.thread.id}`);
      } else {
        throw new Error(data.error || 'Failed to create thread');
      }
    } catch (error: any) {
      console.error('[V4-PAGE] Error starting chat:', error);
      alert(`Error: ${error.message || 'Failed to start chat'}`);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-6 py-8">
            <LoadingSkeleton className="h-8 w-3/4 mb-4" />
            <LoadingSkeleton className="h-4 w-full mb-8" />
            {[1, 2, 3].map((i) => (
              <LoadingSkeleton key={i} className="h-32 w-full mb-4" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-6 py-8">
            <EmptyState
              title="Page not found"
              description={`The page with ID "${pageId}" doesn't exist. It may have been deleted or the ID is incorrect.`}
            />
            {process.env.NODE_ENV === 'development' && (
              <div className="mt-4 p-4 bg-zinc-100 dark:bg-zinc-900 rounded text-xs font-mono">
                <div>Page ID from URL: {pageId}</div>
                <div>Try checking the browser console for API response details.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <PageDocument page={page} onStartChat={handleStartChat} />
      </div>
    </div>
  );
}
