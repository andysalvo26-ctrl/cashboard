'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MotionWrapper } from '../components/ui/motion-wrapper';
import { AppModal } from '../components/ui/app-modal';
import { Toast } from '../components/toast';

export default function SettingsPage() {
  const router = useRouter();
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' as 'success' | 'error' | 'info', visible: false });

  const handleResetClick = () => {
    setShowResetModal(true);
    setResetConfirmText('');
  };

  const handleResetConfirm = async () => {
    if (resetConfirmText !== 'DELETE') return;

    setResetting(true);
    try {
      const response = await fetch('/api/settings/reset', {
        method: 'POST',
      });

      const data = await response.json();

      if (data.ok) {
        // Show success toast
        setToast({ message: 'Workspace cleared successfully', type: 'success', visible: true });
        // Redirect to home after brief delay
        setTimeout(() => {
          router.push('/');
          router.refresh();
        }, 1000);
      } else {
        setToast({ message: data.error || 'Failed to reset data', type: 'error', visible: true });
        setResetting(false);
      }
    } catch (error: any) {
      console.error('[SETTINGS] Error resetting data:', error);
      setToast({ message: 'Failed to reset data. Please try again.', type: 'error', visible: true });
      setResetting(false);
    }
  };

  const isResetEnabled = resetConfirmText === 'DELETE' && !resetting;

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <MotionWrapper>
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto px-6 py-8">
          {/* Header */}
          <div className="mb-8">
            <Link
              href="/"
              className="text-sm text-zinc-500 dark:text-zinc-400 hover:text-black dark:hover:text-zinc-50 transition-colors mb-4 inline-block"
            >
              ← Back to Dashboard
            </Link>
            <h1 className="text-3xl font-bold text-black dark:text-zinc-50">Settings</h1>
          </div>

          {/* Reset Section */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-black dark:text-zinc-50 mb-2">
              Reset Local Workspace
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
              Clears all threads, pages, and drafts from this device. Cannot be undone.
            </p>
            <button
              onClick={handleResetClick}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium"
            >
              Reset Local Workspace
            </button>
          </div>

          {/* Reset Confirmation Modal */}
          <AppModal
            isOpen={showResetModal}
            onClose={() => {
              setShowResetModal(false);
              setResetConfirmText('');
            }}
            title="Reset Local Workspace"
            size="md"
          >
            <div className="p-6">
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
                This will permanently delete all your threads, messages, and pages from this device. This action cannot be undone.
              </p>
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                What will be deleted:
              </p>
              <ul className="text-sm text-zinc-600 dark:text-zinc-400 mb-4 list-disc list-inside space-y-1">
                <li>All threads and conversations</li>
                <li>All messages</li>
                <li>All pages and drafts</li>
              </ul>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
                Type <strong className="text-red-600 dark:text-red-400">DELETE</strong> to confirm:
              </p>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Type DELETE to confirm"
                className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-black dark:text-zinc-50 mb-4 focus:outline-none focus:ring-2 focus:ring-red-500"
                autoFocus
              />
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowResetModal(false);
                    setResetConfirmText('');
                  }}
                  className="flex-1 px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-black dark:text-zinc-50 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                  disabled={resetting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleResetConfirm}
                  disabled={resetConfirmText !== 'DELETE' || resetting}
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors font-medium"
                >
                  {resetting ? 'Resetting...' : 'Confirm Reset'}
                </button>
              </div>
            </div>
          </AppModal>
          
          {/* Toast */}
          <Toast
            message={toast.message}
            type={toast.type}
            isVisible={toast.visible}
            onClose={() => setToast({ ...toast, visible: false })}
          />
          </div>
        </div>
      </MotionWrapper>
    </div>
  );
}
