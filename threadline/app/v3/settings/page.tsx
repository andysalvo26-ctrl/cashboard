'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SettingsPage() {
  const router = useRouter();
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleResetClick = () => {
    setShowConfirm(true);
    setConfirmText('');
  };

  const handleCancel = () => {
    setShowConfirm(false);
    setConfirmText('');
  };

  const handleConfirm = async () => {
    if (confirmText !== 'RESET') return;
    
    setResetting(true);
    try {
      const response = await fetch('/api/v3/settings/reset', {
        method: 'POST',
      });
      
      const data = await response.json();
      
      if (data.ok) {
        // Redirect to v3 dashboard and refresh
        router.push('/v3');
        router.refresh();
        // Force a full page reload to clear all state
        window.location.href = '/v3';
      } else {
        alert(`Error: ${data.error || 'Failed to reset data'}`);
        setResetting(false);
      }
    } catch (error) {
      console.error('[V3-SETTINGS] Error resetting data:', error);
      alert('Failed to reset data. Please try again.');
      setResetting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-zinc-50 dark:bg-black overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-6 py-8">
          <h1 className="text-2xl font-semibold text-black dark:text-zinc-50 mb-8">Settings</h1>
          
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6">
            <h2 className="text-lg font-medium text-black dark:text-zinc-50 mb-2">Reset Local Data</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
              This will permanently delete all threads, messages, and pages. This action cannot be undone.
            </p>
            
            {!showConfirm ? (
              <button
                onClick={handleResetClick}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium"
              >
                Reset local data
              </button>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-black dark:text-zinc-50 mb-2">
                    Type <span className="font-mono font-bold">RESET</span> to confirm:
                  </label>
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="RESET"
                    className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900 text-black dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                    autoFocus
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleConfirm}
                    disabled={confirmText !== 'RESET' || resetting}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors font-medium"
                  >
                    {resetting ? 'Resetting...' : 'Confirm Reset'}
                  </button>
                  <button
                    onClick={handleCancel}
                    disabled={resetting}
                    className="px-4 py-2 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-black dark:text-zinc-50 rounded-lg transition-colors font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
