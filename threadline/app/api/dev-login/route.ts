/**
 * DEV-ONLY: Simple password login that bypasses Supabase
 * Only works when NODE_ENV === 'development' and DEV_LOGIN_PASSWORD is set
 */

import { NextRequest, NextResponse } from 'next/server';
import { DEV_LOGIN_PASSWORD, DEV_LOGIN_ENABLED, DEV_AUTH_COOKIE } from '@/lib/env';

export async function POST(request: NextRequest) {
  // Only available in development with password set
  if (!DEV_LOGIN_ENABLED) {
    return NextResponse.json(
      { ok: false, error: 'Dev login not available' },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const { password, redirect = '/' } = body;

    if (!password) {
      return NextResponse.json(
        { ok: false, error: 'Password required' },
        { status: 400 }
      );
    }

    if (password !== DEV_LOGIN_PASSWORD) {
      return NextResponse.json(
        { ok: false, error: 'Invalid password' },
        { status: 401 }
      );
    }

    // Success - set cookie and return redirect URL
    const response = NextResponse.json({ ok: true, redirect });
    
    response.cookies.set(DEV_AUTH_COOKIE, '1', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: false, // localhost doesn't use HTTPS
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: 'Invalid request' },
      { status: 400 }
    );
  }
}

// Logout endpoint
export async function DELETE(request: NextRequest) {
  if (!DEV_LOGIN_ENABLED) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(DEV_AUTH_COOKIE);
  return response;
}
