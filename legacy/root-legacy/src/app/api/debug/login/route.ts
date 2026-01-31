import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';

export async function GET() {
  // Only allow in development
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404 }
    );
  }

  const email = 'dev@local.test';
  
  // Find or create user
  let user = await db.user.findUnique({
    where: { email },
  });

  if (!user) {
    // Create new user with dummy Stripe IDs for testing
    const token = `token_${Date.now()}_${Math.random().toString(36).substr(2, 32)}`;
    user = await db.user.create({
      data: {
        email,
        stripeCustomerId: `cus_test_${Date.now()}`,
        stripeSubscriptionId: `sub_test_${Date.now()}`,
        sessionToken: token,
        isSubscribed: true,
      },
    });
  } else {
    // Update existing user - generate new token and ensure subscribed
    const token = `token_${Date.now()}_${Math.random().toString(36).substr(2, 32)}`;
    user = await db.user.update({
      where: { id: user.id },
      data: {
        sessionToken: token,
        isSubscribed: true,
      },
    });
  }

  // Set cookie
  const cookieStore = cookies();
  cookieStore.set('cashboard_session', user.sessionToken!, {
    httpOnly: true,
    secure: false, // Dev only
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // 1 year
  });

  return NextResponse.json({ ok: true });
}
