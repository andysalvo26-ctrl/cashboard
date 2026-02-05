# Auth Audit — V7.3

**Date:** 2026-01-30  
**Purpose:** Audit current auth implementation before email+password upgrade

---

## 1. Current Auth Routes

| Route | File | Purpose |
|-------|------|---------|
| `/login` | `app/login/page.tsx` | Magic link login (OTP) |
| `/auth/callback` | `app/auth/callback/route.ts` | Handles magic link callback, exchanges code for session |

**Missing Routes (to be added in V7.3):**
- `/auth/update-password` — Set new password after reset email

---

## 2. Current Sign-In Implementation

**Location:** `app/login/page.tsx`

**Method:** `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo } })`

**Issues:**
- Magic-link only — no password option
- OTP expires quickly → user confusion
- Rate limits hit easily during testing
- Cooldown logic added but UX still confusing

**Supabase Client Used:** `lib/supabase/client.ts` → `createBrowserClient()`

---

## 3. Middleware Protection

**Location:** `middleware.ts`

**Protected Routes:** All routes except:
- `/login`
- `/auth/*`
- `/_next/*`
- Static assets (`.ico`, `.png`, etc.)
- `/api/*` (handled separately — returns 401, not redirect)

**Auth Check:** Uses `supabase.auth.getUser()` to verify session.

**Redirect:** Unauthenticated users → `/login?redirect=[originalPath]`

**Note:** Middleware will work with email+password auth — no changes needed.

---

## 4. Environment Variables

| Variable | Purpose | Required |
|----------|---------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key | Yes |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL for redirects | Optional (defaults to localhost:3000) |

**Files using these:**
- `lib/env.ts` — exports `SUPABASE_URL`, `SUPABASE_ANON_KEY`
- `lib/supabase/client.ts` — browser client
- `lib/supabase/server.ts` — server client
- `middleware.ts` — route protection

---

## 5. Current Auth Flow

```
User visits / (protected)
    ↓
Middleware: No session → redirect to /login?redirect=/
    ↓
User enters email, clicks "Continue with email"
    ↓
signInWithOtp() sends magic link email
    ↓
User clicks link in email
    ↓
/auth/callback receives code, exchanges for session
    ↓
Redirect to / → /c/[threadId]
```

---

## 6. Problems with Current Implementation

| Problem | Impact | Fix |
|---------|--------|-----|
| Magic link only | Unfamiliar to users | Add email+password |
| OTP expires in 60s | "Link expired" errors | Password doesn't expire |
| Rate limits | "Too many emails" errors | Password has no email limit |
| Tab switching | Poor UX | Password is in-place |
| No password reset | Can't recover account | Add reset flow |

---

## 7. RLS Status (Pre-Check)

**Tables to verify in Supabase Dashboard:**
- `threads` — needs `user_id = auth.uid()` policy
- `messages` — needs `user_id = auth.uid()` policy
- `sources` — needs `user_id = auth.uid()` policy
- `thread_sources` — needs `user_id = auth.uid()` policy
- `source_threads` — needs `user_id = auth.uid()` policy

**Server-side:** All `lib/db.ts` functions filter by `user_id` ✅

**Action:** User must verify RLS policies in Supabase Dashboard.

---

## 8. V7.3 Requirements Summary

### Must Add
1. Email + password sign in (`signInWithPassword`)
2. Email + password sign up (`signUp`)
3. Password reset request (`resetPasswordForEmail`)
4. Password update page (`/auth/update-password`)
5. Branded email templates (confirm + reset)
6. User-friendly error messages

### Must Keep
- Middleware protection (unchanged)
- `/auth/callback` route (unchanged)
- Brand styling (unchanged)
- No dashboard (unchanged)

### Must Remove from UI
- Magic link as primary flow (hide, don't delete)

---

**End of Audit**
