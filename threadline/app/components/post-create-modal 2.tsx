'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createThreadWithPage, createBlankThread } from '@/lib/thread-actions';

interface PostCreateModalProps {
  open: boolean;
  onClose: () => void;
  artifactId: string;
  onStartWithPage?: () => void;
  onStartBlank?: () => void;
  onViewPage?: () => void;
}

export function PostCreateModal({
  open,
  onClose,
  artifactId,
  onStartWithPage,
  onStartBlank,
  onViewPage,
}: PostCreateModalProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<'withPage' | 'blank' | null>(null);

  if (!open) return null;

  const handleStartWithPage = async () => {
    if (onStartWithPage) {
      onStartWithPage();
      return;
    }

    setLoading('withPage');
    try {
      const result = await createThreadWithPage(artifactId);
      if (result.ok && result.thread) {
        router.push(`/threads/${result.thread.id}`);
      } else {
        alert(`Error: ${result.error || 'Failed to create thread'}`);
        setLoading(null);
      }
    } catch (error) {
      console.error('[POST-CREATE] Error creating thread with page:', error);
      alert('Failed to create thread. Please try again.');
      setLoading(null);
    }
  };

  const handleStartBlank = async () => {
    if (onStartBlank) {
      onStartBlank();
      return;
    }

    setLoading('blank');
    try {
      const result = await createBlankThread();
      if (result.ok && result.thread) {
        router.push(`/threads/${result.thread.id}`);
      } else {
        alert(`Error: ${result.error || 'Failed to create thread'}`);
        setLoading(null);
      }
    } catch (error) {
      console.error('[POST-CREATE] Error creating blank thread:', error);
      alert('Failed to create thread. Please try again.');
      setLoading(null);
    }
  };

  const handleViewPage = () => {
    if (onViewPage) {
      onViewPage();
    } else {
      router.push(`/artifacts/${artifactId}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div
        className="bg-white dark:bg-zinc-900 w-full max-w-md mx-4 rounded-lg shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-semibold text-black dark:text-zinc-50 mb-2">
          Page Created
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
          What would you like to do next?
        </p>

        <div className="space-y-3">
          {/* Primary: Start chat with this Page */}
          <button
            onClick={handleStartWithPage}
            disabled={loading !== null}
            className="w-full px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-90 transition-opacity font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading === 'withPage' ? (
              <>
                <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Creating...
              </>
            ) : (
              'Start Chat with This Page'
            )}
          </button>

          {/* Secondary: Start new chat */}
          <button
            onClick={handleStartBlank}
            disabled={loading !== null}
            className="w-full px-6 py-3 border-2 border-zinc-300 dark:border-zinc-700 text-black dark:text-zinc-50 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading === 'blank' ? (
              <>
                <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Creating...
              </>
            ) : (
              'Start New Chat'
            )}
          </button>

          {/* Tertiary: View Page */}
          <button
            onClick={handleViewPage}
            disabled={loading !== null}
            className="w-full px-6 py-2 text-sm text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            View Page
          </button>
        </div>
      </div>
    </div>
  );
}
