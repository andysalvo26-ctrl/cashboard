import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getCheckout } from '@/lib/persistence';
import { getSessionId } from '@/lib/session';

export async function GET() {
  try {
    const browserSessionId = await getSessionId();
    const sessionPrefix = browserSessionId.substring(0, 6);
    console.log(`[GATE:${sessionPrefix}] Checking entitlement`);

    const checkout = await getCheckout(browserSessionId);

    if (!checkout) {
      console.log(`[GATE:${sessionPrefix}] No checkout found, access denied`);
      return NextResponse.json({ hasEntitlement: false });
    }

    if (!checkout.subscriptionId) {
      console.log(`[GATE:${sessionPrefix}] No subscriptionId in record, access denied`);
      return NextResponse.json({ hasEntitlement: false });
    }

    console.log(`[GATE:${sessionPrefix}] Retrieving subscription from Stripe:`, checkout.subscriptionId);

    // Retrieve subscription from Stripe and verify status
    const subscription = await stripe.subscriptions.retrieve(checkout.subscriptionId);

    console.log(`[GATE:${sessionPrefix}] Subscription retrieved:`, {
      id: subscription.id,
      status: subscription.status,
    });

    const isActive = subscription.status === 'active' || subscription.status === 'trialing';

    if (!isActive) {
      console.log(`[GATE:${sessionPrefix}] Subscription not active/trialing, status:`, subscription.status);
      return NextResponse.json({
        hasEntitlement: false,
        status: subscription.status,
      });
    }

    console.log(`[GATE:${sessionPrefix}] Subscription active/trialing, access granted`);
    return NextResponse.json({ 
      hasEntitlement: true,
      status: subscription.status,
      sessionId: checkout.sessionId,
      subscriptionId: checkout.subscriptionId,
    });
  } catch (error: any) {
    // Get session prefix for error logging (may fail, so use try/catch)
    let sessionPrefix = 'unknown';
    try {
      const browserSessionId = await getSessionId();
      sessionPrefix = browserSessionId.substring(0, 6);
    } catch {
      // Ignore session errors in error handler
    }
    
    console.error(`[GATE:${sessionPrefix}] Error checking entitlement:`, error.message);
    
    // Handle Stripe API errors
    if (error.type === 'StripeInvalidRequestError') {
      console.log(`[GATE:${sessionPrefix}] Invalid subscription ID`);
      return NextResponse.json({
        hasEntitlement: false,
        error: 'Invalid subscription',
      });
    }

    return NextResponse.json(
      { hasEntitlement: false, error: 'Failed to check entitlement' },
      { status: 500 }
    );
  }
}
