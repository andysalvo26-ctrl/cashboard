'use client';

import { useState, useEffect } from 'react';

interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

interface ThreadSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  threads: Thread[];
  selectedThreadIds: Set<string>;
  onToggleThread: (threadId: string) => void;
  onConfirm: () => void;
}

export function ThreadSelectorModal({
  isOpen,
  onClose,
  threads,
  selectedThreadIds,
  onToggleThread,
  onConfirm,
}: ThreadSelectorModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div
        data-testid="select-threads-modal"
        className="bg-white dark:bg-zinc-900 rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex-shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-black dark:text-zinc-50">
              Select Threads
            </h2>
            <button
              onClick={onClose}
              className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Choose threads to include in your page. {selectedThreadIds.size} selected.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-2">
          {threads.length === 0 ? (
            <p className="text-zinc-600 dark:text-zinc-400">No threads available. Create a thread first.</p>
          ) : (
            threads.map((thread) => (
              <label
                key={thread.id}
                data-testid={`thread-option-${thread.id}`}
                className="flex items-center p-4 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-750 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selectedThreadIds.has(thread.id)}
                  onChange={() => onToggleThread(thread.id)}
                  className="mr-3 w-5 h-5 rounded border-zinc-300 dark:border-zinc-700 text-black dark:text-white focus:ring-2 focus:ring-black dark:focus:ring-white"
                />
                <div className="flex-1">
                  <div className="font-semibold text-black dark:text-zinc-50">
                    {thread.title}
                  </div>
                  <div className="text-sm text-zinc-600 dark:text-zinc-400">
                    {new Date(thread.updatedAt).toLocaleDateString()}
                  </div>
                </div>
              </label>
            ))
          )}
        </div>

        <div className="p-6 border-t border-zinc-200 dark:border-zinc-800 flex-shrink-0 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-black dark:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            data-testid="confirm-threads"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            disabled={selectedThreadIds.size === 0}
            className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            Confirm ({selectedThreadIds.size})
          </button>
        </div>
      </div>
    </div>
  );
}
