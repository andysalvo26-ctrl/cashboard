import Stripe from 'stripe';
import './env'; // Load and validate environment variables

// STRIPE_SECRET_KEY and STRIPE_PRICE_ID are validated in lib/env.ts
// This module assumes they exist (validation happens at import time)

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia',
  typescript: true,
});
