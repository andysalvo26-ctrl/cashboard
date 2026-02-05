'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient, supabaseConfigured } from '@/lib/supabase/client';
import Logo from '@/components/brand/Logo';
import { BRAND } from '@/lib/brand/brand';

// Loading spinner
function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [hasSession, setHasSession] = useState(false);

  // Check if user has a valid session (from reset link)
  useEffect(() => {
    const checkSession = async () => {
      if (!supabaseConfigured) {
        setChecking(false);
        return;
      }

      try {
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session) {
          setHasSession(true);
        } else {
          // No session - redirect to login with error
          router.push('/login?error_code=invalid_link&error_description=Reset+link+is+invalid+or+expired');
          return;
        }
      } catch (error) {
        console.error('[UPDATE-PASSWORD] Error checking session:', error);
      } finally {
        setChecking(false);
      }
    };

    checkSession();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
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
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('same') || msg.includes('different')) {
          setMessage({ type: 'error', text: 'New password must be different from your old password.' });
        } else {
          setMessage({ type: 'error', text: error.message });
        }
        setLoading(false);
        return;
      }

      // Success - sign out and redirect to login
      await supabase.auth.signOut();
      router.push('/login?message=password_updated');
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message || 'Something went wrong.' });
      setLoading(false);
    }
  };

  // Show loading while checking session
  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="text-center">
          <Spinner />
          <p className="mt-4 text-sm" style={{ color: 'var(--muted)' }}>Verifying...</p>
        </div>
      </div>
    );
  }

  // Show error if Supabase not configured
  if (!supabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
        <div className="max-w-md w-full text-center p-8 rounded-xl" style={{ background: 'var(--panel)' }}>
          <Logo size="lg" />
          <h2 className="mt-6 text-xl font-medium" style={{ color: 'var(--text)' }}>Configuration required</h2>
        </div>
      </div>
    );
  }

  // Show error if no session
  if (!hasSession) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
        <div className="max-w-md w-full text-center p-8 rounded-xl" style={{ background: 'var(--panel)' }}>
          <Logo size="lg" />
          <h2 className="mt-6 text-xl font-medium" style={{ color: 'var(--text)' }}>Invalid reset link</h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>This link is invalid or has expired.</p>
          <button
            onClick={() => router.push('/login')}
            className="mt-6 px-6 py-2 rounded-lg text-sm font-medium"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
      {/* Card */}
      <div className="max-w-md w-full space-y-8 p-8 rounded-xl" style={{ background: 'var(--panel)', boxShadow: '0 4px 6px rgba(0,0,0,0.07)' }}>
        {/* Logo */}
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>

        {/* Header */}
        <div className="text-center">
          <h2 className="text-3xl font-medium" style={{ color: 'var(--text)' }}>
            {BRAND.copy.updatePasswordTitle}
          </h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
            {BRAND.copy.updatePasswordSubtitle}
          </p>
        </div>

        {/* Form */}
        <form className="space-y-4" onSubmit={handleSubmit}>
          <input
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            disabled={loading}
            className="appearance-none rounded-lg block w-full px-4 py-3 text-sm transition-all duration-150 focus:outline-none focus:ring-2"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)', '--tw-ring-color': 'var(--accent)' } as any}
          />

          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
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
            disabled={loading || !password || !confirmPassword}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium rounded-lg transition-all duration-150 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {loading && <Spinner />}
            {loading ? 'Updating...' : BRAND.copy.updatePasswordCTA}
          </button>
        </form>
      </div>

      {/* Footer */}
      <p className="text-center text-xs mt-8" style={{ color: 'var(--muted)' }}>
        {BRAND.copy.loginFooter}
      </p>
    </div>
  );
}
