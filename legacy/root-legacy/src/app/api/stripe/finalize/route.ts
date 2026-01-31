import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { stripe } from '@/lib/stripe';
import { createOrUpdateUserFromCheckout } from '@/lib/devStore';

export async function POST(request: Request) {
  const startTime = Date.now();
  console.log('[TRACE] finalize - START', new Date().toISOString());

  try {
    const { sessionId } = await request.json();

    console.log('[TRACE] finalize - session_id received?', !!sessionId);
    if (sessionId) {
      console.log('[TRACE] finalize - session_id:', sessionId);
    }

    if (!sessionId) {
      console.log('[TRACE] finalize - END (no sessionId)', Date.now() - startTime, 'ms');
      return NextResponse.json(
        { error: 'sessionId is required' },
        { status: 400 }
      );
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    
    console.log('[TRACE] finalize - Stripe session.payment_status:', session.payment_status);
    console.log('[TRACE] finalize - Stripe session.status:', session.status);
    console.log('[TRACE] finalize - Stripe session.mode:', session.mode);

    if (!session.customer) {
      console.log('[TRACE] finalize - END (no customer)', Date.now() - startTime, 'ms');
      return NextResponse.json(
        { error: 'Invalid checkout session' },
        { status: 400 }
      );
    }

    const customerId = typeof session.customer === 'string'
      ? session.customer
      : session.customer.id;

    const subscriptionId = session.subscription
      ? (typeof session.subscription === 'string' ? session.subscription : session.subscription.id)
      : null;

    console.log('[TRACE] finalize - customerId:', customerId);
    console.log('[TRACE] finalize - subscriptionId:', subscriptionId);

    if (!subscriptionId) {
      console.log('[TRACE] finalize - END (no subscriptionId)', Date.now() - startTime, 'ms');
      return NextResponse.json(
        { error: 'No subscription found in session' },
        { status: 400 }
      );
    }

    // Verify payment status
    if (session.payment_status !== 'paid') {
      console.log('[TRACE] finalize - payment_status not paid:', session.payment_status);
      console.log('[TRACE] finalize - END (payment not paid)', Date.now() - startTime, 'ms');
      return NextResponse.json(
        { ok: false, status: 'pending', error: 'Payment not yet completed' },
        { status: 202 } // Accepted but not completed
      );
    }

    // Retrieve subscription from Stripe to verify status
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    console.log('[TRACE] finalize - subscription.status:', subscription.status);
    
    // Only set isSubscribed:true if subscription is active or trialing
    const isActive = subscription.status === 'active' || subscription.status === 'trialing';
    
    if (!isActive) {
      console.log('[TRACE] finalize - subscription not active/trialing:', subscription.status);
      console.log('[TRACE] finalize - END (subscription not active)', Date.now() - startTime, 'ms');
      return NextResponse.json(
        { ok: false, status: 'pending', error: `Subscription status: ${subscription.status}` },
        { status: 202 }
      );
    }

    const email = session.customer_details?.email || session.customer_email || undefined;
    console.log('[TRACE] finalize - email:', email);

    // Create or update user and get session token
    console.log('[TRACE] finalize - calling createOrUpdateUserFromCheckout...');
    const { user, token } = await createOrUpdateUserFromCheckout(
      customerId,
      subscriptionId,
      email
    );

    console.log('[TRACE] finalize - user.id:', user.id);
    console.log('[TRACE] finalize - user.isSubscribed:', user.isSubscribed);
    console.log('[TRACE] finalize - user.stripeCustomerId:', user.stripeCustomerId);
    const tokenPrefix = token.substring(0, 8);
    console.log('[TRACE] finalize - token/cookie set (prefix):', tokenPrefix);
    console.log('[TRACE] finalize - full token length:', token.length);

    const cookieStore = cookies();
    cookieStore.set('cashboard_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365, // 1 year
    });

    console.log('[TRACE] finalize - cookie set successfully');
    console.log('[TRACE] finalize - END (success)', Date.now() - startTime, 'ms');

    return NextResponse.json({ ok: true, status: 'confirmed' });
  } catch (error) {
    console.error('[TRACE] finalize - ERROR:', error);
    console.error('[TRACE] finalize - END (error)', Date.now() - startTime, 'ms');
    console.error('Finalize error:', error);
    return NextResponse.json(
      { error: 'Failed to finalize checkout' },
      { status: 500 }
    );
  }
}
