/**
 * Supabase client for server usage
 * Use this in Server Components, Server Actions, and API routes
 */

import { createServerClient, createClient as createSupabaseClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SUPABASE_URL, SUPABASE_ANON_KEY, AUTH_BYPASS, SUPABASE_SERVICE_ROLE_KEY, DEV_LOGIN_ENABLED, DEV_AUTH_COOKIE } from '../env';

// Check at runtime, not module eval time (allows graceful error in UI)
export const supabaseConfigured = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Check if dev login cookie is present (server-side)
 */
async function hasDevAuthCookie(): Promise<boolean> {
  if (!DEV_LOGIN_ENABLED) return false;
  try {
    const cookieStore = await cookies();
    return cookieStore.get(DEV_AUTH_COOKIE)?.value === '1';
  } catch {
    return false;
  }
}

export const createClient = async () => {
  if (!SUPABASE_URL) {
    throw new Error(
      'Missing Supabase environment variables. Please set NEXT_PUBLIC_SUPABASE_URL'
    );
  }

  // AUTH BYPASS or DEV LOGIN: Use service role key to bypass RLS in development
  const useServiceRole = AUTH_BYPASS || await hasDevAuthCookie();
  
  if (useServiceRole) {
    if (!SUPABASE_SERVICE_ROLE_KEY) {
      console.error('[SUPABASE] Dev mode requires SUPABASE_SERVICE_ROLE_KEY to bypass RLS');
      throw new Error(
        'Dev mode requires SUPABASE_SERVICE_ROLE_KEY to be set in .env.local'
      );
    }
    // Use createClient from @supabase/supabase-js for service role access
    const { createClient: createJsClient } = await import('@supabase/supabase-js');
    return createJsClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  }

  if (!SUPABASE_ANON_KEY) {
    throw new Error(
      'Missing Supabase environment variables. Please set NEXT_PUBLIC_SUPABASE_ANON_KEY'
    );
  }

  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // The `setAll` method was called from a Server Component.
          // This can be ignored if you have middleware refreshing
          // user sessions.
        }
      },
    },
  });
};
