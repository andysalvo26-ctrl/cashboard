import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getEntitlement } from '@/lib/entitlement';
import { getSessionId } from '@/lib/session';

export async function GET() {
  try {
    const browserSessionId = await getSessionId();
    const sessionPrefix = browserSessionId.substring(0, 6);
    console.log(`[ENTITLEMENT-API:${sessionPrefix}] Checking entitlement`);

    const entitlement = await getEntitlement(browserSessionId);

    if (!entitlement) {
      console.log(`[ENTITLEMENT-API:${sessionPrefix}] No entitlement found`);
      return NextResponse.json({ hasEntitlement: false });
    }

    if (!entitlement.subscriptionId) {
      console.log(`[ENTITLEMENT-API:${sessionPrefix}] No subscriptionId in record`);
      return NextResponse.json({ hasEntitlement: false });
    }

    console.log(`[ENTITLEMENT-API:${sessionPrefix}] Retrieving subscription from Stripe:`, entitlement.subscriptionId);

    // Retrieve subscription from Stripe and verify status
    const subscription = await stripe.subscriptions.retrieve(entitlement.subscriptionId);

    console.log(`[ENTITLEMENT-API:${sessionPrefix}] Subscription retrieved:`, {
      id: subscription.id,
      status: subscription.status,
    });

    const isActive = subscription.status === 'active' || subscription.status === 'trialing';

    if (!isActive) {
      console.log(`[ENTITLEMENT-API:${sessionPrefix}] Subscription not active/trialing, status:`, subscription.status);
      return NextResponse.json({
        hasEntitlement: false,
        status: subscription.status,
      });
    }

    console.log(`[ENTITLEMENT-API:${sessionPrefix}] Subscription active/trialing, access granted`);
    return NextResponse.json({ 
      hasEntitlement: true,
      status: subscription.status,
      subscriptionId: entitlement.subscriptionId,
    });
  } catch (error: any) {
    console.error(`[ENTITLEMENT-API] Error checking entitlement:`, error.message);
    
    // Handle Stripe API errors
    if (error.type === 'StripeInvalidRequestError') {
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
