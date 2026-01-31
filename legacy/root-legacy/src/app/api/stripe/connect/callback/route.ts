import { NextResponse } from 'next/server';
import { requireUser, getSessionToken } from '@/lib/auth';
import { updateUser } from '@/lib/devStore';

const APP_URL = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function GET(request: Request) {
  const startTime = Date.now();
  
  // Dev-only logging
  if (process.env.NODE_ENV === 'development') {
    console.log('[TRACE] CONNECT_CALLBACK - START', new Date().toISOString());
  }

  const user = await requireUser();

  if (!user) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - no user found, redirecting to /app');
    }
    return NextResponse.redirect(`${APP_URL}/app`);
  }

  if (process.env.NODE_ENV === 'development') {
    console.log('[TRACE] CONNECT_CALLBACK - user found:', { id: user.id, email: user.email });
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  // Dev-only logging of query params
  if (process.env.NODE_ENV === 'development') {
    console.log('[TRACE] CONNECT_CALLBACK - query params:', {
      code: code ? code.substring(0, 20) + '...' : null,
      state: state || null,
      error: error || null,
      error_description: errorDescription || null,
    });
  }

  const token = getSessionToken();
  if (process.env.NODE_ENV === 'development') {
    console.log('[TRACE] CONNECT_CALLBACK - token from cookie present?', !!token);
    if (token) {
      console.log('[TRACE] CONNECT_CALLBACK - token prefix:', token.substring(0, 8));
    }
    console.log('[TRACE] CONNECT_CALLBACK - user.id:', user.id);
  }

  if (error) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - Stripe returned error:', error, errorDescription);
    }
    return NextResponse.redirect(`${APP_URL}/app/connect?error=${encodeURIComponent(error)}`);
  }

  if (!code) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - no code parameter');
    }
    return NextResponse.redirect(`${APP_URL}/app/connect?error=no_code`);
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - STRIPE_SECRET_KEY not configured');
    }
    return NextResponse.redirect(`${APP_URL}/app/connect?error=config_error`);
  }

  try {
    // Exchange authorization code for access token
    // Uses platform secret key (STRIPE_SECRET_KEY) as client_secret
    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      client_secret: process.env.STRIPE_SECRET_KEY,
      code,
    });

    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - exchanging code for token at https://connect.stripe.com/oauth/token');
      console.log('[TRACE] CONNECT_CALLBACK - using secret key prefix:', process.env.STRIPE_SECRET_KEY.substring(0, 8));
    }

    const response = await fetch('https://connect.stripe.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      if (process.env.NODE_ENV === 'development') {
        console.error('[TRACE] CONNECT_CALLBACK - token exchange failed:', response.status, errorText);
      }
      throw new Error(`Failed to exchange code for token: ${response.status}`);
    }

    const data = await response.json();
    const stripeAccountId = data.stripe_user_id;

    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - token exchange response:', {
        stripe_user_id: stripeAccountId || null,
        stripe_publishable_key: data.stripe_publishable_key ? data.stripe_publishable_key.substring(0, 20) + '...' : null,
        scope: data.scope || null,
      });
    }

    if (!stripeAccountId) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[TRACE] CONNECT_CALLBACK - no stripe_user_id in response');
      }
      return NextResponse.redirect(`${APP_URL}/app/connect?error=no_account_id`);
    }

    // Persist stripeAccountId to current user by session token (NOT by email)
    if (!token) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[TRACE] CONNECT_CALLBACK - no token available for update');
      }
      return NextResponse.redirect(`${APP_URL}/app/connect?error=no_session`);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - updating user with stripeAccountId:', stripeAccountId);
    }

    const updatedUser = await updateUser(token, { stripeAccountId });

    if (!updatedUser) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[TRACE] CONNECT_CALLBACK - updateUser returned null');
      }
      return NextResponse.redirect(`${APP_URL}/app/connect?error=update_failed`);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('[TRACE] CONNECT_CALLBACK - user updated successfully:', {
        id: updatedUser.id,
        stripeAccountId: updatedUser.stripeAccountId,
      });
      console.log('[TRACE] CONNECT_CALLBACK - END (success)', Date.now() - startTime, 'ms');
    }

    // Redirect to connect page with success indicator
    return NextResponse.redirect(`${APP_URL}/app/connect?connected=1`);
  } catch (error: any) {
    if (process.env.NODE_ENV === 'development') {
      console.error('[TRACE] CONNECT_CALLBACK - ERROR:', error);
      console.error('[TRACE] CONNECT_CALLBACK - END (error)', Date.now() - startTime, 'ms');
    }
    console.error('Connect callback error:', error);
    return NextResponse.redirect(`${APP_URL}/app/connect?error=callback_failed`);
  }
}
