'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AppPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  const handleManageBilling = async () => {
    console.log('[APP] Manage billing clicked');
    
    try {
      const response = await fetch('/api/billing-portal', {
        method: 'POST',
      });

      // Check content-type before parsing JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        console.error('[APP] Non-JSON response from billing portal:', response.status, contentType);
        alert(`Error: Server returned invalid response (${response.status})`);
        return;
      }

      const data = await response.json();

      if (!data.ok) {
        console.error('[APP] Billing portal API returned error:', data.error);
        alert(`Error: ${data.error || 'Failed to open billing portal'}`);
        return;
      }

      if (!data.url) {
        console.error('[APP] Billing portal API returned success but no URL');
        alert('Error: No portal URL received');
        return;
      }

      console.log('[APP] Redirecting to billing portal:', data.url);
      window.location.href = data.url;
    } catch (error) {
      console.error('[APP] Error opening billing portal:', error);
      alert('Failed to open billing portal. Please try again.');
    }
  };

  useEffect(() => {
    console.log('[APP] Checking entitlement...');
    
    fetch('/api/check-checkout')
      .then((res) => res.json())
      .then((data) => {
        if (!data.hasEntitlement) {
          console.log('[APP] No entitlement, status:', data.status || 'unknown');
          router.push('/');
          return;
        }

        console.log('[APP] Entitlement verified, subscription status:', data.status);
        setLoading(false);
      })
      .catch((error) => {
        console.error('[APP] Error checking entitlement:', error);
        router.push('/');
      });
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <div className="text-black dark:text-zinc-50">Loading...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <div className="max-w-md px-6 py-12 text-center">
        <h1 className="text-3xl font-semibold mb-4 text-black dark:text-zinc-50">
          Welcome to Cashboard
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400 mb-6">
          Checkout verified.
        </p>
        <button
          onClick={handleManageBilling}
          className="inline-block px-4 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg hover:opacity-80 transition-opacity"
        >
          Manage billing
        </button>
      </div>
    </div>
  );
}
