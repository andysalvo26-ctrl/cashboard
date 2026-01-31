import { NextResponse } from 'next/server';

export async function GET() {
  // Only allow in development
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    NODE_ENV: process.env.NODE_ENV,
    hasStripeSecretKey: !!process.env.STRIPE_SECRET_KEY,
    stripeSecretKeyPrefix: process.env.STRIPE_SECRET_KEY
      ? process.env.STRIPE_SECRET_KEY.substring(0, 8)
      : null,
    hasConnectClientId: !!process.env.STRIPE_CLIENT_ID,
    connectClientIdValue: process.env.STRIPE_CLIENT_ID || null,
    hasStripeConnectClientId: !!process.env.STRIPE_CONNECT_CLIENT_ID,
    stripeConnectClientIdValue: process.env.STRIPE_CONNECT_CLIENT_ID || null,
    hasWebhookSecret: !!process.env.STRIPE_WEBHOOK_SECRET,
    hasDatabaseUrl: !!process.env.DATABASE_URL,
    databaseUrlValue: process.env.DATABASE_URL || null,
  });
}
