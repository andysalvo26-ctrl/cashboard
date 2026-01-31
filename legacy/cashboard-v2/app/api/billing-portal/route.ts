import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { APP_URL } from '@/lib/env';
import { getSessionId } from '@/lib/session';
import { getCheckout } from '@/lib/persistence';

export async function POST() {
  let sessionPrefix = 'unknown';
  
  try {
    const browserSessionId = await getSessionId();
    sessionPrefix = browserSessionId.substring(0, 6);
    console.log(`[BILLING-PORTAL:${sessionPrefix}] Creating portal session`);

    // Get persisted checkout record
    const checkout = await getCheckout(browserSessionId);

    if (!checkout) {
      console.log(`[BILLING-PORTAL:${sessionPrefix}] No checkout record found`);
      return NextResponse.json({
        ok: false,
        error: 'No subscription found',
      }, { status: 404 });
    }

    if (!checkout.customerId) {
      console.log(`[BILLING-PORTAL:${sessionPrefix}] Missing customerId`);
      return NextResponse.json({
        ok: false,
        error: 'Missing customerId',
      }, { status: 400 });
    }

    console.log(`[BILLING-PORTAL:${sessionPrefix}] Creating portal for customer:`, checkout.customerId);

    // Create billing portal session
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: checkout.customerId,
      return_url: `${APP_URL}/app`,
    });

    console.log(`[BILLING-PORTAL:${sessionPrefix}] Portal session created:`, {
      id: portalSession.id,
      url: portalSession.url ? 'present' : 'missing',
    });

    if (!portalSession.url) {
      console.error(`[BILLING-PORTAL:${sessionPrefix}] Portal session created but URL is missing`);
      return NextResponse.json({
        ok: false,
        error: 'Failed to generate portal URL',
      }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      url: portalSession.url,
    });
  } catch (error: any) {
    console.error(`[BILLING-PORTAL:${sessionPrefix}] Error:`, error.message);
    
    // Handle Stripe API errors
    if (error.type === 'StripeInvalidRequestError') {
      return NextResponse.json({
        ok: false,
        error: 'Invalid customer ID',
      }, { status: 400 });
    }

    return NextResponse.json(
      { ok: false, error: 'Failed to create billing portal session' },
      { status: 500 }
    );
  }
}
