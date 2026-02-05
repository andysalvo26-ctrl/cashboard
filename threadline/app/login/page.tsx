'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient, supabaseConfigured, getSupabaseDebugInfo } from '@/lib/supabase/client';
import Logo from '@/components/brand/Logo';
import { BRAND } from '@/lib/brand/brand';
import { AUTH_DEV_MODE, DEV_LOGIN_ENABLED } from '@/lib/env';

// Canonical site URL
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const IS_DEV = process.env.NODE_ENV === 'development';

// Auth dev mode - shows dev helpers when NEXT_PUBLIC_AUTH_DEV_MODE=true
const AUTH_DEV = AUTH_DEV_MODE && IS_DEV;

// Dev login - simple password login that bypasses Supabase
const USE_DEV_LOGIN = DEV_LOGIN_ENABLED && IS_DEV;

type AuthMode = 'signin' | 'signup' | 'forgot';

// Loading spinner
function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

/**
 * Check if error is a rate limit error
 */
function isRateLimitError(error: any): boolean {
  const msg = (error?.message || '').toLowerCase();
  const code = (error?.code || '').toLowerCase();
  
  return (
    code === 'over_email_send_rate_limit' ||
    code === 'too_many_requests' ||
    msg.includes('rate limit') ||
    msg.includes('too many') ||
    msg.includes('email rate limit')
  );
}

/**
 * Map Supabase errors to user-friendly messages
 * In dev mode, also logs the raw error for debugging
 */
function getErrorMessage(error: any, context?: string): string {
  const msg = (error?.message || '').toLowerCase();
  const code = error?.code || error?.status || '';
  
  // DEV: Log raw error for debugging
  if (IS_DEV) {
    console.log(`[AUTH ${context || 'ERROR'}]`, { 
      message: error?.message, 
      code: error?.code,
      status: error?.status,
      name: error?.name,
      raw: error 
    });
  }
  
  // Rate limit detection - show dev-friendly message in dev mode
  if (isRateLimitError(error)) {
    return AUTH_DEV ? BRAND.copy.rateLimitDevHint : BRAND.copy.rateLimitExceeded;
  }
  
  // Email not confirmed - Supabase returns "Invalid login credentials" for this too
  if (msg.includes('email not confirmed') || msg.includes('confirm your email')) {
    return 'Please check your email and confirm your account before signing in.';
  }
  
  if (msg.includes('invalid login credentials') || msg.includes('invalid password')) {
    return BRAND.copy.invalidCredentials;
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return BRAND.copy.userAlreadyExists;
  }
  if (msg.includes('password') && (msg.includes('8') || msg.includes('weak') || msg.includes('short'))) {
    return BRAND.copy.weakPassword;
  }
  if (msg.includes('user not found')) {
    return BRAND.copy.userNotFound;
  }
  if (msg.includes('expired') || msg.includes('invalid') && msg.includes('link')) {
    return BRAND.copy.invalidResetLink;
  }
  
  // In dev mode, show actual error; in prod, show generic message
  if (IS_DEV && error?.message) {
    return `[DEV] ${error.message}`;
  }
  
  return error?.message || 'Something went wrong. Please try again.';
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Generate a unique test email alias
  const generateTestEmail = () => {
    const baseEmail = email || 'test@example.com';
    const [localPart, domain] = baseEmail.includes('@') 
      ? baseEmail.split('@') 
      : ['test', 'example.com'];
    const cleanLocal = localPart.replace(/\+.*$/, ''); // Remove existing +suffix
    const timestamp = Date.now().toString(36).slice(-4); // Short unique suffix
    return `${cleanLocal}+test${timestamp}@${domain}`;
  };

  const handleUseTestEmail = () => {
    setEmail(generateTestEmail());
  };

  // Check for URL messages on mount
  useEffect(() => {
    const urlMessage = searchParams.get('message');
    const errorCode = searchParams.get('error_code');
    const errorDescription = searchParams.get('error_description');
    
    if (urlMessage === 'password_updated') {
      setMessage({ type: 'success', text: BRAND.copy.passwordUpdated });
    } else if (errorCode || errorDescription) {
      const desc = errorDescription?.replace(/\+/g, ' ') || '';
      if (errorCode === 'otp_expired' || desc.includes('expired')) {
        setMessage({ type: 'error', text: BRAND.copy.invalidResetLink });
      } else {
        setMessage({ type: 'error', text: desc || 'Something went wrong.' });
      }
    }
    
    // Clean URL
    if (urlMessage || errorCode || errorDescription) {
      const url = new URL(window.location.href);
      url.searchParams.delete('message');
      url.searchParams.delete('error');
      url.searchParams.delete('error_code');
      url.searchParams.delete('error_description');
      window.history.replaceState({}, '', url.pathname + (url.search || ''));
    }
  }, [searchParams]);

  // DEV LOGIN: Simple password login that bypasses Supabase
  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const redirectTo = searchParams.get('redirect') || '/';
      const res = await fetch('/api/dev-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, redirect: redirectTo }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Invalid password' });
        setLoading(false);
        return;
      }

      // Success - redirect
      window.location.href = data.redirect || '/';
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Login failed' });
      setLoading(false);
    }
  };

  // DEV LOGIN UI: Show simple password form
  if (USE_DEV_LOGIN) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
        <div className="max-w-md w-full space-y-8 p-8 rounded-xl" style={{ background: 'var(--panel)', boxShadow: '0 4px 6px rgba(0,0,0,0.07)' }}>
          {/* Dev Mode Banner */}
          <div className="rounded-lg px-3 py-2 text-xs text-center" style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.2)' }}>
            🔑 DEV LOGIN MODE — No Supabase, password only
          </div>

          <div className="flex justify-center">
            <Logo size="lg" />
          </div>

          <div className="text-center">
            <h2 className="text-3xl font-medium" style={{ color: 'var(--text)' }}>Dev Login</h2>
            <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>Enter DEV_LOGIN_PASSWORD</p>
          </div>

          <form className="space-y-4" onSubmit={handleDevLogin}>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Dev password"
              disabled={loading}
              className="appearance-none rounded-lg block w-full px-4 py-3 text-sm transition-all duration-150 focus:outline-none focus:ring-2"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', '--tw-ring-color': 'var(--accent)' } as any}
            />

            {message && (
              <div className="rounded-lg p-4" style={{ background: message.type === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.1)', color: message.type === 'error' ? '#ef4444' : '#22c55e' }}>
                <p className="text-sm">{message.text}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !password}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium rounded-lg transition-all duration-150 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              {loading && <Spinner />}
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs mt-8" style={{ color: 'var(--muted)' }}>
          DEV MODE: Set DEV_LOGIN_PASSWORD in .env.local
        </p>
      </div>
    );
  }

  // Show setup instructions if Supabase not configured
  if (!supabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
        <div className="max-w-md w-full space-y-6 text-center p-8 rounded-xl" style={{ background: 'var(--panel)', boxShadow: '0 4px 6px rgba(0,0,0,0.07)' }}>
          <Logo size="lg" />
          <h2 className="text-2xl font-medium" style={{ color: 'var(--text)' }}>{BRAND.copy.setupRequired}</h2>
          <div className="rounded-lg p-4 text-left" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
            <p className="text-sm mb-2" style={{ color: 'var(--muted)' }}>{BRAND.copy.setupInstructions}</p>
            <p className="text-xs font-mono" style={{ color: 'var(--muted)' }}>
              Add to threadline/.env.local:<br/>
              NEXT_PUBLIC_SUPABASE_URL=...<br/>
              NEXT_PUBLIC_SUPABASE_ANON_KEY=...
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (IS_DEV) {
      const debugInfo = getSupabaseDebugInfo();
      console.log('[AUTH SIGNIN] Attempting sign in...', { email, ...debugInfo });
    }

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        if (IS_DEV) {
          console.log('[AUTH SIGNIN] Error:', { 
            message: error.message, 
            status: error.status,
            code: (error as any).code 
          });
        }
        
        // Check if this might be an email confirmation issue
        // Supabase returns "Invalid login credentials" for unconfirmed emails too
        if (error.message?.toLowerCase().includes('invalid login credentials')) {
          // Could be wrong password OR unconfirmed email
          // Show a hint that helps both cases
          setMessage({ 
            type: 'error', 
            text: 'Invalid email or password. If you just signed up, please check your email for a confirmation link.' 
          });
        } else {
          setMessage({ type: 'error', text: getErrorMessage(error, 'SIGNIN') });
        }
        setLoading(false);
        return;
      }

      if (IS_DEV) {
        console.log('[AUTH SIGNIN] Success:', { 
          userId: data.user?.id, 
          email: data.user?.email,
          emailConfirmedAt: data.user?.email_confirmed_at,
          session: !!data.session,
          accessToken: data.session?.access_token?.substring(0, 20) + '...',
        });
        
        // Check what cookies exist after sign-in
        console.log('[AUTH SIGNIN] Cookies after sign-in:', document.cookie);
      }

      // Success - give cookies time to propagate, then redirect
      const redirectTo = searchParams.get('redirect') || '/';
      
      // Use replace instead of push to avoid back-button issues
      // and add a small delay to ensure cookies are set
      await new Promise(resolve => setTimeout(resolve, 100));
      router.refresh();
      window.location.href = redirectTo;
    } catch (error: any) {
      setMessage({ type: 'error', text: getErrorMessage(error, 'SIGNIN') });
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    // Validate passwords match
    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: BRAND.copy.passwordMismatch });
      setLoading(false);
      return;
    }

    // Validate password length
    if (password.length < 8) {
      setMessage({ type: 'error', text: BRAND.copy.weakPassword });
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${SITE_URL}/auth/callback`,
        },
      });

      if (error) {
        setMessage({ type: 'error', text: getErrorMessage(error, 'SIGNUP') });
        setLoading(false);
        return;
      }

      // Check if email confirmation is required
      // Supabase returns user but with identities: [] if email confirmation is pending
      const needsEmailConfirmation = data.user && 
        (!data.user.identities || data.user.identities.length === 0 || 
         data.user.email_confirmed_at === null);

      if (IS_DEV) {
        console.log('[AUTH SIGNUP] Result:', {
          userId: data.user?.id,
          email: data.user?.email,
          emailConfirmedAt: data.user?.email_confirmed_at,
          identities: data.user?.identities?.length,
          needsEmailConfirmation,
        });
      }

      if (needsEmailConfirmation) {
        // Email confirmation required - don't try to sign in
        setMessage({ 
          type: 'success', 
          text: 'Account created! Please check your email and click the confirmation link to sign in.' 
        });
        setMode('signin');
        setLoading(false);
        return;
      }

      // No email confirmation required - try auto sign-in
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        if (IS_DEV) {
          console.log('[AUTH SIGNUP] Auto sign-in failed:', signInError);
        }
        // If auto sign-in fails, show success and let user sign in manually
        setMessage({ type: 'success', text: BRAND.copy.accountCreated });
        setMode('signin');
        setLoading(false);
        return;
      }

      // Redirect to app - use hard navigation to ensure cookies are sent
      const redirectTo = searchParams.get('redirect') || '/';
      await new Promise(resolve => setTimeout(resolve, 100));
      window.location.href = redirectTo;
    } catch (error: any) {
      setMessage({ type: 'error', text: getErrorMessage(error, 'SIGNUP') });
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${SITE_URL}/auth/update-password`,
      });

      if (error) {
        setMessage({ type: 'error', text: getErrorMessage(error) });
        setLoading(false);
        return;
      }

      setMessage({ type: 'success', text: BRAND.copy.passwordResetSent });
    } catch (error: any) {
      setMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    setMessage(null);
    setPassword('');
    setConfirmPassword('');
  };

  // Get current mode config
  const config = {
    signin: {
      title: BRAND.copy.signInTitle,
      subtitle: BRAND.copy.signInSubtitle,
      cta: BRAND.copy.signInCTA,
      onSubmit: handleSignIn,
    },
    signup: {
      title: BRAND.copy.signUpTitle,
      subtitle: BRAND.copy.signUpSubtitle,
      cta: BRAND.copy.signUpCTA,
      onSubmit: handleSignUp,
    },
    forgot: {
      title: BRAND.copy.forgotPasswordTitle,
      subtitle: BRAND.copy.forgotPasswordSubtitle,
      cta: BRAND.copy.forgotPasswordCTA,
      onSubmit: handleForgotPassword,
    },
  }[mode];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
      {/* Card */}
      <div className="max-w-md w-full space-y-8 p-8 rounded-xl" style={{ background: 'var(--panel)', boxShadow: '0 4px 6px rgba(0,0,0,0.07)' }}>
        {/* Dev Mode Banner */}
        {AUTH_DEV && (
          <div className="rounded-lg px-3 py-2 text-xs text-center" style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
            🛠 DEV AUTH MODE — Email confirmations may be bypassed
          </div>
        )}

        {/* Logo */}
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>

        {/* Header */}
        <div className="text-center">
          <h2 className="text-3xl font-medium" style={{ color: 'var(--text)' }}>{config.title}</h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>{config.subtitle}</p>
        </div>

        {/* Form */}
        <form className="space-y-4" onSubmit={config.onSubmit}>
          {/* Email */}
          <div className="relative">
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              disabled={loading}
              className="appearance-none rounded-lg block w-full px-4 py-3 text-sm transition-all duration-150 focus:outline-none focus:ring-2"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', '--tw-ring-color': 'var(--accent)' } as any}
            />
            {/* Dev: Test alias button */}
            {AUTH_DEV && (
              <button
                type="button"
                onClick={handleUseTestEmail}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-[10px] rounded font-medium transition-opacity hover:opacity-80"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                title="Generate unique test email alias"
              >
                +test
              </button>
            )}
          </div>

          {/* Password (not for forgot mode) */}
          {mode !== 'forgot' && (
            <input
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              disabled={loading}
              className="appearance-none rounded-lg block w-full px-4 py-3 text-sm transition-all duration-150 focus:outline-none focus:ring-2"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', '--tw-ring-color': 'var(--accent)' } as any}
            />
          )}

          {/* Confirm Password (signup only) */}
          {mode === 'signup' && (
            <input
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password"
              disabled={loading}
              className="appearance-none rounded-lg block w-full px-4 py-3 text-sm transition-all duration-150 focus:outline-none focus:ring-2"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', '--tw-ring-color': 'var(--accent)' } as any}
            />
          )}

          {/* Message */}
          {message && (
            <div className="rounded-lg p-4" style={{ background: message.type === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.1)', color: message.type === 'error' ? '#ef4444' : '#22c55e' }}>
              <p className="text-sm">{message.text}</p>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || !email || (mode !== 'forgot' && !password)}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium rounded-lg transition-all duration-150 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {loading && <Spinner />}
            {loading ? 'Please wait...' : config.cta}
          </button>
        </form>

        {/* Links */}
        <div className="space-y-2 text-center text-sm" style={{ color: 'var(--muted)' }}>
          {mode === 'signin' && (
            <>
              <button onClick={() => switchMode('forgot')} className="hover:underline block w-full">
                {BRAND.copy.forgotPasswordLink}
              </button>
              <button onClick={() => switchMode('signup')} className="hover:underline block w-full">
                {BRAND.copy.signUpLink}
              </button>
            </>
          )}
          {mode === 'signup' && (
            <button onClick={() => switchMode('signin')} className="hover:underline">
              Already have an account? {BRAND.copy.signInLink}
            </button>
          )}
          {mode === 'forgot' && (
            <button onClick={() => switchMode('signin')} className="hover:underline">
              {BRAND.copy.backToSignIn}
            </button>
          )}
        </div>
      </div>

      {/* Footer */}
      <p className="text-center text-xs mt-8" style={{ color: 'var(--muted)' }}>
        {BRAND.copy.loginFooter}
      </p>

      {/* DEV ONLY: Debug info */}
      {IS_DEV && (
        <div className="mt-4 text-xs font-mono p-3 rounded-lg max-w-md w-full" style={{ background: 'var(--panel)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
          <p className="font-bold mb-1">DEV DEBUG</p>
          <p>Supabase: {supabaseConfigured ? '✅ Configured' : '❌ Not configured'}</p>
          {supabaseConfigured && (
            <>
              <p>URL: {getSupabaseDebugInfo().urlPrefix}</p>
              <p>Key: {getSupabaseDebugInfo().keyPrefix}</p>
            </>
          )}
          <p className="mt-1 text-[10px]">Check browser console for auth logs</p>
        </div>
      )}
    </div>
  );
}
