# Entitlement State Machine Implementation

## Summary

Implemented minimal entitlement state machine that only sets `isSubscribed: true` when subscription is proven active/trialing from Stripe API.

## Changes Made

### 1. Prisma Schema (`prisma/schema.prisma`)

Added `WebhookEvent` model for idempotency:

```prisma
model WebhookEvent {
  id        String   @id @default(cuid())
  eventId   String   @unique
  processed Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([eventId])
}
```

### 2. `/api/stripe/finalize` (`src/app/api/stripe/finalize/route.ts`)

**Changes:**
- Verifies `session.payment_status === 'paid'` before proceeding
- Retrieves subscription from Stripe API
- Only sets `isSubscribed: true` if subscription status is `'active'` or `'trialing'`
- Returns `202 Accepted` with `{ ok: false, status: 'pending' }` if payment not paid or subscription not active
- Returns `200 OK` with `{ ok: true, status: 'confirmed' }` only when subscription is confirmed active

**Key Logic:**
```typescript
if (session.payment_status !== 'paid') {
  return NextResponse.json({ ok: false, status: 'pending', ... }, { status: 202 });
}

const subscription = await stripe.subscriptions.retrieve(subscriptionId);
const isActive = subscription.status === 'active' || subscription.status === 'trialing';

if (!isActive) {
  return NextResponse.json({ ok: false, status: 'pending', ... }, { status: 202 });
}
```

### 3. `/api/stripe/webhook` (`src/app/api/stripe/webhook/route.ts`)

**Changes:**
- Added idempotency check using `isWebhookEventProcessed()` and `markWebhookEventProcessed()`
- Verifies subscription status from Stripe API before setting `isSubscribed: true`
- Added handlers for:
  - `customer.subscription.updated` - updates `isSubscribed` based on subscription status
  - `invoice.payment_failed` - checks subscription status and updates accordingly
  - `customer.subscription.deleted` - sets `isSubscribed: false` (already existed)
- All events marked as processed after handling

**Key Logic:**
```typescript
// Idempotency
if (await isWebhookEventProcessed(event.id)) {
  return NextResponse.json({ received: true, skipped: true });
}

// Verify subscription status
const subscription = await stripe.subscriptions.retrieve(subscriptionId);
const isActive = subscription.status === 'active' || subscription.status === 'trialing';
// Only set isSubscribed: true if isActive
```

### 4. Success Page (`src/app/success/page.tsx`)

**Changes:**
- Added `'pending'` status state
- Handles `202 Accepted` response from finalize as pending state
- Shows pending UI with error message
- Only claims "confirmed" when `/api/me` returns `isSubscribed: true`
- Continues polling even if finalize returns pending (webhook may confirm later)

**Key Logic:**
```typescript
if (res.status === 202) {
  setStatus('pending');
  setErrorMessage(data.error || 'Payment is being processed');
  pollForConfirmation(); // Still poll in case webhook confirms
}
```

### 5. DevStore (`src/lib/devStore.ts`)

**Added Functions:**
- `isWebhookEventProcessed(eventId: string): Promise<boolean>` - checks if event already processed
- `markWebhookEventProcessed(eventId: string): Promise<void>` - marks event as processed

## Migration Commands

```bash
# Generate Prisma client with new schema
npx prisma generate

# Create and apply migration
npx prisma migrate dev --name add_webhook_event_idempotency

# Or if you prefer to create migration without applying:
npx prisma migrate dev --create-only --name add_webhook_event_idempotency
# Then review and apply:
npx prisma migrate deploy
```

## State Machine Rules

1. **Never set `isSubscribed: true` without Stripe API verification**
   - Both finalize and webhook retrieve subscription from Stripe
   - Only set `isSubscribed: true` if `subscription.status === 'active' || subscription.status === 'trialing'`

2. **Idempotency**
   - All webhook events checked for duplicate processing
   - Events marked as processed after successful handling

3. **State Transitions**
   - `checkout.session.completed` → verify subscription → set `isSubscribed` based on status
   - `customer.subscription.updated` → update `isSubscribed` based on new status
   - `invoice.payment_failed` → verify subscription status → update `isSubscribed`
   - `customer.subscription.deleted` → set `isSubscribed: false`
   - `invoice.paid` → set `isSubscribed: true` (only if subscription is active/trialing)

4. **UI State**
   - Never claims "confirmed" based on finalize 200 alone
   - Polls `/api/me` until `isSubscribed: true` or timeout
   - Shows pending state for 202 responses
   - Shows error state for failures

## Testing Checklist

- [ ] Complete checkout with active subscription → should confirm
- [ ] Complete checkout with trialing subscription → should confirm
- [ ] Complete checkout with unpaid session → should show pending
- [ ] Webhook fires before finalize → should work correctly
- [ ] Webhook fires after finalize → should work correctly
- [ ] Duplicate webhook events → should be ignored (idempotency)
- [ ] Subscription updated to cancelled → should set `isSubscribed: false`
- [ ] Payment fails → should check subscription status and update accordingly
- [ ] Success page polling → should eventually confirm or timeout
