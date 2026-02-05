# Decision 003: Email + Password as Primary Auth Method

**Date:** 2026-01-30  
**Status:** ACCEPTED  
**Context:** V7.3 Auth Upgrade

---

## Decision

Replace magic-link-only auth with **email + password** as the primary authentication method.

---

## Rationale

1. **User Expectation:** Most users expect email + password. Magic links feel unfamiliar.
2. **Reliability:** Magic links depend on email delivery timing; passwords work instantly.
3. **UX Friction:** Magic links require tab switching; passwords are typed in-place.
4. **Rate Limits:** OTP-based magic links hit Supabase rate limits quickly during testing.
5. **Professional Feel:** Password auth feels more "secure" to end users.

---

## Implementation

### Primary Flow (Visible in UI)
- **Sign In:** Email + password
- **Create Account:** Email + password + confirm password
- **Forgot Password:** Email → reset link → set new password

### Secondary Flow (Hidden but Supported)
- Magic link remains available via `signInWithOtp()` but is NOT exposed in UI
- Useful for passwordless login if added later

---

## Supabase Configuration Required

| Setting | Value |
|---------|-------|
| Email provider | Enabled |
| Email confirmations | **Disabled** for MVP (instant signup) |
| Password min length | 8 characters (Supabase default) |
| Site URL | `http://localhost:3000` (dev) / production URL |
| Redirect URLs | `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/update-password` |

---

## Email Confirmation Decision

**Disabled for MVP.** Rationale:
- Faster demo flow
- Users can start using app immediately
- Can enable later for production

If enabled later:
- User receives confirmation email after signup
- Must click link before accessing app
- Add `/auth/confirm` route to handle confirmation

---

## Routes Involved

| Route | Purpose |
|-------|---------|
| `/login` | Sign in + Create account + Forgot password |
| `/auth/callback` | OAuth and magic link callback (existing) |
| `/auth/update-password` | Set new password after reset email |

---

## References

- Supabase Auth Docs: https://supabase.com/docs/guides/auth
- V7.3 Implementation Plan

---

**End of Decision**
