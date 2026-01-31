import { db } from './db';

export interface User {
  id: string;
  email?: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  stripeAccountId?: string;
  isSubscribed: boolean;
  createdAt: Date;
}

export async function getUserByToken(token: string): Promise<User | undefined> {
  console.log('[TRACE] devStore.getUserByToken - looking up token:', token.substring(0, 8) + '...');
  const user = await db.user.findUnique({
    where: { sessionToken: token },
  });

  console.log('[TRACE] devStore.getUserByToken - DB result:', user ? `found user.id=${user.id}, isSubscribed=${user.isSubscribed}` : 'NOT FOUND');

  if (!user) {
    return undefined;
  }

  return {
    id: user.id,
    email: user.email || undefined,
    stripeCustomerId: user.stripeCustomerId,
    stripeSubscriptionId: user.stripeSubscriptionId,
    stripeAccountId: user.stripeAccountId || undefined,
    isSubscribed: user.isSubscribed,
    createdAt: user.createdAt,
  };
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const user = await db.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!user) {
    return undefined;
  }

  return {
    id: user.id,
    email: user.email || undefined,
    stripeCustomerId: user.stripeCustomerId,
    stripeSubscriptionId: user.stripeSubscriptionId,
    stripeAccountId: user.stripeAccountId || undefined,
    isSubscribed: user.isSubscribed,
    createdAt: user.createdAt,
  };
}

export async function getUserByCustomerId(customerId: string): Promise<User | undefined> {
  const user = await db.user.findUnique({
    where: { stripeCustomerId: customerId },
  });

  if (!user) {
    return undefined;
  }

  return {
    id: user.id,
    email: user.email || undefined,
    stripeCustomerId: user.stripeCustomerId,
    stripeSubscriptionId: user.stripeSubscriptionId,
    stripeAccountId: user.stripeAccountId || undefined,
    isSubscribed: user.isSubscribed,
    createdAt: user.createdAt,
  };
}

export async function updateUser(token: string, updates: Partial<User>): Promise<User | undefined> {
  const user = await db.user.findUnique({
    where: { sessionToken: token },
  });

  if (!user) {
    return undefined;
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      email: updates.email?.toLowerCase(),
      stripeAccountId: updates.stripeAccountId,
      isSubscribed: updates.isSubscribed ?? user.isSubscribed,
    },
  });

  return {
    id: updated.id,
    email: updated.email || undefined,
    stripeCustomerId: updated.stripeCustomerId,
    stripeSubscriptionId: updated.stripeSubscriptionId,
    stripeAccountId: updated.stripeAccountId || undefined,
    isSubscribed: updated.isSubscribed,
    createdAt: updated.createdAt,
  };
}

export async function updateUserByCustomerId(
  customerId: string,
  updates: Partial<User>
): Promise<User | undefined> {
  console.log('[TRACE] devStore.updateUserByCustomerId - START', { customerId, updates });
  
  const user = await db.user.findUnique({
    where: { stripeCustomerId: customerId },
  });

  console.log('[TRACE] devStore.updateUserByCustomerId - user found?', !!user, user ? `id=${user.id}, current isSubscribed=${user.isSubscribed}` : '');

  if (!user) {
    console.log('[TRACE] devStore.updateUserByCustomerId - user not found, returning undefined');
    return undefined;
  }

  console.log('[TRACE] devStore.updateUserByCustomerId - BEFORE update: isSubscribed=', user.isSubscribed);
  console.log('[TRACE] devStore.updateUserByCustomerId - update data:', { 
    isSubscribed: updates.isSubscribed ?? user.isSubscribed,
    email: updates.email?.toLowerCase(),
    stripeAccountId: updates.stripeAccountId,
  });

  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      email: updates.email?.toLowerCase(),
      stripeCustomerId: updates.stripeCustomerId || user.stripeCustomerId,
      stripeSubscriptionId: updates.stripeSubscriptionId || user.stripeSubscriptionId,
      stripeAccountId: updates.stripeAccountId,
      isSubscribed: updates.isSubscribed ?? user.isSubscribed,
    },
  });

  console.log('[TRACE] devStore.updateUserByCustomerId - AFTER update: isSubscribed=', updated.isSubscribed);
  console.log('[TRACE] devStore.updateUserByCustomerId - updated user.id:', updated.id);

  return {
    id: updated.id,
    email: updated.email || undefined,
    stripeCustomerId: updated.stripeCustomerId,
    stripeSubscriptionId: updated.stripeSubscriptionId,
    stripeAccountId: updated.stripeAccountId || undefined,
    isSubscribed: updated.isSubscribed,
    createdAt: updated.createdAt,
  };
}

export async function createOrUpdateUserFromCheckout(
  customerId: string,
  subscriptionId: string,
  email?: string
): Promise<{ user: User; token: string }> {
  console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - START', { customerId, subscriptionId, email });
  
  // Try to find existing user by customerId or email
  console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - searching for existing user...');
  let user = await db.user.findFirst({
    where: {
      OR: [
        { stripeCustomerId: customerId },
        ...(email ? [{ email: email.toLowerCase() }] : []),
      ],
    },
  });

  console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - existing user found?', !!user, user ? `id=${user.id}, isSubscribed=${user.isSubscribed}` : '');

  if (user) {
    // Update existing user
    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - PATH: UPDATE existing user.id:', user.id);
    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - BEFORE update: isSubscribed=', user.isSubscribed);
    
    const updated = await db.user.update({
      where: { id: user.id },
      data: {
        email: email?.toLowerCase() || user.email,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        isSubscribed: true,
      },
    });

    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - AFTER update: isSubscribed=', updated.isSubscribed);

    // Generate new session token
    const token = `token_${Date.now()}_${Math.random().toString(36).substr(2, 32)}`;
    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - generating new token:', token.substring(0, 8) + '...');
    
    await db.user.update({
      where: { id: updated.id },
      data: { sessionToken: token },
    });

    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - token stored in DB for user.id:', updated.id);

    return {
      user: {
        id: updated.id,
        email: updated.email || undefined,
        stripeCustomerId: updated.stripeCustomerId!,
        stripeSubscriptionId: updated.stripeSubscriptionId!,
        stripeAccountId: updated.stripeAccountId || undefined,
        isSubscribed: updated.isSubscribed,
        createdAt: updated.createdAt,
      },
      token,
    };
  } else {
    // Create new user
    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - PATH: CREATE new user');
    const token = `token_${Date.now()}_${Math.random().toString(36).substr(2, 32)}`;
    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - generating token for new user:', token.substring(0, 8) + '...');
    
    const created = await db.user.create({
      data: {
        email: email?.toLowerCase(),
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        sessionToken: token,
        isSubscribed: true,
      },
    });

    console.log('[TRACE] devStore.createOrUpdateUserFromCheckout - created user.id:', created.id, 'isSubscribed:', created.isSubscribed);

    return {
      user: {
        id: created.id,
        email: created.email || undefined,
        stripeCustomerId: created.stripeCustomerId!,
        stripeSubscriptionId: created.stripeSubscriptionId!,
        stripeAccountId: created.stripeAccountId || undefined,
        isSubscribed: created.isSubscribed,
        createdAt: created.createdAt,
      },
      token,
    };
  }
}

export async function setSessionTokenForUser(userId: string): Promise<string> {
  const token = `token_${Date.now()}_${Math.random().toString(36).substr(2, 32)}`;
  await db.user.update({
    where: { id: userId },
    data: { sessionToken: token },
  });
  return token;
}

// Create/update user WITHOUT generating a session token (for webhooks)
export async function createOrUpdateUserWithoutToken(
  customerId: string,
  subscriptionId: string,
  email?: string
): Promise<User> {
  console.log('[TRACE] devStore.createOrUpdateUserWithoutToken - START', { customerId, subscriptionId, email });
  
  let user = await db.user.findFirst({
    where: {
      OR: [
        { stripeCustomerId: customerId },
        ...(email ? [{ email: email.toLowerCase() }] : []),
      ],
    },
  });

  console.log('[TRACE] devStore.createOrUpdateUserWithoutToken - existing user found?', !!user);

  if (user) {
    console.log('[TRACE] devStore.createOrUpdateUserWithoutToken - PATH: UPDATE existing user.id:', user.id);
    const updated = await db.user.update({
      where: { id: user.id },
      data: {
        email: email?.toLowerCase() || user.email,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        isSubscribed: true,
      },
    });
    console.log('[TRACE] devStore.createOrUpdateUserWithoutToken - updated isSubscribed:', updated.isSubscribed);
    
    return {
      id: updated.id,
      email: updated.email || undefined,
      stripeCustomerId: updated.stripeCustomerId,
      stripeSubscriptionId: updated.stripeSubscriptionId,
      stripeAccountId: updated.stripeAccountId || undefined,
      isSubscribed: updated.isSubscribed,
      createdAt: updated.createdAt,
    };
  } else {
    console.log('[TRACE] devStore.createOrUpdateUserWithoutToken - PATH: CREATE new user (no token)');
    const created = await db.user.create({
      data: {
        email: email?.toLowerCase(),
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        sessionToken: null, // Webhook doesn't set token
        isSubscribed: true,
      },
    });
    console.log('[TRACE] devStore.createOrUpdateUserWithoutToken - created user.id:', created.id, 'isSubscribed:', created.isSubscribed);
    
    return {
      id: created.id,
      email: created.email || undefined,
      stripeCustomerId: created.stripeCustomerId,
      stripeSubscriptionId: created.stripeSubscriptionId,
      stripeAccountId: created.stripeAccountId || undefined,
      isSubscribed: created.isSubscribed,
      createdAt: created.createdAt,
    };
  }
}

// Legacy functions for backward compatibility (now async)
export async function createUser(data: {
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  email?: string;
}): Promise<{ user: User; token: string }> {
  return createOrUpdateUserFromCheckout(
    data.stripeCustomerId,
    data.stripeSubscriptionId,
    data.email
  );
}

export async function createTokenForUser(user: User): Promise<string> {
  return setSessionTokenForUser(user.id);
}

// Webhook idempotency: check if event already processed
export async function isWebhookEventProcessed(eventId: string): Promise<boolean> {
  const existing = await db.webhookEvent.findUnique({
    where: { eventId },
  });
  return !!existing?.processed;
}

// Mark webhook event as processed
export async function markWebhookEventProcessed(eventId: string): Promise<void> {
  await db.webhookEvent.upsert({
    where: { eventId },
    create: {
      eventId,
      processed: true,
    },
    update: {
      processed: true,
    },
  });
}
