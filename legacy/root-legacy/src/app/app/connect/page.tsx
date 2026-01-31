'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

interface UserState {
  isSubscribed: boolean;
  hasConnectedStripe: boolean;
  stripeAccountId?: string;
}

export default function ConnectPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<UserState | null>(null);
  const [loading, setLoading] = useState(true);
  const error = searchParams.get('error');
  const connected = searchParams.get('connected');

  useEffect(() => {
    fetch('/api/me')
      .then((res) => res.json())
      .then((data) => {
        setUser(data);
        setLoading(false);
      })
      .catch((error) => {
        console.error('Error fetching user:', error);
        setLoading(false);
      });
  }, []);

  const handleConnect = () => {
    window.location.href = '/api/stripe/connect/start';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#6366f1] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user?.isSubscribed) {
    router.push('/app');
    return null;
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed]">
      <div className="max-w-2xl mx-auto px-6 py-12">
        <Link
          href="/app"
          className="text-[#6366f1] hover:text-[#818cf8] mb-8 inline-block"
        >
          ← Back to dashboard
        </Link>

        <h1 className="text-3xl font-bold mb-8">Connect Stripe</h1>

        {connected === '1' && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 mb-6">
            <p className="text-green-400">✅ Successfully connected! Your Stripe account is now linked.</p>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 mb-6">
            <p className="text-red-400">
              {error === 'no_code' && 'Authorization code missing.'}
              {error === 'no_account_id' && 'Failed to retrieve Stripe account ID.'}
              {error === 'config_error' && 'Server configuration error. Please contact support.'}
              {error === 'no_session' && 'Session expired. Please try again.'}
              {error === 'update_failed' && 'Failed to save connection. Please try again.'}
              {error === 'callback_failed' && 'Failed to complete connection. Please try again.'}
              {!['no_code', 'no_account_id', 'config_error', 'no_session', 'update_failed', 'callback_failed'].includes(error) && `Connection failed: ${error}`}
            </p>
          </div>
        )}

        {user?.hasConnectedStripe ? (
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold">Connected ✅</h2>
            </div>
            <p className="text-[#a0a0a0] mb-4">
              Your Stripe account is connected. Account ID: <code className="text-[#6366f1]">{user.stripeAccountId}</code>
            </p>
            <Link
              href="/app"
              className="inline-block bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-2 px-4 rounded-lg transition-colors"
            >
              Go to dashboard
            </Link>
          </div>
        ) : (
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
            <h2 className="text-xl font-semibold mb-4">Connect your Stripe account</h2>
            <p className="text-[#a0a0a0] mb-6">
              We'll request read-only access to your Stripe account to generate your weekly revenue digests. 
              Your full Stripe data remains in your Stripe account.
            </p>
            <button
              onClick={handleConnect}
              className="bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-3 px-6 rounded-lg transition-colors"
            >
              Connect your Stripe account
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
