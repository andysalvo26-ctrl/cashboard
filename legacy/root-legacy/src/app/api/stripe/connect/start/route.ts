import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';

const APP_URL = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function GET() {
  const user = await requireUser();

  if (!user) {
    return NextResponse.redirect(`${APP_URL}/app`);
  }

  if (!process.env.STRIPE_CLIENT_ID) {
    return NextResponse.json(
      { error: 'STRIPE_CLIENT_ID is not configured' },
      { status: 500 }
    );
  }

  const clientId = process.env.STRIPE_CLIENT_ID;
  const redirectUri = `${APP_URL}/api/stripe/connect/callback`;

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope: 'read_only',
    redirect_uri: redirectUri,
  });

  const authorizeUrl = `https://connect.stripe.com/oauth/authorize?${params.toString()}`;

  // Dev-only debug logging
  if (process.env.NODE_ENV === 'development') {
    console.log('CONNECT_START client_id', clientId);
    console.log('CONNECT_START secret_key_prefix', process.env.STRIPE_SECRET_KEY
      ? process.env.STRIPE_SECRET_KEY.substring(0, 8)
      : 'NOT_SET');
    console.log('CONNECT_START redirect_uri', redirectUri);
    console.log('CONNECT_START final_url', authorizeUrl);
  }
  
  return NextResponse.redirect(authorizeUrl);
}
