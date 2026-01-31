import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { getUserByEmail, getUserByCustomerId, updateUserByCustomerId, createOrUpdateUserWithoutToken, isWebhookEventProcessed, markWebhookEventProcessed } from '@/lib/devStore';
import { db } from '@/lib/db';

// Disable body parsing for webhook route
export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await request.text();
  const headersList = headers();
  const signature = headersList.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { error: 'No signature' },
      { status: 400 }
    );
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.error('STRIPE_WEBHOOK_SECRET is not configured');
    return NextResponse.json(
      { error: 'Webhook secret not configured' },
      { status: 500 }
    );
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
    console.log('[TRACE] webhook - WEBHOOK RECEIVED - event.type:', event.type, 'event.id:', event.id);
  } catch (err) {
    console.error('[TRACE] webhook - SIGNATURE VERIFICATION FAILED:', err);
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json(
      { error: 'Invalid signature' },
      { status: 400 }
    );
  }

  const webhookStartTime = Date.now();
  console.log('[TRACE] webhook - START handler', new Date().toISOString());

  // Idempotency check
  const alreadyProcessed = await isWebhookEventProcessed(event.id);
  if (alreadyProcessed) {
    console.log('[TRACE] webhook - event already processed, skipping:', event.id);
    return NextResponse.json({ received: true, skipped: true });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        
        console.log('[TRACE] webhook - checkout.session.completed - session.mode:', session.mode);
        console.log('[TRACE] webhook - checkout.session.completed - session.payment_status:', session.payment_status);
        console.log('[TRACE] webhook - checkout.session.completed - session.id:', session.id);
        
        if (session.mode === 'subscription' && session.customer && session.subscription) {
          const customerId = typeof session.customer === 'string' 
            ? session.customer 
            : session.customer.id;
          
          const subscriptionId = typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription.id;

          console.log('[TRACE] webhook - extracted customerId:', customerId);
          console.log('[TRACE] webhook - extracted subscriptionId:', subscriptionId);

          const email = session.customer_details?.email || session.customer_email;
          console.log('[TRACE] webhook - extracted email:', email);

          // Try to find existing user by email or customer ID
          console.log('[TRACE] webhook - looking up user by email...');
          let user = email ? await getUserByEmail(email) : undefined;
          console.log('[TRACE] webhook - user found by email?', !!user, user ? `id: ${user.id}` : '');
          
          if (!user && customerId) {
            console.log('[TRACE] webhook - looking up user by customerId...');
            user = await getUserByCustomerId(customerId);
            console.log('[TRACE] webhook - user found by customerId?', !!user, user ? `id: ${user.id}` : '');
          }

          // Verify subscription status from Stripe
          let subscriptionStatus: string | null = null;
          let isActive = false;
          try {
            const subscription = await stripe.subscriptions.retrieve(subscriptionId);
            subscriptionStatus = subscription.status;
            isActive = subscription.status === 'active' || subscription.status === 'trialing';
            console.log('[TRACE] webhook - subscription.status from Stripe:', subscriptionStatus, 'isActive:', isActive);
          } catch (err) {
            console.error('[TRACE] webhook - error retrieving subscription:', err);
            // If we can't verify, don't set isSubscribed:true
            isActive = false;
          }

          if (user) {
            console.log('[TRACE] webhook - PATH: UPDATE existing user');
            console.log('[TRACE] webhook - existing user.id:', user.id);
            console.log('[TRACE] webhook - existing user.isSubscribed BEFORE:', user.isSubscribed);
            // Update existing user - only set isSubscribed:true if subscription is active/trialing
            const updatedUser = await updateUserByCustomerId(customerId, {
              stripeCustomerId: customerId,
              stripeSubscriptionId: subscriptionId,
              email: email || user.email,
              isSubscribed: isActive,
            });
            console.log('[TRACE] webhook - updatedUser result:', updatedUser ? 'found' : 'null');
            console.log('[TRACE] webhook - final user.isSubscribed after mutation:', updatedUser?.isSubscribed);
            console.log('[TRACE] webhook - updated user.id:', updatedUser?.id);
          } else {
            console.log('[TRACE] webhook - PATH: CREATE new user (without token)');
            // Create new user WITHOUT generating a session token (webhook doesn't set cookies)
            // Only set isSubscribed:true if subscription is active/trialing
            const newUser = await createOrUpdateUserWithoutToken(
              customerId,
              subscriptionId,
              email || undefined
            );
            // Update isSubscribed based on actual subscription status
            if (!isActive) {
              await updateUserByCustomerId(customerId, {
                isSubscribed: false,
              });
            }
            console.log('[TRACE] webhook - new user.id:', newUser.id);
            console.log('[TRACE] webhook - final user.isSubscribed after mutation:', isActive);
          }
        } else {
          console.log('[TRACE] webhook - SKIPPED: mode=', session.mode, 'customer=', !!session.customer, 'subscription=', !!session.subscription);
        }
        
        // Mark event as processed
        await markWebhookEventProcessed(event.id);
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === 'string'
          ? subscription.customer
          : subscription.customer.id;

        console.log('[TRACE] webhook - customer.subscription.updated - customerId:', customerId);
        console.log('[TRACE] webhook - customer.subscription.updated - status:', subscription.status);

        const user = await getUserByCustomerId(customerId);
        if (user) {
          const isActive = subscription.status === 'active' || subscription.status === 'trialing';
          console.log('[TRACE] webhook - PATH: UPDATE subscription status, isActive:', isActive);
          const updatedUser = await updateUserByCustomerId(customerId, {
            stripeSubscriptionId: subscription.id,
            isSubscribed: isActive,
          });
          console.log('[TRACE] webhook - final user.isSubscribed after mutation:', updatedUser?.isSubscribed);
        } else {
          console.log('[TRACE] webhook - customer.subscription.updated - user not found for customerId:', customerId);
        }
        
        await markWebhookEventProcessed(event.id);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === 'string'
          ? subscription.customer
          : subscription.customer.id;

        console.log('[TRACE] webhook - customer.subscription.deleted - customerId:', customerId);

        const user = await getUserByCustomerId(customerId);
        if (user) {
          console.log('[TRACE] webhook - PATH: UPDATE existing user (set isSubscribed: false)');
          const updatedUser = await updateUserByCustomerId(customerId, {
            isSubscribed: false,
          });
          console.log('[TRACE] webhook - final user.isSubscribed after mutation:', updatedUser?.isSubscribed);
        } else {
          console.log('[TRACE] webhook - customer.subscription.deleted - user not found for customerId:', customerId);
        }
        
        await markWebhookEventProcessed(event.id);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.subscription && invoice.customer) {
          const customerId = typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer.id;

          console.log('[TRACE] webhook - invoice.payment_failed - customerId:', customerId);

          const user = await getUserByCustomerId(customerId);
          if (user) {
            // Check subscription status - might still be active if retry succeeds
            const subscriptionId = typeof invoice.subscription === 'string'
              ? invoice.subscription
              : invoice.subscription.id;
            
            try {
              const subscription = await stripe.subscriptions.retrieve(subscriptionId);
              const isActive = subscription.status === 'active' || subscription.status === 'trialing';
              console.log('[TRACE] webhook - PATH: UPDATE (payment failed, checking subscription status)');
              const updatedUser = await updateUserByCustomerId(customerId, {
                isSubscribed: isActive,
              });
              console.log('[TRACE] webhook - final user.isSubscribed after mutation:', updatedUser?.isSubscribed);
            } catch (err) {
              console.error('[TRACE] webhook - error retrieving subscription:', err);
              // If subscription retrieval fails, set to false
              const updatedUser = await updateUserByCustomerId(customerId, {
                isSubscribed: false,
              });
              console.log('[TRACE] webhook - set isSubscribed: false due to error');
            }
          } else {
            console.log('[TRACE] webhook - invoice.payment_failed - user not found for customerId:', customerId);
          }
        }
        
        await markWebhookEventProcessed(event.id);
        break;
      }

      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.subscription && invoice.customer) {
          const customerId = typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer.id;

          console.log('[TRACE] webhook - invoice.paid - customerId:', customerId);

          const user = await getUserByCustomerId(customerId);
          if (user) {
            console.log('[TRACE] webhook - PATH: UPDATE existing user (set isSubscribed: true)');
            const updatedUser = await updateUserByCustomerId(customerId, {
              isSubscribed: true,
            });
            console.log('[TRACE] webhook - final user.isSubscribed after mutation:', updatedUser?.isSubscribed);
          } else {
            console.log('[TRACE] webhook - invoice.paid - user not found for customerId:', customerId);
          }
        }
        
        await markWebhookEventProcessed(event.id);
        break;
      }

      default:
        console.log('[TRACE] webhook - Unhandled event type:', event.type);
        // Still mark as processed to avoid reprocessing
        await markWebhookEventProcessed(event.id);
    }

    console.log('[TRACE] webhook - END handler (success)', Date.now() - webhookStartTime, 'ms');
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[TRACE] webhook - END handler (error)', Date.now() - webhookStartTime, 'ms');
    console.error('[TRACE] webhook - ERROR details:', error);
    console.error('Webhook handler error:', error);
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    );
  }
}
