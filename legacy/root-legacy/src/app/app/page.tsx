'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import CheckoutButton from '@/components/CheckoutButton';

interface UserState {
  email?: string;
  isSubscribed: boolean;
  hasConnectedStripe: boolean;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripeAccountId?: string;
}

export default function AppPage() {
  const [user, setUser] = useState<UserState | null>(null);
  const [loading, setLoading] = useState(true);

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

  const handleSendTestEmail = () => {
    // Stub - no actual email sending yet
    alert('Test email functionality coming soon!');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#6366f1] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user?.isSubscribed) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-[#ededed]">
        <div className="max-w-2xl mx-auto px-6 py-20">
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
            <h2 className="text-2xl font-semibold mb-4">Subscribe to Cashboard</h2>
            <p className="text-[#a0a0a0] mb-6">
              Get started with your weekly Stripe revenue digest.
            </p>
            <CheckoutButton
              label="Subscribe"
              className="bg-[#6366f1] hover:bg-[#4f46e5] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-lg transition-colors"
            />
          </div>
        </div>
      </div>
    );
  }

  if (!user.hasConnectedStripe) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-[#ededed]">
        <div className="max-w-2xl mx-auto px-6 py-20">
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
            <h2 className="text-2xl font-semibold mb-4">Connect your Stripe account</h2>
            <p className="text-[#a0a0a0] mb-6">
              Connect your Stripe account to start receiving weekly revenue digests.
            </p>
            <Link
              href="/app/connect"
              className="inline-block bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-3 px-6 rounded-lg transition-colors"
            >
              Connect Stripe
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed]">
      <div className="max-w-6xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <div className="flex gap-4">
            <Link
              href="/app/billing"
              className="text-[#a0a0a0] hover:text-[#ededed] transition-colors"
            >
              Billing
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-6">
            <div className="text-sm text-[#a0a0a0] mb-2">Last week net</div>
            <div className="text-3xl font-bold">—</div>
          </div>
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-6">
            <div className="text-sm text-[#a0a0a0] mb-2">Week-over-week change</div>
            <div className="text-3xl font-bold">—</div>
          </div>
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-6">
            <div className="text-sm text-[#a0a0a0] mb-2">Payments</div>
            <div className="text-3xl font-bold">—</div>
          </div>
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-6">
            <div className="text-sm text-[#a0a0a0] mb-2">Refunds</div>
            <div className="text-3xl font-bold">—</div>
          </div>
        </div>

        {/* Actions */}
        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-6">
          <button
            onClick={handleSendTestEmail}
            className="bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-2 px-4 rounded-lg transition-colors"
          >
            Send test email
          </button>
        </div>
      </div>
    </div>
  );
}
