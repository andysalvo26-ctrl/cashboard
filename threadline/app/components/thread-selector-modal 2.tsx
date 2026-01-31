'use client';

import { AppDrawer } from './ui/app-drawer';
import { Button } from './ui/button';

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
  const handleConfirm = () => {
    onConfirm();
    onClose();
  };

  return (
    <AppDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Select Threads"
      width="lg"
    >
      <div className="p-6">
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
          Choose threads to include in your page. {selectedThreadIds.size} selected.
        </p>

        <div className="space-y-2">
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

        <div className="border-t border-zinc-200 dark:border-zinc-800 pt-6 mt-6 flex items-center justify-end gap-3">
          <Button
            onClick={onClose}
            variant="secondary"
          >
            Cancel
          </Button>
          <Button
            data-testid="confirm-threads"
            onClick={handleConfirm}
            disabled={selectedThreadIds.size === 0}
            variant="primary"
          >
            Confirm ({selectedThreadIds.size})
          </Button>
        </div>
      </div>
    </AppDrawer>
  );
}
