'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface UserState {
  isSubscribed: boolean;
}

export default function BillingPage() {
  const router = useRouter();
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

  const handleManageBilling = async () => {
    try {
      const res = await fetch('/api/stripe/billing/portal', {
        method: 'POST',
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error('Portal error:', error);
    }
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

        <h1 className="text-3xl font-bold mb-8">Billing</h1>

        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
          <h2 className="text-xl font-semibold mb-4">Manage your subscription</h2>
          <p className="text-[#a0a0a0] mb-6">
            Update your payment method, view invoices, or cancel your subscription.
          </p>
          <button
            onClick={handleManageBilling}
            className="bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-3 px-6 rounded-lg transition-colors"
          >
            Manage billing
          </button>
        </div>
      </div>
    </div>
  );
}
