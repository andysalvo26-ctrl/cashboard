# Environment Variables Setup

## Required Variables

These must be set or the app will fail to start:

- **STRIPE_SECRET_KEY**: Stripe secret key (server-side only)
  - Must start with `sk_` (validated at startup)
  - Example: `sk_test_51ABC123...`
  
- **STRIPE_PRICE_ID**: Stripe Price ID for subscription
  - Example: `price_1ABC123...`

## Optional Variables

These have defaults but can be overridden:

- **APP_URL**: Base URL for redirects
  - Default: `http://localhost:3001`
  - Used for Stripe Checkout success/cancel URLs
  
- **NEXT_PUBLIC_APP_URL**: Alternative to APP_URL
  - Default: `http://localhost:3001`
  - Falls back to APP_URL if not set

## Not Yet Used

These variables are ignored in the current phase:

- **STRIPE_PUBLISHABLE_KEY**: Will be used for client-side Stripe (not implemented yet)
- **STRIPE_WEBHOOK_SECRET**: Will be used for webhook signature verification (not implemented yet)

If these are set, they will be logged as warnings in dev mode but will not be used.

## Example .env.local

```env
STRIPE_SECRET_KEY=sk_test_51ABC123...
STRIPE_PRICE_ID=price_1ABC123...
APP_URL=http://localhost:3001
```

## Validation

Environment variables are validated when `lib/stripe.ts` is first imported (typically when the checkout route is first accessed). In development mode, an ENV SUMMARY will be logged showing:
- APP_URL
- Stripe mode (TEST/LIVE)
- Which features are ACTIVE vs NOT YET USED
