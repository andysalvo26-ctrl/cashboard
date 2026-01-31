import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { APP_URL } from '@/lib/env';
import { getSessionId } from '@/lib/session';

export async function POST() {
  let sessionPrefix = 'unknown';
  
  try {
    // Ensure session cookie exists before checkout
    const browserSessionId = await getSessionId();
    sessionPrefix = browserSessionId.substring(0, 6);
    console.log(`[CHECKOUT:${sessionPrefix}] Creating Stripe Checkout Session`);
    
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [
        {
          price: process.env.STRIPE_PRICE_ID!,
          quantity: 1,
        },
      ],
      success_url: `${APP_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${APP_URL}/`,
    });

    console.log(`[CHECKOUT:${sessionPrefix}] Stripe session created:`, {
      id: session.id,
      url: session.url ? 'present' : 'missing',
    });

    if (!session.url) {
      console.error(`[CHECKOUT:${sessionPrefix}] Session created but URL is missing`);
      return NextResponse.json(
        { ok: false, error: 'Failed to generate checkout URL' },
        { status: 500 }
      );
    }

    console.log(`[CHECKOUT:${sessionPrefix}] Returning success JSON`);
    return NextResponse.json({ ok: true, url: session.url });
  } catch (error: any) {
    console.error(`[CHECKOUT:${sessionPrefix}] Error creating session:`, error.message);
    console.log(`[CHECKOUT:${sessionPrefix}] Returning error JSON`);
    return NextResponse.json(
      { ok: false, error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
