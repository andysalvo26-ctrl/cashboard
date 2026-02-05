import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_URL, SUPABASE_ANON_KEY, AUTH_BYPASS, DEV_LOGIN_ENABLED, DEV_AUTH_COOKIE } from './lib/env';

// Check if dev login cookie is present
function hasDevAuthCookie(request: NextRequest): boolean {
  return DEV_LOGIN_ENABLED && request.cookies.get(DEV_AUTH_COOKIE)?.value === '1';
}

export async function middleware(request: NextRequest) {
  // AUTH BYPASS: Skip all auth checks in development when enabled
  if (AUTH_BYPASS) {
    return NextResponse.next();
  }

  // DEV LOGIN: If dev login is enabled and cookie is present, allow access
  if (hasDevAuthCookie(request)) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[MIDDLEWARE] Dev login cookie found, allowing access:', request.nextUrl.pathname);
    }
    return NextResponse.next();
  }

  // Allow static assets and Next.js internals
  if (
    request.nextUrl.pathname.startsWith('/_next') ||
    request.nextUrl.pathname.match(/\.(ico|png|jpg|jpeg|svg|css|js|woff|woff2|ttf|eot)$/)
  ) {
    return NextResponse.next();
  }

  // API routes: check dev auth cookie first, then Supabase
  if (request.nextUrl.pathname.startsWith('/api')) {
    // Allow dev-login API without auth
    if (request.nextUrl.pathname === '/api/dev-login') {
      return NextResponse.next();
    }
    
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      return NextResponse.next();
    }
    
    const response = NextResponse.next({ request: { headers: request.headers } });
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    });
    // Just refresh the session, don't block
    await supabase.auth.getUser();
    return response;
  }

  // Allow /login and /auth/callback routes
  if (request.nextUrl.pathname === '/login' || request.nextUrl.pathname.startsWith('/auth/')) {
    return NextResponse.next();
  }

  // Check authentication for all other routes
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.error('[MIDDLEWARE] Missing Supabase env vars');
    return NextResponse.redirect(new URL('/login', request.url));
  }

  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // DEBUG: Log auth state
  if (process.env.NODE_ENV === 'development') {
    const cookieNames = request.cookies.getAll().map(c => c.name);
    console.log('[MIDDLEWARE]', {
      path: request.nextUrl.pathname,
      hasUser: !!user,
      userId: user?.id?.substring(0, 8),
      error: error?.message,
      cookies: cookieNames.filter(n => n.includes('supabase') || n.includes('sb-')),
    });
  }

  // Redirect to login if not authenticated
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
