'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function SuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [status, setStatus] = useState<'verifying' | 'verified' | 'failed'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<string | null>(null);

  console.log('[SUCCESS] Page loaded');
  console.log('[SUCCESS] session_id from URL:', sessionId || 'NOT FOUND');

  // Verify and persist checkout when session_id is present
  useEffect(() => {
    if (sessionId) {
      console.log('[SUCCESS] Verifying checkout...');
      fetch('/api/persist-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.ok) {
            console.log('[SUCCESS] Checkout verified and persisted');
            setStatus('verified');
            setSubscriptionStatus(data.subscriptionStatus || null);
          } else {
            console.error('[SUCCESS] Verification failed:', data.error);
            setStatus('failed');
            setErrorMessage(data.error || 'Verification failed');
          }
        })
        .catch((error) => {
          console.error('[SUCCESS] Error verifying:', error);
          setStatus('failed');
          setErrorMessage('Network error');
        });
    }
  }, [sessionId]);

  if (!sessionId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <div className="max-w-md px-6 py-12 text-center">
          <h1 className="text-2xl font-semibold mb-4 text-black dark:text-zinc-50">
            No session ID found
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Please complete checkout to see your session ID.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'verifying') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <div className="max-w-md px-6 py-12 text-center">
          <h1 className="text-2xl font-semibold mb-4 text-black dark:text-zinc-50">
            Verifying...
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Checking payment status with Stripe.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <div className="max-w-md px-6 py-12 text-center">
          <h1 className="text-2xl font-semibold mb-4 text-red-600 dark:text-red-400">
            Verification Failed
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 mb-4">
            {errorMessage || 'Unable to verify checkout session.'}
          </p>
          <a
            href="/"
            className="inline-block px-4 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity"
          >
            Go Home
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <div className="max-w-md px-6 py-12 text-center">
        <h1 className="text-2xl font-semibold mb-4 text-black dark:text-zinc-50">
          Verified
        </h1>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6 mb-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-2">Session ID:</p>
          <code className="text-sm font-mono text-black dark:text-zinc-50 break-all">
            {sessionId}
          </code>
        </div>
        <p className="text-zinc-600 dark:text-zinc-400 mb-4">
          {subscriptionStatus 
            ? `Verified: subscription ${subscriptionStatus}`
            : 'Checkout verified and persisted.'}
        </p>
        <a
          href="/app"
          className="inline-block px-4 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity"
        >
          Go to App
        </a>
      </div>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <div className="text-black dark:text-zinc-50">Loading...</div>
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
