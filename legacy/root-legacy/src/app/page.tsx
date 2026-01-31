'use client';

import { useRouter } from 'next/navigation';
import CheckoutButton from '@/components/CheckoutButton';

export default function Home() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed]">
      <div className="max-w-4xl mx-auto px-6 py-20">
        {/* Hero */}
        <div className="text-center mb-16">
          <h1 className="text-6xl font-bold mb-4 tracking-tight">Cashboard</h1>
          <p className="text-xl text-[#a0a0a0] mb-12 max-w-2xl mx-auto">
            A calm weekly Stripe revenue digest for founders.
          </p>
        </div>

        {/* Bullets */}
        <div className="mb-12 space-y-4 max-w-xl mx-auto">
          <div className="flex items-start gap-3">
            <div className="w-1.5 h-1.5 rounded-full bg-[#6366f1] mt-2 flex-shrink-0" />
            <p className="text-[#d0d0d0]">Automatic weekly summary</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-1.5 h-1.5 rounded-full bg-[#6366f1] mt-2 flex-shrink-0" />
            <p className="text-[#d0d0d0]">Week-over-week cash clarity</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-1.5 h-1.5 rounded-full bg-[#6366f1] mt-2 flex-shrink-0" />
            <p className="text-[#d0d0d0]">No dashboards to babysit</p>
          </div>
        </div>

        {/* Pricing Card */}
        <div className="max-w-md mx-auto mb-8">
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
            <div className="text-center">
              <div className="text-4xl font-bold mb-2">$9</div>
              <div className="text-[#a0a0a0] mb-6">/ month</div>
              <CheckoutButton
                label="Get Started"
                className="w-full bg-[#6366f1] hover:bg-[#4f46e5] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-lg transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Secondary Link */}
        <div className="text-center">
          <button
            onClick={() => router.push('/products/cashboard')}
            className="text-[#6366f1] hover:text-[#818cf8] transition-colors"
          >
            Learn more →
          </button>
        </div>

        {/* Footer */}
        <div className="mt-20 text-center text-sm text-[#707070]">
          Built by ASalvoCreative
        </div>
      </div>
    </div>
  );
}
