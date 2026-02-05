'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

interface Thread {
  id: string;
  title: string;
  lastActivityAt?: number;
  updatedAt: number;
}

interface Page {
  id: string;
  title: string;
  updatedAt: number;
}

/**
 * Dashboard Left Rail - MVP Spec Compliant
 * 
 * Clean, minimal sidebar like ChatGPT:
 * - Logo/brand at top
 * - New Chat button (primary action)
 * - Recent chats list
 * - Recent pages list
 * - Sign out at bottom
 */
export default function DashboardLeftRail() {
  const pathname = usePathname();
  const router = useRouter();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load data
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const [threadsRes, pagesRes] = await Promise.all([
          fetch('/api/db/threads?includeArchived=false'),
          fetch('/api/v3/pages'),
        ]);
        const threadsData = await threadsRes.json();
        const pagesData = await pagesRes.json();
        
        if (threadsData.ok && threadsData.threads) {
          const sorted = (threadsData.threads as Thread[]).sort((a, b) => {
            const aTime = a.lastActivityAt || a.updatedAt || 0;
            const bTime = b.lastActivityAt || b.updatedAt || 0;
            return bTime - aTime;
          });
          setThreads(sorted.slice(0, 15));
        }
        
        if (pagesData.ok && pagesData.pages) {
          const sorted = (pagesData.pages as Page[]).sort((a, b) => b.updatedAt - a.updatedAt);
          setPages(sorted.slice(0, 10));
        }
      } catch (error) {
        console.error('[LEFT-RAIL] Error loading data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [pathname]);

  const handleNewChat = useCallback(async () => {
    try {
      const response = await fetch('/api/db/threads', { method: 'POST' });
      const data = await response.json();
      if (data.ok && data.thread) {
        router.push(`/c/${data.thread.id}`);
      }
    } catch (error) {
      console.error('[LEFT-RAIL] Error creating thread:', error);
    }
  }, [router]);

  const handleSignOut = useCallback(async () => {
    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
    } catch (error) {
      console.error('[LEFT-RAIL] Error signing out:', error);
    }
  }, [router]);

  return (
    <div 
      className="w-[260px] flex flex-col flex-shrink-0 h-full"
      style={{ 
        background: 'var(--panel)', 
        borderRight: '1px solid var(--border)' 
      }}
    >
      {/* Header with New Chat */}
      <div className="p-3">
        <button
          onClick={handleNewChat}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 hover:opacity-90"
          style={{ 
            border: '1px solid var(--border)',
            color: 'var(--text)'
          }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New chat
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-2">
        {/* Chats Section */}
        {threads.length > 0 && (
          <div className="mb-4">
            <div 
              className="px-2 py-2 text-xs font-medium"
              style={{ color: 'var(--muted)' }}
            >
              Chats
            </div>
            <div className="space-y-0.5">
              {threads.map((thread) => {
                const isActive = pathname === `/c/${thread.id}`;
                return (
                  <Link
                    key={thread.id}
                    href={`/c/${thread.id}`}
                    className="block px-3 py-2 rounded-lg text-sm truncate transition-all duration-100"
                    style={{
                      background: isActive ? 'var(--bg)' : 'transparent',
                      color: 'var(--text)',
                      fontWeight: isActive ? 500 : 400,
                    }}
                  >
                    {thread.title}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Pages Section */}
        {pages.length > 0 && (
          <div className="mb-4">
            <div 
              className="px-2 py-2 text-xs font-medium"
              style={{ color: 'var(--muted)' }}
            >
              Pages
            </div>
            <div className="space-y-0.5">
              {pages.map((page) => {
                const isActive = pathname === `/p/${page.id}`;
                return (
                  <Link
                    key={page.id}
                    href={`/p/${page.id}`}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm truncate transition-all duration-100"
                    style={{
                      background: isActive ? 'var(--bg)' : 'transparent',
                      color: 'var(--text)',
                      fontWeight: isActive ? 500 : 400,
                    }}
                  >
                    <svg 
                      className="w-3.5 h-3.5 flex-shrink-0" 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                      style={{ color: 'var(--muted)' }}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="truncate">{page.title}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && threads.length === 0 && pages.length === 0 && (
          <div 
            className="px-3 py-8 text-center text-sm"
            style={{ color: 'var(--muted)' }}
          >
            No chats yet
          </div>
        )}
      </div>

      {/* Footer */}
      <div 
        className="p-3 mt-auto"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <Link
          href="/"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-100 hover:opacity-70"
          style={{ 
            color: 'var(--muted)',
            background: pathname === '/' ? 'var(--bg)' : 'transparent'
          }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          Home
        </Link>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-100 hover:opacity-70 mt-1"
          style={{ color: 'var(--muted)' }}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Sign out
        </button>
      </div>
    </div>
  );
}
