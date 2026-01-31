# REBUILD BRIEF: Cashboard Legacy System Post-Mortem

**Date:** 2026-01-31  
**Status:** LEGACY - DO NOT FIX  
**Purpose:** Extract constraints for clean rebuild

---

## LEGACY SYSTEM MAP

### Auth Model
- **Session Storage:** SQLite `User.sessionToken` (nullable, unique)
- **Cookie Name:** `cashboard_session` (httpOnly, sameSite=lax, 1 year maxAge)
- **Token Format:** `token_${Date.now()}_${random}` (no expiration, no refresh)
- **Lookup Chain:** Cookie → `getSessionToken()` → `getUserByToken(token)` → DB query by `sessionToken`
- **Auth Function:** `requireUser()` returns `null` if no token OR token not in DB
- **Critical Gap:** No token expiration, no invalidation mechanism, tokens persist forever

### Billing Model
- **Stripe Keys:** `STRIPE_SECRET_KEY` (platform account), `STRIPE_CLIENT_ID` (Connect app), `STRIPE_WEBHOOK_SECRET`
- **Checkout Flow:** `/api/stripe/billing/checkout` → Stripe Checkout → `/success?session_id=...` → `/api/stripe/finalize` → sets cookie
- **Finalize Route:** Retrieves session, verifies `payment_status === 'paid'`, retrieves subscription, checks `status === 'active' || 'trialing'`, creates/updates user, generates NEW token, sets cookie
- **Webhook Route:** Handles `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`; uses idempotency table `WebhookEvent`
- **Token Exchange:** Uses `https://connect.stripe.com/oauth/token` with platform secret key as `client_secret`
- **Critical Gap:** Finalize ALWAYS generates new token (even for existing users), overwriting previous token

### Entitlement Model
- **Storage:** `User.isSubscribed` (boolean, default false)
- **Set to True When:**
  - Finalize: `payment_status === 'paid'` AND subscription `status === 'active' || 'trialing'`
  - Webhook `checkout.session.completed`: After verifying subscription status from Stripe API
  - Webhook `invoice.paid`: Sets to true (but should verify subscription status)
  - Webhook `customer.subscription.updated`: Sets based on subscription status
- **Set to False When:**
  - Webhook `customer.subscription.deleted`: Sets to false
  - Webhook `invoice.payment_failed`: Verifies subscription status, sets accordingly
- **Critical Gap:** `isSubscribed` is a cached boolean, not derived from Stripe API on-demand

### Environment Model
- **Required Env Vars:**
  - `STRIPE_SECRET_KEY` (platform secret key)
  - `STRIPE_CLIENT_ID` (Connect app client ID)
  - `STRIPE_WEBHOOK_SECRET` (webhook signing secret)
  - `STRIPE_PRICE_ID` (subscription price ID)
  - `DATABASE_URL` (SQLite: `file:./dev.db`)
  - `APP_URL` / `NEXT_PUBLIC_APP_URL` (defaults to `http://localhost:3000`)
  - `NODE_ENV` (development/production)
- **Runtime Assumptions:** Port 3000, SQLite file in project root, Stripe CLI for webhook forwarding
- **Critical Gap:** No validation at startup, missing env vars cause runtime errors

### Data Persistence Model
- **Database:** SQLite via Prisma (`dev.db` in project root)
- **Models:** `User` (sessionToken, stripeCustomerId, stripeSubscriptionId, stripeAccountId, isSubscribed), `WebhookEvent` (idempotency)
- **User Lookup Methods:** By token, by email, by customerId (all async)
- **Update Methods:** `updateUser(token, updates)`, `updateUserByCustomerId(customerId, updates)`, `createOrUpdateUserFromCheckout()`, `createOrUpdateUserWithoutToken()`
- **Critical Gap:** Multiple update paths can conflict; `createOrUpdateUserFromCheckout` always generates new token

---

## FAILURE MODES

### 1. Token Regeneration Race Condition
**What:** `createOrUpdateUserFromCheckout()` ALWAYS generates a new token, even when updating existing user.  
**When:** Finalize runs after webhook creates user, or vice versa.  
**Result:** Cookie has token T1, DB has token T2, `/api/me` fails lookup, user appears logged out.  
**Evidence:** Extensive `[TRACE]` logging added to diagnose this exact issue.

### 2. Split-Brain User Creation
**What:** Finalize and webhook can both create users independently.  
**When:** Webhook fires before finalize completes, or finalize runs without webhook.  
**Result:** Two user records for same customerId, or user created without sessionToken (webhook path).  
**Evidence:** `createOrUpdateUserWithoutToken()` created to prevent webhook from generating tokens.

### 3. Entitlement State Divergence
**What:** `isSubscribed` boolean cached in DB, not verified from Stripe API on-demand.  
**When:** Webhook fails, Stripe subscription changes outside webhook events, DB gets out of sync.  
**Result:** User shows `isSubscribed: true` but subscription actually cancelled, or vice versa.  
**Evidence:** Entitlement state machine added to verify subscription status before setting `isSubscribed: true`.

### 4. Success Page False Positives
**What:** Success page polls `/api/me` but can show "confirmed" before webhook processes.  
**When:** Finalize sets `isSubscribed: true`, but webhook hasn't fired yet or fails.  
**Result:** UI claims success, but state not durable if webhook fails.  
**Evidence:** Success page refactored to poll and verify, but still relies on DB state.

### 5. Session Token Loss on Update
**What:** `updateUserByCustomerId()` doesn't touch `sessionToken`, but `createOrUpdateUserFromCheckout()` overwrites it.  
**When:** User exists, finalize runs, generates new token, old cookie invalid.  
**Result:** User logged out after checkout completion.  
**Evidence:** Token generation moved to separate step, but still happens in finalize path.

### 6. Environment Variable Mismatch
**What:** Code expects `STRIPE_CONNECT_CLIENT_ID`, but `.env.local` has `STRIPE_CLIENT_ID`.  
**When:** Connect OAuth flow initiated.  
**Result:** "No application matches the supplied client identifier" error.  
**Evidence:** Debug endpoint created to verify env vars, code updated to use `STRIPE_CLIENT_ID`.

### 7. Webhook Idempotency Incomplete
**What:** `WebhookEvent` table tracks processed events, but only marks after successful processing.  
**When:** Webhook handler crashes mid-processing, event marked as processed but user not updated.  
**Result:** Lost webhook events, state never updates.  
**Evidence:** Idempotency added late, no transaction wrapping.

### 8. No Subscription Status Verification on Dashboard Load
**What:** `/app` page calls `/api/me`, trusts `isSubscribed` boolean from DB.  
**When:** Subscription cancelled in Stripe but webhook missed, or DB out of sync.  
**Result:** User sees dashboard but subscription actually cancelled.  
**Evidence:** No periodic re-verification, no Stripe API call on dashboard load.

### 9. Connect OAuth Token Overwrite Risk
**What:** Connect callback uses `updateUser(token, { stripeAccountId })` which only updates if token matches.  
**When:** Token changed between connect start and callback (unlikely but possible).  
**Result:** `stripeAccountId` not saved, connection appears to fail.  
**Evidence:** Callback logs added, but no token validation.

### 10. Missing Error Recovery
**What:** No retry mechanism for failed webhooks, no manual sync endpoint.  
**When:** Webhook fails, subscription state diverges.  
**Result:** Permanent state divergence until manual DB fix.  
**Evidence:** No admin tools, no sync endpoints.

---

## REBUILD RULES

### Hard Rules (Must Obey)

1. **Never generate session tokens on user updates.** Tokens only created at login/registration. Updates never touch tokens.

2. **Entitlement is always derived from Stripe API, never cached.** Every `/api/me` call must verify subscription status from Stripe before returning `isSubscribed`.

3. **Webhook events are idempotent AND transactional.** Mark as processed BEFORE processing, rollback on failure. Use database transactions.

4. **User creation is single-source-of-truth.** Only one code path creates users. All other paths update existing users.

5. **Session tokens expire.** Implement expiration (e.g., 30 days), refresh mechanism, or both.

6. **Environment variables validated at startup.** Missing required vars cause server to refuse startup with clear error.

7. **Stripe API calls are logged with request/response.** Every Stripe API call logs: endpoint, request params (sanitized), response status, response data (sanitized).

8. **State transitions are logged.** Every `isSubscribed` change logs: old value, new value, reason (webhook event type, API call, etc.), timestamp.

9. **No optimistic UI updates.** UI never claims success until server confirms durable state change.

10. **Database schema enforces constraints.** Foreign keys, unique constraints, NOT NULL where appropriate. No nullable required fields.

### Things That Must Exist Before Wiring UI

1. **Working Stripe webhook handler** with idempotency and transaction support
2. **Subscription status verification function** that calls Stripe API
3. **Session management** with expiration and refresh
4. **User creation/update functions** that never touch session tokens on update
5. **Environment variable validation** at startup
6. **Database migrations** with proper constraints
7. **Error logging and monitoring** (at minimum, structured logs)

### Things That Must Never Be Inferred from Client Behavior

1. **Subscription status** - Always verify from Stripe API
2. **User authentication** - Always verify token in database
3. **Payment completion** - Always verify from Stripe session/subscription
4. **Connect account status** - Always verify from Stripe API
5. **Any boolean entitlement flags** - Always derive from source of truth (Stripe API)

### Things That Must Be Printed or Logged at Startup

1. **Environment mode** (development/production)
2. **Database connection status** (connected/failed)
3. **Stripe API key prefix** (first 8 chars, test vs live)
4. **Stripe Connect client ID** (full value in dev, prefix in prod)
5. **Webhook secret configured** (boolean)
6. **Database URL** (full value in dev, masked in prod)
7. **Port** (if configurable)
8. **Required env vars present** (list all, fail if any missing)

---

## CLEAN REBUILD PLAN

### Phase 1: Primitives (Week 1)

**Build in this order:**

1. **Database Schema**
   - User table: id, email (unique), stripeCustomerId (unique), stripeSubscriptionId, stripeAccountId, createdAt, updatedAt
   - Session table: id, userId (FK), token (unique), expiresAt, createdAt
   - WebhookEvent table: id, eventId (unique), processedAt, createdAt
   - NO `isSubscribed` field - derive from Stripe API always

2. **Stripe Client Wrapper**
   - Initialize Stripe client with env var validation
   - Log initialization (key prefix, mode)
   - Helper functions: `verifySubscriptionStatus(customerId)`, `getSubscription(subscriptionId)`

3. **Session Management**
   - `createSession(userId)` → returns token, sets expiresAt
   - `validateSession(token)` → returns userId or null
   - `refreshSession(token)` → extends expiresAt
   - `revokeSession(token)` → marks expired

4. **User Management**
   - `createUser(email, stripeCustomerId, stripeSubscriptionId)` → creates user, returns user object
   - `updateUser(userId, updates)` → updates user, NEVER touches sessions
   - `getUserByEmail(email)`, `getUserByCustomerId(customerId)`, `getUserById(id)`

5. **Environment Validation**
   - Startup script that validates all required env vars
   - Prints configuration summary (sanitized)
   - Exits with error if validation fails

### Phase 2: Stripe Integration (Week 2)

**Build in this order:**

6. **Webhook Handler**
   - Signature verification
   - Idempotency check (mark processed BEFORE processing)
   - Transaction wrapping
   - Handle: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
   - Log every event: type, id, customerId, subscriptionId, action taken

7. **Checkout Flow**
   - Create checkout session endpoint
   - Success page that calls finalize endpoint
   - Finalize endpoint: retrieve session, verify payment, retrieve subscription, verify status, create/update user, create session, set cookie
   - NO token generation on update - only on create

8. **Subscription Verification**
   - `getSubscriptionStatus(customerId)` → calls Stripe API, returns `{ status, isActive }`
   - Used by `/api/me` on every request
   - Cache for 5 minutes max, then re-verify

### Phase 3: Auth & Entitlement (Week 3)

**Build in this order:**

9. **Auth Middleware**
   - `requireAuth()` → validates session token, returns userId
   - `requireSubscription()` → validates session, verifies subscription status from Stripe
   - Used by all protected routes

10. **Me Endpoint**
    - Validates session
    - Gets user from DB
    - Verifies subscription status from Stripe API
    - Returns: email, isSubscribed (derived), hasConnectedStripe (derived), stripeAccountId

11. **Connect OAuth Flow**
    - Start endpoint: creates OAuth URL, redirects
    - Callback endpoint: exchanges code, saves stripeAccountId to user (by userId from session)
    - Verification: calls Stripe API to verify account status

### Phase 4: UI (Week 4)

**Build in this order:**

12. **Landing Page**
    - Public, no auth required
    - "Get Started" button → checkout

13. **Success Page**
    - Calls finalize endpoint
    - Polls `/api/me` until `isSubscribed: true` (verified from Stripe)
    - Shows timeout if not confirmed within 60 seconds
    - NO optimistic success messages

14. **Dashboard**
    - Requires auth + subscription
    - Shows connection status (derived from Stripe API)
    - Shows revenue data (stub initially)

15. **Connect Page**
    - Requires auth + subscription
    - Shows connection status
    - "Connect" button → OAuth flow
    - Success message only after `/api/me` confirms `hasConnectedStripe: true`

### What to NOT Build Until Later

- Email sending (stub it)
- Revenue calculation (stub it)
- Weekly digest scheduling (stub it)
- Billing portal (use Stripe's hosted portal)
- Admin dashboard
- Multiple subscription tiers
- Team/organization features

### What to Delete Entirely from Old Mental Model

- `isSubscribed` boolean field in database
- Token generation on user updates
- Optimistic UI updates
- Client-side subscription status inference
- Multiple user creation paths
- Email-based user lookup for entitlements
- In-memory stores or caches for subscription status

---

## THINGS THIS CODEBASE TAUGHT US

### 1. Session tokens are sacred
Generating new tokens on every user update breaks authentication. Tokens should only be created at login, refreshed when expired, and revoked when needed. Never touch tokens during normal user updates.

### 2. Entitlement is not a boolean
Storing `isSubscribed: true` in the database creates a cache that can diverge from reality. Entitlement must be derived from the source of truth (Stripe API) on every request, with short-lived caching at most.

### 3. Webhooks are unreliable
Webhooks can fail, arrive out of order, or be duplicated. Idempotency is not enough - you need transactions, and you need to mark events as processed BEFORE processing (so retries don't duplicate work).

### 4. Race conditions are everywhere
When multiple code paths can create or update the same user (finalize + webhook), you get race conditions. Single source of truth for user creation, and updates must be idempotent.

### 5. Environment variables cause silent failures
Missing or misnamed env vars cause cryptic errors that look like logic bugs. Validate all required env vars at startup, print a configuration summary, and fail fast with clear errors.

### 6. Logging is debugging
The extensive `[TRACE]` logging added to this codebase was the only way to diagnose issues. Log everything: request params, DB queries, Stripe API calls, state transitions. Make it easy to filter and search.

### 7. UI success ≠ durable state
The success page showed "confirmed" before webhooks processed. UI should never claim success until the server confirms durable state. Poll, don't assume.

### 8. Database constraints prevent bugs
Nullable required fields, missing unique constraints, and missing foreign keys allow invalid states. Enforce constraints at the database level, not just in application code.

### 9. Stripe API is the source of truth
Never cache subscription status. Always verify from Stripe API. If you must cache, use very short TTL (5 minutes max) and always re-verify on critical operations.

### 10. Start simple, add complexity later
This codebase tried to handle too many edge cases upfront. Start with the happy path, add error handling and edge cases incrementally. Build primitives first, then wire them together.

---

**END OF REBUILD BRIEF**
