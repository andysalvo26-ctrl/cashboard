# Supabase Authentication Setup

This document describes the Supabase authentication implementation for Threadline.

## Environment Variables Required

Add these to your `.env.local` file:

```bash
# Supabase (REQUIRED)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# OpenAI (optional - for LLM features)
OPENAI_API_KEY=your-openai-key
```

## Setup Steps

1. **Create a Supabase project** at https://supabase.com
2. **Get your project URL and anon key** from Project Settings > API
3. **Add environment variables** to `.env.local`
4. **Configure Supabase Auth:**
   - Go to Authentication > URL Configuration
   - Add your site URL (e.g., `http://localhost:3000` for dev)
   - Add redirect URL: `http://localhost:3000/auth/callback`

## Files Added

- `lib/supabase/client.ts` - Browser client for client components
- `lib/supabase/server.ts` - Server client for Server Components and API routes
- `lib/supabase/auth.ts` - Helper functions for API routes (`getCurrentUser()`, `requireAuth()`)
- `middleware.ts` - Protects all routes except `/login` and static assets
- `app/login/page.tsx` - Email magic link sign-in page
- `app/auth/callback/route.ts` - Handles OAuth callback after email link click

## Usage in API Routes

```typescript
import { getCurrentUser, requireAuth } from '@/lib/supabase/auth';

// Get current user (returns null if not authenticated)
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  // user.id, user.email available
}

// Require authentication (throws 401 if not authenticated)
export async function POST() {
  const user = await requireAuth();
  // user.id, user.email available
}
```

## How It Works

1. **Unauthenticated users** are redirected to `/login`
2. **User enters email** and receives magic link
3. **User clicks link** → redirected to `/auth/callback`
4. **Callback exchanges code for session** → redirects to original destination (or `/`)
5. **Middleware checks auth** on every request
6. **Authenticated users** can access all routes

## Protected Routes

All routes are protected by default except:
- `/login` - Sign-in page
- `/auth/callback` - OAuth callback handler
- Static assets (`/_next/*`, images, etc.)

## Next Steps

After authentication is working, you'll need to:
1. Update storage layer to be user-scoped (currently file-based JSON is shared)
2. Add user ID to threads, messages, and artifacts
3. Filter data by user ID in API routes
