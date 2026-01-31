# Stripe Connect Callback Audit & Hardening

## Changes Made

### 1. Enhanced Callback Route (`src/app/api/stripe/connect/callback/route.ts`)

**Added comprehensive dev-only logging:**
- Query params: `code`, `state`, `error`, `error_description`
- Cookie token presence and prefix
- User lookup result (user.id)
- Stripe account ID from token exchange
- Token exchange endpoint verification
- Update operation results

**Verified token exchange:**
- ✅ Uses correct endpoint: `https://connect.stripe.com/oauth/token`
- ✅ Uses platform secret key: `process.env.STRIPE_SECRET_KEY` as `client_secret`
- ✅ Persists `stripeAccountId` by session token (NOT by email)

**Updated redirect:**
- Changed from `/app` to `/app/connect?connected=1` for deterministic verification

### 2. Updated Connect Page (`src/app/app/connect/page.tsx`)

**Added success state display:**
- Shows "Connected ✅" when `hasConnectedStripe: true`
- Displays success message when `connected=1` query param present
- Shows Stripe account ID when connected
- Removed auto-redirect when already connected (allows verification)

**Enhanced error handling:**
- Added error messages for: `config_error`, `no_session`, `update_failed`
- Better error display for unknown errors

## Exact Diffs

### `src/app/api/stripe/connect/callback/route.ts`

```diff
+ const startTime = Date.now();
+ 
+ // Dev-only logging
+ if (process.env.NODE_ENV === 'development') {
+   console.log('[TRACE] CONNECT_CALLBACK - START', new Date().toISOString());
+ }
+
  const user = await requireUser();

  if (!user) {
+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - no user found, redirecting to /app');
+   }
    return NextResponse.redirect(`${APP_URL}/app`);
  }

+ if (process.env.NODE_ENV === 'development') {
+   console.log('[TRACE] CONNECT_CALLBACK - user found:', { id: user.id, email: user.email });
+ }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
+ const state = searchParams.get('state');
  const error = searchParams.get('error');
+ const errorDescription = searchParams.get('error_description');

+ // Dev-only logging of query params
+ if (process.env.NODE_ENV === 'development') {
+   console.log('[TRACE] CONNECT_CALLBACK - query params:', {
+     code: code ? code.substring(0, 20) + '...' : null,
+     state: state || null,
+     error: error || null,
+     error_description: errorDescription || null,
+   });
+ }
+
+ const token = getSessionToken();
+ if (process.env.NODE_ENV === 'development') {
+   console.log('[TRACE] CONNECT_CALLBACK - token from cookie present?', !!token);
+   if (token) {
+     console.log('[TRACE] CONNECT_CALLBACK - token prefix:', token.substring(0, 8));
+   }
+   console.log('[TRACE] CONNECT_CALLBACK - user.id:', user.id);
+ }

  if (error) {
+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - Stripe returned error:', error, errorDescription);
+   }
    return NextResponse.redirect(`${APP_URL}/app/connect?error=${encodeURIComponent(error)}`);
  }

  if (!code) {
+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - no code parameter');
+   }
    return NextResponse.redirect(`${APP_URL}/app/connect?error=no_code`);
  }

  if (!process.env.STRIPE_SECRET_KEY) {
+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - STRIPE_SECRET_KEY not configured');
+   }
    return NextResponse.redirect(`${APP_URL}/app/connect?error=config_error`);
  }

  try {
    // Exchange authorization code for access token
+   // Uses platform secret key (STRIPE_SECRET_KEY) as client_secret
    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      client_secret: process.env.STRIPE_SECRET_KEY,
      code,
    });

+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - exchanging code for token at https://connect.stripe.com/oauth/token');
+     console.log('[TRACE] CONNECT_CALLBACK - using secret key prefix:', process.env.STRIPE_SECRET_KEY.substring(0, 8));
+   }

    const response = await fetch('https://connect.stripe.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!response.ok) {
+     const errorText = await response.text();
+     if (process.env.NODE_ENV === 'development') {
+       console.error('[TRACE] CONNECT_CALLBACK - token exchange failed:', response.status, errorText);
+     }
      throw new Error(`Failed to exchange code for token: ${response.status}`);
    }

    const data = await response.json();
    const stripeAccountId = data.stripe_user_id;

+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - token exchange response:', {
+       stripe_user_id: stripeAccountId || null,
+       stripe_publishable_key: data.stripe_publishable_key ? data.stripe_publishable_key.substring(0, 20) + '...' : null,
+       scope: data.scope || null,
+     });
+   }

    if (!stripeAccountId) {
+     if (process.env.NODE_ENV === 'development') {
+       console.error('[TRACE] CONNECT_CALLBACK - no stripe_user_id in response');
+     }
      return NextResponse.redirect(`${APP_URL}/app/connect?error=no_account_id`);
    }

-   const token = getSessionToken();
+   // Persist stripeAccountId to current user by session token (NOT by email)
    if (!token) {
+     if (process.env.NODE_ENV === 'development') {
+       console.error('[TRACE] CONNECT_CALLBACK - no token available for update');
+     }
      return NextResponse.redirect(`${APP_URL}/app/connect?error=no_session`);
    }

+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - updating user with stripeAccountId:', stripeAccountId);
+   }

-   if (token) {
-     await updateUser(token, { stripeAccountId });
-   }
+   const updatedUser = await updateUser(token, { stripeAccountId });
+
+   if (!updatedUser) {
+     if (process.env.NODE_ENV === 'development') {
+       console.error('[TRACE] CONNECT_CALLBACK - updateUser returned null');
+     }
+     return NextResponse.redirect(`${APP_URL}/app/connect?error=update_failed`);
+   }

+   if (process.env.NODE_ENV === 'development') {
+     console.log('[TRACE] CONNECT_CALLBACK - user updated successfully:', {
+       id: updatedUser.id,
+       stripeAccountId: updatedUser.stripeAccountId,
+     });
+     console.log('[TRACE] CONNECT_CALLBACK - END (success)', Date.now() - startTime, 'ms');
+   }

-   return NextResponse.redirect(`${APP_URL}/app`);
+   // Redirect to connect page with success indicator
+   return NextResponse.redirect(`${APP_URL}/app/connect?connected=1`);
  } catch (error: any) {
+   if (process.env.NODE_ENV === 'development') {
+     console.error('[TRACE] CONNECT_CALLBACK - ERROR:', error);
+     console.error('[TRACE] CONNECT_CALLBACK - END (error)', Date.now() - startTime, 'ms');
+   }
    console.error('Connect callback error:', error);
    return NextResponse.redirect(`${APP_URL}/app/connect?error=callback_failed`);
  }
```

### `src/app/app/connect/page.tsx`

```diff
  const error = searchParams.get('error');
+ const connected = searchParams.get('connected');

  useEffect(() => {
    fetch('/api/me')
      .then((res) => res.json())
      .then((data) => {
        setUser(data);
        setLoading(false);
-       
-       // If already connected, redirect to dashboard
-       if (data.stripeAccountId) {
-         router.push('/app');
-       }
      })
-     .catch((error) => {
+     .catch((error) => {
        console.error('Error fetching user:', error);
        setLoading(false);
      });
- }, [router]);
+ }, []);

+ {connected === '1' && (
+   <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 mb-6">
+     <p className="text-green-400">✅ Successfully connected! Your Stripe account is now linked.</p>
+   </div>
+ )}

  {error && (
    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 mb-6">
      <p className="text-red-400">
        {error === 'no_code' && 'Authorization code missing.'}
        {error === 'no_account_id' && 'Failed to retrieve Stripe account ID.'}
+       {error === 'config_error' && 'Server configuration error. Please contact support.'}
+       {error === 'no_session' && 'Session expired. Please try again.'}
+       {error === 'update_failed' && 'Failed to save connection. Please try again.'}
        {error === 'callback_failed' && 'Failed to complete connection. Please try again.'}
-       {!['no_code', 'no_account_id', 'callback_failed'].includes(error) && 'Connection failed. Please try again.'}
+       {!['no_code', 'no_account_id', 'config_error', 'no_session', 'update_failed', 'callback_failed'].includes(error) && `Connection failed: ${error}`}
      </p>
    </div>
  )}

- <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
-   <h2 className="text-xl font-semibold mb-4">Connect your Stripe account</h2>
-   <p className="text-[#a0a0a0] mb-6">
-     We'll request read-only access to your Stripe account to generate your weekly revenue digests. 
-     Your full Stripe data remains in your Stripe account.
-   </p>
-   <button
-     onClick={handleConnect}
-     className="bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-3 px-6 rounded-lg transition-colors"
-   >
-     Connect your Stripe account
-   </button>
- </div>
+ {user?.hasConnectedStripe ? (
+   <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
+     <div className="flex items-center gap-3 mb-4">
+       <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
+         <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
+           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
+         </svg>
+       </div>
+       <h2 className="text-xl font-semibold">Connected ✅</h2>
+     </div>
+     <p className="text-[#a0a0a0] mb-4">
+       Your Stripe account is connected. Account ID: <code className="text-[#6366f1]">{user.stripeAccountId}</code>
+     </p>
+     <Link
+       href="/app"
+       className="inline-block bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-2 px-4 rounded-lg transition-colors"
+     >
+       Go to dashboard
+     </Link>
+   </div>
+ ) : (
+   <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg p-8">
+     <h2 className="text-xl font-semibold mb-4">Connect your Stripe account</h2>
+     <p className="text-[#a0a0a0] mb-6">
+       We'll request read-only access to your Stripe account to generate your weekly revenue digests. 
+       Your full Stripe data remains in your Stripe account.
+     </p>
+     <button
+       onClick={handleConnect}
+       className="bg-[#6366f1] hover:bg-[#4f46e5] text-white font-medium py-3 px-6 rounded-lg transition-colors"
+     >
+       Connect your Stripe account
+     </button>
+   </div>
+ )}
```

## Dev-Only Logging Added

All logs prefixed with `[TRACE] CONNECT_CALLBACK`:

1. **Start/End timing**: `START` with timestamp, `END` with duration
2. **User authentication**: User found/not found, user.id, user.email
3. **Query params**: code (truncated), state, error, error_description
4. **Cookie token**: Presence, prefix (first 8 chars)
5. **Token exchange**: Endpoint URL, secret key prefix, response data (stripe_user_id, publishable_key prefix, scope)
6. **Update operation**: stripeAccountId being saved, update result (success/failure)
7. **Errors**: All error paths logged with context

## Expected JSON from `/api/me` After Success

```json
{
  "email": "dev@local.test",
  "isSubscribed": true,
  "hasConnectedStripe": true,
  "stripeCustomerId": "cus_test_...",
  "stripeSubscriptionId": "sub_test_...",
  "stripeAccountId": "acct_1ABC123..."
}
```

**Key fields:**
- `hasConnectedStripe`: `true` (derived from `!!user.stripeAccountId`)
- `stripeAccountId`: The connected Stripe account ID (e.g., `acct_1ABC123...`)

## Manual Test Plan

### Step 1: Get authenticated session
```bash
curl -i http://localhost:3000/api/debug/login
```

**Expected:** `Set-Cookie: cashboard_session=token_...`

### Step 2: Extract cookie and call connect/start
```bash
# Extract cookie value from Step 1, then:
curl -i --cookie "cashboard_session=<token>" http://localhost:3000/api/stripe/connect/start
```

**Expected:** 
- Status: `307 Temporary Redirect`
- Location: `https://connect.stripe.com/oauth/authorize?...`

### Step 3: Complete OAuth flow in browser
1. Copy the Location URL from Step 2
2. Open in browser (will redirect to Stripe)
3. Authorize the connection
4. Stripe redirects back to `/api/stripe/connect/callback?code=...`
5. Callback processes and redirects to `/app/connect?connected=1`

### Step 4: Verify connection
```bash
# Use same cookie from Step 1:
curl --cookie "cashboard_session=<token>" http://localhost:3000/api/me
```

**Expected JSON:**
```json
{
  "email": "dev@local.test",
  "isSubscribed": true,
  "hasConnectedStripe": true,
  "stripeCustomerId": "cus_test_...",
  "stripeSubscriptionId": "sub_test_...",
  "stripeAccountId": "acct_1ABC123..."
}
```

### Step 5: Verify UI
Visit `http://localhost:3000/app/connect` (with cookie) and verify:
- Shows "Connected ✅" message
- Displays Stripe account ID
- Shows success banner if `?connected=1` in URL

## Verification Checklist

- ✅ Token exchange uses correct endpoint (`https://connect.stripe.com/oauth/token`)
- ✅ Uses platform secret key (`STRIPE_SECRET_KEY` as `client_secret`)
- ✅ Persists `stripeAccountId` by session token (not email)
- ✅ Redirects to `/app/connect?connected=1` after success
- ✅ Connect page shows "Connected ✅" when `hasConnectedStripe: true`
- ✅ `/api/me` returns `hasConnectedStripe: true` and `stripeAccountId` after connection
- ✅ Comprehensive dev-only logging for debugging
