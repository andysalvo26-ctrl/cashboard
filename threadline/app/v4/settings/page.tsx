'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/v4/shared/Button';
import Input from '@/components/v4/shared/Input';

export default function V4Settings() {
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
        // Redirect to v4 dashboard and refresh
        router.push('/v4');
        router.refresh();
        // Force a full page reload to clear all state
        window.location.href = '/v4';
      } else {
        alert(`Error: ${data.error || 'Failed to reset data'}`);
        setResetting(false);
      }
    } catch (error) {
      console.error('[V4-SETTINGS] Error resetting data:', error);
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
              <Button
                onClick={handleResetClick}
                variant="primary"
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Reset local data
              </Button>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-black dark:text-zinc-50 mb-2">
                    Type <span className="font-mono font-bold">RESET</span> to confirm:
                  </label>
                  <Input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="RESET"
                    autoFocus
                  />
                </div>
                <div className="flex gap-3">
                  <Button
                    onClick={handleConfirm}
                    disabled={confirmText !== 'RESET' || resetting}
                    variant="primary"
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    {resetting ? 'Resetting...' : 'Confirm Reset'}
                  </Button>
                  <Button
                    onClick={handleCancel}
                    disabled={resetting}
                    variant="secondary"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
