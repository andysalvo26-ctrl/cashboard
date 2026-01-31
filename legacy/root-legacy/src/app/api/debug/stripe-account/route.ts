import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';

export async function GET() {
  // Only allow in development
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404 }
    );
  }

  try {
    // Retrieve the account associated with the API key
    const account = await stripe.accounts.retrieve();

    // Determine if live mode: account.livemode is boolean, or check if secret key starts with sk_live_
    const isLive = account.livemode === true || (process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_') ?? false);

    return NextResponse.json({
      accountId: account.id,
      isLive: isLive,
      email: account.email || null,
      country: account.country || null,
      connectClientId: process.env.STRIPE_CLIENT_ID || null,
    });
  } catch (error: any) {
    return NextResponse.json(
      { 
        error: 'Failed to retrieve Stripe account',
        message: error.message,
        type: error.type,
      },
      { status: 500 }
    );
  }
}
