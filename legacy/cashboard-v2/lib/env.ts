/**
 * Environment variable validation and configuration
 * 
 * REQUIRED (app will fail to start if missing):
 * - STRIPE_SECRET_KEY: Stripe secret key (server-side only, must start with "sk_")
 * - STRIPE_PRICE_ID: Stripe Price ID for subscription
 * 
 * OPTIONAL (has defaults):
 * - APP_URL: Base URL for redirects (defaults to http://localhost:3001)
 * - NEXT_PUBLIC_APP_URL: Alternative to APP_URL (defaults to http://localhost:3001)
 * 
 * NOT YET USED (ignored in this phase, will be validated later):
 * - STRIPE_PUBLISHABLE_KEY: Will be used for client-side Stripe (not implemented yet)
 * - STRIPE_WEBHOOK_SECRET: Will be used for webhook signature verification (not implemented yet)
 * 
 * Import this module early (e.g., in lib/stripe.ts) to trigger validation at startup.
 */

const APP_URL_DEFAULT = 'http://localhost:3001';

// Validate required env vars
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY is required but not set');
}

if (!process.env.STRIPE_SECRET_KEY.startsWith('sk_')) {
  throw new Error('STRIPE_SECRET_KEY must start with "sk_" (got: ' + process.env.STRIPE_SECRET_KEY.substring(0, 8) + '...)');
}

if (!process.env.STRIPE_PRICE_ID) {
  throw new Error('STRIPE_PRICE_ID is required but not set');
}

// Get APP_URL (explicit, no hardcoding)
export const APP_URL = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || APP_URL_DEFAULT;

// Log environment summary in dev mode
if (process.env.NODE_ENV === 'development') {
  const keyPrefix = process.env.STRIPE_SECRET_KEY.substring(0, 8);
  const isTest = keyPrefix.startsWith('sk_test');
  const isLive = keyPrefix.startsWith('sk_live');
  
  console.log('\n=== ENV SUMMARY ===');
  console.log('APP_URL:', APP_URL);
  console.log('Stripe Mode:', isTest ? 'TEST' : isLive ? 'LIVE' : 'UNKNOWN');
  console.log('Stripe Key Prefix:', keyPrefix);
  console.log('\nACTIVE FEATURES:');
  console.log('  ✓ Stripe Checkout (subscription mode)');
  console.log('  ✓ Server-side Stripe API calls');
  console.log('\nNOT YET USED:');
  console.log('  ✗ STRIPE_PUBLISHABLE_KEY (client-side Stripe not implemented)');
  console.log('  ✗ STRIPE_WEBHOOK_SECRET (webhooks not implemented)');
  
  if (process.env.STRIPE_PUBLISHABLE_KEY) {
    console.log('  ⚠ STRIPE_PUBLISHABLE_KEY is set but will be ignored');
  }
  if (process.env.STRIPE_WEBHOOK_SECRET) {
    console.log('  ⚠ STRIPE_WEBHOOK_SECRET is set but will be ignored');
  }
  console.log('==================\n');
}
