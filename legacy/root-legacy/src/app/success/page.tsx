'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';

function SuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<'processing' | 'confirmed' | 'timeout' | 'error' | 'pending'>('processing');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const sessionId = searchParams.get('session_id');
    
    if (!sessionId) {
      setStatus('error');
      return;
    }

    let pollInterval: NodeJS.Timeout | null = null;
    let timeoutId: NodeJS.Timeout | null = null;
    let finalizeCalled = false;

    const checkSubscription = async (): Promise<boolean> => {
      try {
        const res = await fetch('/api/me');
        if (!res.ok) {
          return false;
        }
        const data = await res.json();
        return data.isSubscribed === true;
      } catch (error) {
        console.error('Error checking subscription:', error);
        return false;
      }
    };

    const pollForConfirmation = () => {
      const startTime = Date.now();
      const maxWaitTime = 60000; // 60 seconds
      const pollIntervalMs = 1500; // 1.5 seconds

      pollInterval = setInterval(async () => {
        const isSubscribed = await checkSubscription();
        
        if (isSubscribed) {
          if (pollInterval) clearInterval(pollInterval);
          if (timeoutId) clearTimeout(timeoutId);
          setStatus('confirmed');
          setTimeout(() => {
            router.push('/app');
          }, 2000);
        } else if (Date.now() - startTime >= maxWaitTime) {
          if (pollInterval) clearInterval(pollInterval);
          if (timeoutId) clearTimeout(timeoutId);
          setStatus('timeout');
        }
      }, pollIntervalMs);

      timeoutId = setTimeout(() => {
        if (pollInterval) clearInterval(pollInterval);
        setStatus('timeout');
      }, maxWaitTime);
    };

    const finalize = async () => {
      if (finalizeCalled) return;
      finalizeCalled = true;

      try {
        const res = await fetch('/api/stripe/finalize', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ sessionId }),
        });

        const data = await res.json().catch(() => ({}));

        // Handle pending status (202 Accepted)
        if (res.status === 202) {
          console.log('Finalize returned pending:', data);
          setStatus('pending');
          setErrorMessage(data.error || 'Payment is being processed');
          // Still poll in case webhook confirms it
          pollForConfirmation();
          return;
        }

        if (!res.ok) {
          console.error('Finalize failed:', data);
          setStatus('error');
          setErrorMessage(data.error || 'Failed to process subscription');
          return;
        }

        // Only start polling if finalize returned ok:true AND status:confirmed
        if (data.ok && data.status === 'confirmed') {
          // Start polling for confirmation
          pollForConfirmation();
        } else {
          // If finalize succeeded but status is not confirmed, poll anyway
          pollForConfirmation();
        }
      } catch (error) {
        console.error('Finalize error:', error);
        setStatus('error');
        setErrorMessage('Network error occurred');
      }
    };

    finalize();

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [searchParams, router]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] flex items-center justify-center">
      <div className="text-center max-w-md mx-auto px-6">
        {status === 'processing' && (
          <>
            <div className="w-12 h-12 border-2 border-[#6366f1] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-lg font-semibold mb-2">Processing payment confirmation...</p>
            <p className="text-[#a0a0a0] text-sm">
              We're verifying your subscription. This usually takes just a few seconds.
            </p>
          </>
        )}
        {status === 'confirmed' && (
          <>
            <div className="w-12 h-12 bg-[#6366f1] rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-lg font-semibold mb-2">Subscription confirmed!</p>
            <p className="text-[#a0a0a0]">Redirecting to your dashboard...</p>
          </>
        )}
        {status === 'timeout' && (
          <>
            <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-lg font-semibold mb-2">We haven't received confirmation yet</p>
            <p className="text-[#a0a0a0] mb-4 text-sm">
              If you were charged, it should unlock shortly. You can check your subscription status in the app.
            </p>
            <Link
              href="/app"
              className="inline-block bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              Go to app
            </Link>
          </>
        )}
        {status === 'pending' && (
          <>
            <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-lg font-semibold mb-2">Payment pending</p>
            <p className="text-[#a0a0a0] mb-4 text-sm">
              {errorMessage || 'Your payment is being processed. We\'ll confirm your subscription shortly.'}
            </p>
            <p className="text-[#a0a0a0] mb-4 text-sm">
              Checking status automatically...
            </p>
            <Link
              href="/app"
              className="inline-block bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              Go to app
            </Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <p className="text-lg font-semibold mb-2">Something went wrong</p>
            <p className="text-[#a0a0a0] mb-4 text-sm">
              {errorMessage || (searchParams.get('session_id') 
                ? 'We couldn\'t process your subscription. Please try again or contact support.'
                : 'Missing session information. Please try subscribing again.')}
            </p>
            <Link
              href="/app"
              className="inline-block text-[#6366f1] hover:text-[#818cf8] transition-colors"
            >
              Go to app →
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#6366f1] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
