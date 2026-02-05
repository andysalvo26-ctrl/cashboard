/**
 * Auth helper for API routes
 * Use this to get the current authenticated user in API route handlers
 */

import { createClient } from './server';
import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { AUTH_BYPASS, DEV_USER_ID, DEV_LOGIN_ENABLED, DEV_AUTH_COOKIE } from '../env';

export interface AuthUser {
  id: string;
  email?: string;
}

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

/**
 * Get the current authenticated user from an API route request
 * Returns null if user is not authenticated
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  // AUTH BYPASS: Return dev user in development when enabled
  if (AUTH_BYPASS) {
    return {
      id: DEV_USER_ID,
      email: 'dev@local',
    };
  }

  // DEV LOGIN: Check for dev auth cookie
  if (await hasDevAuthCookie()) {
    return {
      id: DEV_USER_ID,
      email: 'dev@local',
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
    };
  } catch (error) {
    console.error('[AUTH] Error getting current user:', error);
    return null;
  }
}

/**
 * Require authentication in an API route
 * Throws an error response if user is not authenticated
 */
export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Response(
      JSON.stringify({ ok: false, error: 'Unauthorized' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }
  return user;
}
