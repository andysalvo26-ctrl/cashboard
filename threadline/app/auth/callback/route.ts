import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const redirectTo = requestUrl.searchParams.get('redirect') || '/';
  
  // Check for error params (Supabase sends these when auth fails)
  const error = requestUrl.searchParams.get('error');
  const errorCode = requestUrl.searchParams.get('error_code');
  const errorDescription = requestUrl.searchParams.get('error_description');
  
  // If there's an error, redirect to login with error params
  if (error || errorCode) {
    const loginUrl = new URL('/login', requestUrl.origin);
    if (redirectTo && redirectTo !== '/') {
      loginUrl.searchParams.set('redirect', redirectTo);
    }
    if (error) loginUrl.searchParams.set('error', error);
    if (errorCode) loginUrl.searchParams.set('error_code', errorCode);
    if (errorDescription) loginUrl.searchParams.set('error_description', errorDescription);
    return NextResponse.redirect(loginUrl);
  }

  // Exchange code for session
  if (code) {
    try {
      const supabase = await createClient();
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      
      if (exchangeError) {
        console.error('[AUTH CALLBACK] Error exchanging code:', exchangeError.message);
        const loginUrl = new URL('/login', requestUrl.origin);
        if (redirectTo && redirectTo !== '/') {
          loginUrl.searchParams.set('redirect', redirectTo);
        }
        loginUrl.searchParams.set('error', 'auth_error');
        loginUrl.searchParams.set('error_code', 'exchange_failed');
        loginUrl.searchParams.set('error_description', exchangeError.message);
        return NextResponse.redirect(loginUrl);
      }
    } catch (err: any) {
      console.error('[AUTH CALLBACK] Exception:', err.message);
      const loginUrl = new URL('/login', requestUrl.origin);
      loginUrl.searchParams.set('error', 'auth_error');
      loginUrl.searchParams.set('error_code', 'exception');
      loginUrl.searchParams.set('error_description', 'Authentication failed');
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.redirect(new URL(redirectTo, requestUrl.origin));
}
