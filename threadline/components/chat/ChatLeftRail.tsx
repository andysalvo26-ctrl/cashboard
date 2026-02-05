'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Logo from '@/components/brand/Logo';
import { BRAND } from '@/lib/brand/brand';

interface Thread {
  id: string;
  title: string;
  summary?: string;
  archived?: boolean;
  lastActivityAt?: number;
  updatedAt: number;
}

/**
 * V7.1-Compliant Left Rail with ASalvoCreative branding
 * - Shows logo at top linking to "/"
 * - Shows threads only (no "Pages" - uses "Sources" terminology if needed later)
 * - No dashboard link as primary
 * - No "Create Source" button (Source creation is downstream of selection)
 * - Options menu replaces Settings page
 * - Minimal, chat-first
 */
export default function ChatLeftRail() {
  const pathname = usePathname();
  const router = useRouter();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearing, setClearing] = useState(false);

  // Load threads
  useEffect(() => {
    const loadThreads = async () => {
      setLoading(true);
      try {
        const response = await fetch('/api/db/threads?includeArchived=false');
        const data = await response.json();
        if (data.ok && data.threads) {
          // Sort by recency
          const sorted = (data.threads as Thread[]).sort((a, b) => {
            const aTime = a.lastActivityAt || a.updatedAt || 0;
            const bTime = b.lastActivityAt || b.updatedAt || 0;
            return bTime - aTime;
          });
          setThreads(sorted);
        }
      } catch (error) {
        console.error('[CHAT-LEFT-RAIL] Error loading threads:', error);
      } finally {
        setLoading(false);
      }
    };
    loadThreads();
  }, [pathname]); // Refresh when navigating

  const handleNewChat = useCallback(async () => {
    try {
      const response = await fetch('/api/db/threads', {
        method: 'POST',
      });
      const data = await response.json();
      if (data.ok && data.thread) {
        // Refresh threads list
        const refreshResponse = await fetch('/api/db/threads?includeArchived=false');
        const refreshData = await refreshResponse.json();
        if (refreshData.ok && refreshData.threads) {
          const sorted = (refreshData.threads as Thread[]).sort((a, b) => {
            const aTime = a.lastActivityAt || a.updatedAt || 0;
            const bTime = b.lastActivityAt || b.updatedAt || 0;
            return bTime - aTime;
          });
          setThreads(sorted);
        }
        router.push(`/c/${data.thread.id}`);
      } else {
        alert(`Error: ${data.error || 'Failed to create thread'}`);
      }
    } catch (error) {
      console.error('[CHAT-LEFT-RAIL] Error creating thread:', error);
      alert('Failed to create thread. Please try again.');
    }
  }, [router]);

  const handleSignOut = useCallback(async () => {
    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
    } catch (error) {
      console.error('[CHAT-LEFT-RAIL] Error signing out:', error);
    }
  }, [router]);

  const handleClearData = useCallback(async () => {
    setClearing(true);
    try {
      const response = await fetch('/api/settings/reset', {
        method: 'POST',
      });
      const data = await response.json();
      if (data.ok) {
        setShowClearModal(false);
        // Redirect to root which will create a new thread
        router.push('/');
        router.refresh();
      } else {
        alert(`Error: ${data.error || 'Failed to clear data'}`);
      }
    } catch (error) {
      console.error('[CHAT-LEFT-RAIL] Error clearing data:', error);
      alert('Failed to clear data. Please try again.');
    } finally {
      setClearing(false);
    }
  }, [router]);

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

  return (
    <>
      <div 
        className="w-[280px] flex flex-col"
        style={{ 
          background: 'var(--panel)', 
          borderRight: '1px solid var(--border)' 
        }}
      >
        {/* Logo Header */}
        <div 
          className="p-4"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <Logo size="sm" href="/" />
        </div>

        {/* Threads Header */}
        <div 
          className="px-3 py-2"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            Conversations
          </span>
        </div>

        {/* Threads List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-sm text-center" style={{ color: 'var(--muted)' }}>
              Loading...
            </div>
          ) : threads.length === 0 ? (
            <div className="p-4 text-sm text-center" style={{ color: 'var(--muted)' }}>
              No conversations yet
            </div>
          ) : (
            <div className="py-2">
              {threads.map((thread) => (
                <Link
                  key={thread.id}
                  href={`/c/${thread.id}`}
                  className="block px-4 py-2 transition-all duration-150 hover:opacity-80"
                  style={{
                    background: pathname === `/c/${thread.id}` ? 'var(--bg)' : 'transparent',
                  }}
                >
                  <div 
                    className="text-sm font-medium truncate" 
                    style={{ color: 'var(--text)' }}
                  >
                    {thread.title}
                  </div>
                  {thread.summary && (
                    <div 
                      className="text-xs mt-0.5 truncate" 
                      style={{ color: 'var(--muted)' }}
                    >
                      {thread.summary}
                    </div>
                  )}
                  <div 
                    className="text-xs mt-0.5" 
                    style={{ color: 'var(--muted)' }}
                  >
                    {formatDate(thread.lastActivityAt || thread.updatedAt)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div 
          className="p-4 space-y-2"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <button
            onClick={handleNewChat}
            className="block w-full px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 hover:opacity-90"
            style={{
              background: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            New Chat
          </button>
          <div className="flex gap-2">
            <button
              onClick={handleSignOut}
              className="flex-1 px-4 py-2 text-sm font-medium text-center transition-all duration-150 hover:opacity-70 rounded-lg"
              style={{ color: 'var(--muted)' }}
            >
              Sign Out
            </button>
            <button
              onClick={() => setShowClearModal(true)}
              className="px-3 py-2 text-sm font-medium rounded-lg transition-all duration-150 hover:opacity-70"
              style={{ 
                color: 'var(--muted)',
                background: 'var(--bg)',
              }}
              title="Options"
            >
              ···
            </button>
          </div>
        </div>
      </div>

      {/* Clear Data Modal */}
      {showClearModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={() => !clearing && setShowClearModal(false)}
        >
          <div 
            className="max-w-sm w-full p-6 rounded-xl space-y-4"
            style={{ 
              background: 'var(--panel)',
              boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 
              className="text-lg font-medium"
              style={{ color: 'var(--text)' }}
            >
              {BRAND.copy.clearDataTitle}
            </h3>
            <p 
              className="text-sm"
              style={{ color: 'var(--muted)' }}
            >
              {BRAND.copy.clearDataBody}
            </p>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowClearModal(false)}
                disabled={clearing}
                className="flex-1 px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 disabled:opacity-50"
                style={{ 
                  color: 'var(--text)',
                  border: '1px solid var(--border)',
                }}
              >
                {BRAND.copy.clearDataCancel}
              </button>
              <button
                onClick={handleClearData}
                disabled={clearing}
                className="flex-1 px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 disabled:opacity-50"
                style={{ 
                  background: '#dc2626',
                  color: '#ffffff',
                }}
              >
                {clearing ? 'Clearing...' : BRAND.copy.clearDataConfirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
