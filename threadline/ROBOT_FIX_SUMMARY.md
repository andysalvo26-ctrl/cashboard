# Robot Run Fix Summary

## Problem
Robot test was failing because:
1. `new-chat-button` not found - robot stuck on paywall/entitlement check
2. `reports/` directory didn't exist, so artifacts couldn't be written

## Solution

### 1. Dev-Only Entitlement Bypass Endpoint
**File:** `app/api/debug/entitle/route.ts`

- Returns 404 in production
- In dev mode: grants entitlement by writing to `sessions.json` with fake subscription ID (`sub_dev_*`)
- Uses existing session mechanism (`getSessionId()`)
- Reuses `persistEntitlement()` helper

### 2. Entitlement Route Updated
**File:** `app/api/entitlement/route.ts`

- Added dev-only bypass: if subscription ID starts with `sub_dev_` and not in production, skip Stripe check
- Allows dev/test subscriptions to work without real Stripe API calls

### 3. Robot Test Updated
**File:** `tests/robot-run.spec.ts`

- Added step: "Grant dev entitlement" - calls `/api/debug/entitle` before navigating to `/app`
- Added step: "Navigate to app" - explicit navigation after entitlement granted
- Enhanced "Create new chat" step with fallback error handling:
  - If `new-chat-button` not found, dumps current URL and page content snippet
  - Fails with clear error message
- Ensures `reports/` directory exists before writing artifacts

### 4. Report Generator Updated
**File:** `scripts/robot-report.mjs`

- Ensures `reports/` directory exists before reading/writing

## Files Modified

1. `app/api/debug/entitle/route.ts` (NEW)
2. `app/api/entitlement/route.ts` (modified - added dev bypass)
3. `tests/robot-run.spec.ts` (modified - added entitlement grant step, error handling)
4. `scripts/robot-report.mjs` (modified - ensure reports dir exists)

## Testing

Run:
```bash
npm run robot:run
```

Expected:
- ✅ Test passes "Grant dev entitlement" step
- ✅ Test passes "Navigate to app" step  
- ✅ Test passes "Create new chat" step
- ✅ `reports/robot-run-latest.json` is created
- ✅ `reports/robot-run-*.md` is generated

## Notes

- The entitlement bypass only works in dev mode (NODE_ENV !== 'production')
- Fake subscription IDs use format `sub_dev_{timestamp}` to avoid conflicts
- The robot test now has better error messages if entitlement fails
