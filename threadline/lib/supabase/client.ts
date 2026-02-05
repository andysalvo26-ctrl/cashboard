/**
 * Supabase client for browser usage
 * Use this in client components and client-side code
 */

import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../env';

// Check at runtime, not module eval time (allows graceful error in UI)
export const supabaseConfigured = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * DEV ONLY: Get safe debug info about Supabase config
 * Never logs full secrets, only first 8 chars
 */
export const getSupabaseDebugInfo = () => {
  if (process.env.NODE_ENV !== 'development') {
    return { configured: supabaseConfigured };
  }
  return {
    configured: supabaseConfigured,
    urlPrefix: SUPABASE_URL ? SUPABASE_URL.substring(0, 30) + '...' : 'NOT SET',
    keyPrefix: SUPABASE_ANON_KEY ? SUPABASE_ANON_KEY.substring(0, 8) + '...' : 'NOT SET',
  };
};

export const createClient = () => {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'Missing Supabase environment variables. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY'
    );
  }
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
};
