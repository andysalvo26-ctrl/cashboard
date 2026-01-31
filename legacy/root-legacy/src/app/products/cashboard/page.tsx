'use client';

import Link from 'next/link';
import CheckoutButton from '@/components/CheckoutButton';

export default function ProductsPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed]">
      <div className="max-w-4xl mx-auto px-6 py-20">
        {/* Header */}
        <div className="mb-16">
          <Link href="/" className="text-[#6366f1] hover:text-[#818cf8] mb-8 inline-block">
            ← Back
          </Link>
          <h1 className="text-5xl font-bold mb-4">How it works</h1>
        </div>

        {/* Steps */}
        <div className="space-y-12 mb-20">
          <div className="flex gap-6">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center text-xl font-semibold text-[#6366f1]">
              1
            </div>
            <div>
              <h2 className="text-2xl font-semibold mb-2">Subscribe</h2>
              <p className="text-[#a0a0a0]">
                Start your $9/month subscription and get instant access to Cashboard.
              </p>
            </div>
          </div>

          <div className="flex gap-6">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center text-xl font-semibold text-[#6366f1]">
              2
            </div>
            <div>
              <h2 className="text-2xl font-semibold mb-2">Connect Stripe</h2>
              <p className="text-[#a0a0a0]">
                Securely connect your Stripe account with read-only access. We never store your full Stripe data.
              </p>
            </div>
          </div>

          <div className="flex gap-6">
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center text-xl font-semibold text-[#6366f1]">
              3
            </div>
            <div>
              <h2 className="text-2xl font-semibold mb-2">Get weekly email</h2>
              <p className="text-[#a0a0a0]">
                Receive a calm, digestible weekly summary of your revenue every Monday morning.
              </p>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="border-t border-[#2a2a2a] pt-12">
          <h2 className="text-3xl font-bold mb-8">FAQ</h2>
          <div className="space-y-8">
            <div>
              <h3 className="text-xl font-semibold mb-2">Does this replace accounting?</h3>
              <p className="text-[#a0a0a0]">
                No. Cashboard is a simple revenue digest, not accounting software. Use it alongside your existing accounting tools.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold mb-2">Can I cancel anytime?</h3>
              <p className="text-[#a0a0a0]">
                Yes, you can cancel your subscription at any time from your billing settings. No questions asked.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold mb-2">Do you store my Stripe data?</h3>
              <p className="text-[#a0a0a0]">
                We use Stripe Connect with read-only access. We only store minimal metadata needed to send your weekly digest. Your full Stripe data remains in your Stripe account.
              </p>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-16 text-center">
          <CheckoutButton
            label="Get Cashboard"
            className="bg-[#6366f1] hover:bg-[#4f46e5] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-8 rounded-lg transition-colors"
          />
        </div>
      </div>
    </div>
  );
}
