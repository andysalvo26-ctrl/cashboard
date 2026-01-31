import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { persistCheckout } from '@/lib/persistence';
import { getSessionId } from '@/lib/session';

export async function POST(request: Request) {
  try {
    const browserSessionId = await getSessionId();
    const sessionPrefix = browserSessionId.substring(0, 6);
    console.log(`[PERSIST-API:${sessionPrefix}] Request received`);

    const { sessionId } = await request.json();

    if (!sessionId || typeof sessionId !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'sessionId is required' },
        { status: 400 }
      );
    }

    console.log(`[PERSIST-API:${sessionPrefix}] Verifying Stripe session:`, sessionId);

    // Retrieve and verify session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    console.log(`[PERSIST-API:${sessionPrefix}] Stripe session retrieved:`, {
      id: session.id,
      payment_status: session.payment_status,
      livemode: session.livemode,
    });

    // Only persist if payment is confirmed or no payment required
    if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
      console.log(`[PERSIST-API:${sessionPrefix}] Payment not verified, payment_status:`, session.payment_status);
      return NextResponse.json({
        ok: false,
        error: `Payment not verified. Status: ${session.payment_status}`,
        payment_status: session.payment_status,
      }, { status: 400 });
    }

    // Extract subscription ID from session
    const subscriptionId = session.subscription
      ? (typeof session.subscription === 'string' ? session.subscription : session.subscription.id)
      : null;

    if (!subscriptionId) {
      console.log(`[PERSIST-API:${sessionPrefix}] No subscription ID in session`);
      return NextResponse.json({
        ok: false,
        error: 'No subscription found in checkout session',
      }, { status: 400 });
    }

    // Extract customer ID (optional)
    const customerId = session.customer
      ? (typeof session.customer === 'string' ? session.customer : session.customer.id)
      : undefined;

    console.log(`[PERSIST-API:${sessionPrefix}] Extracted:`, {
      subscriptionId,
      customerId: customerId || 'not provided',
    });

    // Retrieve subscription to get status
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    console.log(`[PERSIST-API:${sessionPrefix}] Subscription status:`, subscription.status);

    // Persist only after verification (keyed by browser session)
    await persistCheckout(browserSessionId, sessionId, subscriptionId, customerId);

    return NextResponse.json({ 
      ok: true, 
      payment_status: session.payment_status,
      subscriptionId,
      subscriptionStatus: subscription.status,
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
    
    console.error(`[PERSIST-API:${sessionPrefix}] Error:`, error.message);
    
    // Handle Stripe API errors
    if (error.type === 'StripeInvalidRequestError') {
      return NextResponse.json({
        ok: false,
        error: 'Invalid session ID',
      }, { status: 400 });
    }

    return NextResponse.json(
      { ok: false, error: 'Failed to verify checkout' },
      { status: 500 }
    );
  }
}
