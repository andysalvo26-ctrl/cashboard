import { NextResponse } from 'next/server';
import { requireUser, getSessionToken } from '@/lib/auth';

export async function GET() {
  const startTime = Date.now();
  console.log('[TRACE] /api/me - START', new Date().toISOString());

  const token = getSessionToken();
  const tokenPresent = !!token;
  const tokenPrefix = token ? token.substring(0, 8) : 'N/A';
  const tokenLength = token ? token.length : 0;
  
  console.log('[TRACE] /api/me - token present?', tokenPresent);
  console.log('[TRACE] /api/me - token prefix:', tokenPrefix);
  console.log('[TRACE] /api/me - token length:', tokenLength);
  if (token) {
    console.log('[TRACE] /api/me - full token:', token);
  }
  
  console.log('[TRACE] /api/me - calling getUserByToken...');
  const user = await requireUser();
  const userFound = !!user;
  
  console.log('[TRACE] /api/me - user found?', userFound);
  
  if (user) {
    console.log('[TRACE] /api/me - user.id:', user.id);
    console.log('[TRACE] /api/me - user fields:', {
      id: user.id,
      email: user.email,
      stripeCustomerId: user.stripeCustomerId,
      stripeSubscriptionId: user.stripeSubscriptionId,
      isSubscribed: user.isSubscribed,
      stripeAccountId: user.stripeAccountId,
    });
  } else {
    console.log('[TRACE] /api/me - DB lookup returned null/undefined');
  }

  console.log('[TRACE] /api/me - END', Date.now() - startTime, 'ms');

  if (!user) {
    return NextResponse.json({
      email: undefined,
      isSubscribed: false,
      hasConnectedStripe: false,
    });
  }

  return NextResponse.json({
    email: user.email,
    isSubscribed: user.isSubscribed,
    hasConnectedStripe: !!user.stripeAccountId,
    stripeCustomerId: user.stripeCustomerId,
    stripeSubscriptionId: user.stripeSubscriptionId,
    stripeAccountId: user.stripeAccountId,
  });
}
