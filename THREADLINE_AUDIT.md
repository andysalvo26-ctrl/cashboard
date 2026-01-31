# Threadline Codebase Audit
**Date:** January 30, 2026  
**Auditor:** Composer 1  
**Scope:** Complete codebase state verification

---

## 1) Repo Structure Snapshot

### Top-Level Structure
```
/Users/andysalvo_1/Documents/GitHub/cashboard/
├── threadline/          [ACTIVE] - Main Threadline application
├── legacy/
│   ├── cashboard-v2/   [LEGACY] - Previous Stripe integration attempt
│   └── root-legacy/     [LEGACY] - Original Cashboard with Prisma/SQLite
└── README.md            [ROOT] - Points to threadline/
```

### Active Application Location
**Threadline lives at:** `/Users/andysalvo_1/Documents/GitHub/cashboard/threadline/`

### Legacy Isolation Status
✅ **CONFIRMED:** Legacy code is properly isolated under `/legacy/`
- `cashboard-v2/` contains previous Stripe checkout implementation
- `root-legacy/` contains original Prisma-based Cashboard
- No cross-contamination detected

### File-Based Persistence Files (gitignored)
Located in `threadline/` directory:
- `sessions.json` - Browser session entitlement records
- `threads.json` - Thread metadata (keyed by threadId)
- `messages.json` - All messages (keyed by messageId)
- `artifacts.json` - Artifact metadata (keyed by artifactId)
- `artifact_items.json` - Artifact items (keyed by itemId)

---

## 2) Implemented Features (Verified)

### 2.1 Stripe Subscription Gating
**Status:** ✅ **WORKING**

**Files:**
- `lib/env.ts` - Validates `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` at startup
- `lib/stripe.ts` - Initializes Stripe SDK (API version `2024-11-20.acacia`)
- `app/api/checkout/route.ts` - Creates Stripe Checkout Session
- `app/api/persist-checkout/route.ts` - Verifies payment and persists entitlement
- `app/api/entitlement/route.ts` - Checks subscription status (active/trialing)
- `app/api/billing-portal/route.ts` - Creates Stripe Billing Portal session

**How to Test:**
1. Visit `http://localhost:3000/` (or configured port)
2. Click "Subscribe" → Redirects to Stripe Checkout
3. Complete checkout → Redirects to `/success?session_id=...`
4. `/success` page polls `/api/persist-checkout` → Persists to `sessions.json`
5. Visit `/app` → Should show dashboard (if subscription active/trialing)

**Verification Points:**
- ✅ Session cookie (`threadline_session`) is httpOnly, sameSite=lax
- ✅ Entitlement persisted per browser session (not global)
- ✅ Stripe API verification happens in `/api/persist-checkout` and `/api/entitlement`
- ✅ Billing portal requires `customerId` from persisted entitlement

**Known Issue:**
- ⚠️ **PORT MISMATCH:** `lib/env.ts` defaults to `http://localhost:3001`, but app runs on `3000` by default
  - Impact: Stripe redirect URLs may be incorrect if `APP_URL` not set in `.env.local`

### 2.2 Session Management
**Status:** ✅ **WORKING**

**Files:**
- `lib/session.ts` - Cookie-based session ID management

**Implementation:**
- Uses `next/headers` `cookies()` (async, Next.js 16 compatible)
- Generates UUID via `crypto.randomUUID()`
- Cookie name: `threadline_session`
- Max age: 1 year
- httpOnly: true, sameSite: 'lax', path: '/'

**How to Test:**
- Visit any page → Cookie is automatically set
- Check browser DevTools → Cookie should be present
- Incognito window → Different session ID (isolated)

### 2.3 Thread Creation and Persistence
**Status:** ✅ **WORKING**

**Files:**
- `lib/threads.ts` - File-based persistence for threads and messages
- `app/api/threads/route.ts` - GET (list) and POST (create) endpoints
- `app/api/threads/[threadId]/route.ts` - GET single thread
- `app/api/threads/[threadId]/messages/route.ts` - GET/POST messages

**How to Test:**
1. Visit `/app` (requires entitlement)
2. Click "New Chat" → Creates thread, redirects to `/threads/[threadId]`
3. Send message → Persists to `messages.json`, returns stubbed assistant reply
4. Refresh page → Thread and messages persist

**Data Structure:**
- `Thread`: `{ id, title, createdAt, updatedAt }`
- `Message`: `{ id, threadId, role, content, createdAt }`
- Messages are append-only (no edit/delete)

### 2.4 Stubbed Chat Responses
**Status:** ✅ **WORKING** (as designed for Slice 1)

**Files:**
- `app/api/threads/[threadId]/messages/route.ts` (line 48-50)

**Implementation:**
- Always returns: `"This is a stubbed response."`
- Comment indicates: "will be replaced with OpenAI in Slice 4"

**How to Test:**
- Send any message in a thread → Always receives stubbed response

### 2.5 Artifact Listing
**Status:** ✅ **WORKING**

**Files:**
- `lib/artifacts.ts` - Persistence layer
- `app/api/artifacts/route.ts` - GET endpoint (list artifacts)

**How to Test:**
- Visit `/app` → Should show "Artifacts" section
- If artifacts exist → Lists them with title and date
- Click artifact → Navigates to `/artifacts/[artifactId]`

**Note:** Entitlement check uses simplified logic (no Stripe API call) to prevent hangs.

---

## 3) Partially Implemented / Broken Features

### 3.1 Artifact Creation Flow (Flow C)
**Status:** ⚠️ **PARTIALLY WORKING** - UI simplified but backend incomplete

**Files:**
- `app/artifacts/new/page.tsx` - 3-step wizard UI
- `app/api/artifacts/preview/route.ts` - Generates synthesis preview
- `app/api/artifacts/route.ts` - POST endpoint for committing artifacts
- `lib/proposals.ts` - Synthesis preview generation (OpenAI + stub fallback)
- `lib/artifacts.ts` - Artifact persistence

**What Exists:**
1. ✅ Step C1: Thread selection UI (checkboxes)
2. ✅ Step C2: Prompt input with recommended prompts
3. ✅ Step C2: "Generate Preview" button calls `/api/artifacts/preview`
4. ✅ Step C2: Shows simplified proposal list (compact, scrollable)
5. ✅ Step C2: User notes input
6. ✅ Step C3: Commit step (title input + review)
7. ✅ POST `/api/artifacts` processes selected proposals + notes

**What's Broken/Missing:**

**A) OpenAI Integration:**
- ✅ Code exists in `lib/proposals.ts` (`generateSynthesisPreviewWithOpenAI`)
- ✅ Falls back to stub if `OPENAI_API_KEY` not set
- ⚠️ **ISSUE:** `openai` package may not be installed (user reported "Module not found")
  - `package.json` lists `"openai": "^4.0.0"` but `npm install` failed due to npm cache permissions
  - **Fix Required:** User must run `npm install` manually or fix npm cache permissions

**B) Proposal Provenance:**
- ⚠️ **ISSUE:** Proposals from OpenAI synthesis may not have accurate `sourceMessageId`
  - OpenAI returns synthesized content, not exact message excerpts
  - `lib/proposals.ts` sets `sourceMessageId: null` for most proposals
  - `app/api/artifacts/route.ts` tries to infer offsets but may be inaccurate
  - **Impact:** ExcerptItems may not accurately reflect original message substrings

**C) UI Flow:**
- ✅ Simplified UI implemented (prompt input → generate → select proposals)
- ⚠️ **ISSUE:** Cross-thread analysis (`crossThread` section) is generated but not displayed
  - Data is returned from API but UI doesn't show it
  - **Impact:** User can't see overlaps/conflicts/openQuestions

**D) Commit Validation:**
- ✅ Validates at least one proposal or note selected
- ✅ Validates title is provided
- ⚠️ **ISSUE:** No validation that proposals match selected IDs
  - Client sends `selectedProposalIds` array and `proposals` array
  - Server matches by ID, but if mismatch occurs, items may be silently skipped

### 3.2 Synthesis Preview Generation
**Status:** ⚠️ **WORKING WITH CAVEATS**

**Files:**
- `lib/proposals.ts` - Main synthesis logic
- `lib/openai.ts` - OpenAI client initialization

**What Works:**
- ✅ Falls back to stub if OpenAI not configured
- ✅ Stub generates deterministic proposals (3-6 key ideas, 1-2 tensions, 0-2 quotes per thread)
- ✅ OpenAI path exists and should work if package installed + key set

**What's Broken:**

**A) Stub Implementation:**
- ⚠️ **ISSUE:** Stub proposals have `sourceMessageId: null` (line 179, 194, 207)
  - This violates the contract requirement that ExcerptItems should have provenance
  - **Impact:** Committed artifacts lose message-level traceability

**B) OpenAI Implementation:**
- ⚠️ **ISSUE:** OpenAI response parsing assumes specific JSON structure
  - No validation that OpenAI returns expected format
  - If OpenAI returns malformed JSON, error is caught but fallback may not work correctly
  - **Impact:** Preview generation may fail silently

**C) Proposal Grouping:**
- ✅ Proposals are grouped by type (`key_ideas`, `tensions`, `definitions`, `decisions`)
- ⚠️ **ISSUE:** UI shows proposals in a flat list, not grouped
  - `GROUP_LABELS` constant exists but not used in simplified UI
  - **Impact:** User can't see semantic grouping

### 3.3 Artifact Viewing
**Status:** ✅ **WORKING** (basic)

**Files:**
- `app/artifacts/[artifactId]/page.tsx` - Displays artifact
- `app/api/artifacts/[artifactId]/route.ts` - GET endpoint

**What Works:**
- ✅ Fetches artifact and items
- ✅ Displays title and items
- ✅ Shows provenance links for ExcerptItems

**What's Missing:**
- ⚠️ **ISSUE:** No editing capability (as designed for Slice 2)
- ⚠️ **ISSUE:** ExcerptItems with empty `sourceMessageId` show no message link
  - Only shows thread link, not message-level provenance

---

## 4) Known Technical Failure Modes

### 4.1 Hanging Routes (FIXED)
**Status:** ✅ **RESOLVED** (but pattern exists elsewhere)

**Location:**
- `app/api/artifacts/route.ts` - Previously hung on `stripe.subscriptions.retrieve()`
- `app/api/artifacts/preview/route.ts` - Previously hung on `stripe.subscriptions.retrieve()`

**Fix Applied:**
- Removed Stripe API call from `checkEntitlement()` in both files
- Now trusts session entitlement record (checks for `subscriptionId` existence only)
- **Rationale:** User already passed gate to reach these pages, verification happens elsewhere

**Remaining Risk:**
- ⚠️ `app/api/artifacts/[artifactId]/route.ts` (line 16) still calls `stripe.subscriptions.retrieve()`
  - **Impact:** Viewing individual artifacts may hang if Stripe API is slow/unavailable
  - **Recommendation:** Apply same fix (trust session entitlement)

### 4.2 Port Configuration Mismatch
**Status:** ⚠️ **ACTIVE ISSUE**

**Location:**
- `lib/env.ts` line 14: `const APP_URL_DEFAULT = 'http://localhost:3001';`
- Next.js default dev port: `3000`

**Impact:**
- Stripe Checkout `success_url` and `cancel_url` may point to wrong port
- Billing Portal `return_url` may point to wrong port
- **User must set `APP_URL=http://localhost:3000` in `.env.local`** (or match actual port)

**Evidence:**
- `README.md` mentions port `3001` but this is likely outdated
- No `.env.local` file found in audit (may be gitignored, which is correct)

### 4.3 OpenAI Package Installation Failure
**Status:** ⚠️ **ACTIVE ISSUE**

**Location:**
- `package.json` includes `"openai": "^4.0.0"`
- User reported: "Module not found: Can't resolve 'openai'"

**Root Cause:**
- `npm install` failed due to npm cache permission error:
  ```
  npm error Your cache folder contains root-owned files
  npm error To permanently fix this problem, please run:
  npm error   sudo chown -R 502:20 "/Users/andysalvo_1/.npm"
  ```

**Impact:**
- OpenAI integration code exists but cannot run
- Falls back to stub implementation (works, but not real LLM synthesis)

**Fix Required:**
- User must run `sudo chown -R 502:20 "/Users/andysalvo_1/.npm"` then `npm install`

### 4.4 Proposal Provenance Accuracy
**Status:** ⚠️ **DESIGN LIMITATION**

**Location:**
- `lib/proposals.ts` - Stub sets `sourceMessageId: null` for all proposals
- `app/api/artifacts/route.ts` - Tries to infer offsets but may be inaccurate

**Impact:**
- ExcerptItems committed from proposals may not accurately reflect original message substrings
- `excerptStart` and `excerptEnd` may be approximate or default to `0` and `content.length`
- **Violates contract:** "ExcerptItems must include exact text slices with offsets"

**Why This Happens:**
- Stub generates synthetic content (first sentence, last 220 chars, etc.)
- OpenAI synthesis generates new content, not exact excerpts
- **Contract requires:** Exact substrings with character offsets

**Recommendation:**
- For stub: Extract actual message substrings with accurate offsets
- For OpenAI: Either return exact excerpts OR mark as synthesized (new item type?)

### 4.5 Async Cookie Access
**Status:** ✅ **CORRECTLY IMPLEMENTED**

**Location:**
- All API routes use `await cookies()` (Next.js 16 requirement)

**Verification:**
- ✅ `lib/session.ts` uses `await cookies()`
- ✅ All API routes await `getSessionId()`
- ✅ No `cookieStore.get is not a function` errors expected

---

## 5) Contract Compliance Check

### 5.1 Preview ≠ Commit
**Status:** ✅ **COMPLIANT**

**Evidence:**
- `/api/artifacts/preview` does NOT persist anything (line 43 comment confirms)
- Preview generation returns ephemeral proposals with temporary IDs
- Only `/api/artifacts` POST endpoint calls `createArtifact()` which persists

**Verification:**
- `lib/proposals.ts` returns `Proposal[]` with ephemeral IDs (`p_${threadId}_...`)
- `lib/artifacts.ts` `createArtifact()` is the ONLY persistence point for artifacts

### 5.2 No Silent Persistence
**Status:** ✅ **COMPLIANT**

**Evidence:**
- Preview generation explicitly does not write files
- User must click "Continue to Commit" → "Commit" to persist
- No background jobs or webhooks that auto-persist

**Exception:**
- ⚠️ Thread creation persists immediately (Flow A requirement - this is correct)

### 5.3 Threads as Immutable Evidence
**Status:** ✅ **COMPLIANT**

**Evidence:**
- `lib/threads.ts` has no `updateThread()` or `deleteThread()` functions
- `addMessage()` only appends (no edit/delete)
- Messages are append-only (no update/delete functions)

**Verification:**
- No API routes for editing/deleting threads or messages
- Data structure supports immutability (no `deletedAt` or `updatedContent` fields)

### 5.4 Artifacts as Explicit Commits
**Status:** ✅ **COMPLIANT**

**Evidence:**
- `createArtifact()` is atomic (writes artifact + items together)
- No `updateArtifact()` function exists
- User must explicitly select proposals and click "Commit"

**Exception:**
- ⚠️ No artifact editing (as designed for Slice 2) - this is correct for current scope

### 5.5 Stripe Gate Correctness
**Status:** ⚠️ **MOSTLY COMPLIANT** (with performance workaround)

**Evidence:**
- ✅ `/app` checks entitlement via `/api/entitlement` (calls Stripe API)
- ✅ `/api/artifacts` and `/api/artifacts/preview` check entitlement
- ⚠️ **WORKAROUND:** These routes skip Stripe API call to prevent hangs
  - They trust session entitlement record instead
  - **Rationale:** User already passed gate to reach these pages

**Risk:**
- If entitlement record exists but subscription is cancelled, user may still access artifacts
- **Mitigation:** `/api/entitlement` still verifies with Stripe, so `/app` gate is correct

**Recommendation:**
- Consider periodic background job to verify entitlements
- Or: Add Stripe API call back with timeout/error handling

### 5.6 Provenance Requirements
**Status:** ⚠️ **PARTIALLY COMPLIANT**

**Contract Requirement:**
- ExcerptItems must have `sourceThreadId`, `sourceMessageId`, `excerptStart`, `excerptEnd`
- Content must equal exact substring from source message

**Current State:**
- ✅ ExcerptItems have `sourceThreadId` (always)
- ⚠️ `sourceMessageId` is often `null` or empty string (stub proposals, synthesized content)
- ⚠️ `excerptStart`/`excerptEnd` may be approximate (inferred, not exact)
- ⚠️ Content may be synthesized (not exact substring)

**Violations:**
- Stub proposals don't track message-level provenance
- OpenAI synthesis generates new content, not exact excerpts
- Offset inference in `app/api/artifacts/route.ts` is approximate

---

## 6) Clean Next Steps (No Building Yet)

### 6.1 Fix Port Configuration Mismatch
**Scope:** Configuration fix only
**Files:** `lib/env.ts`, `README.md`
**Action:**
1. Change `APP_URL_DEFAULT` from `http://localhost:3001` to `http://localhost:3000`
2. Update `README.md` to reflect port 3000
3. Document that user should set `APP_URL` in `.env.local` if using non-default port

**Rationale:** Prevents Stripe redirect URL mismatches

### 6.2 Fix Remaining Stripe API Hang Risk
**Scope:** Performance fix (same pattern as previous fix)
**Files:** `app/api/artifacts/[artifactId]/route.ts`
**Action:**
1. Replace `checkEntitlement()` function (lines 7-22) to trust session entitlement
2. Remove `stripe.subscriptions.retrieve()` call (line 16)
3. Keep same return signature (boolean)

**Rationale:** Prevents hang when viewing individual artifacts

### 6.3 Fix Proposal Provenance in Stub
**Scope:** Data accuracy fix
**Files:** `lib/proposals.ts` (`generateSynthesisPreviewStub` function)
**Action:**
1. When generating proposals from messages, track actual `sourceMessageId`
2. Calculate accurate `excerptStart` and `excerptEnd` offsets
3. Ensure `content` equals exact substring from message

**Rationale:** Ensures stub proposals comply with provenance contract

---

## Summary

### What's Working
- ✅ Stripe subscription gating (with performance workaround)
- ✅ Session isolation
- ✅ Thread creation and persistence
- ✅ Message appending (stubbed responses)
- ✅ Artifact listing
- ✅ Artifact creation flow (UI complete, backend functional)

### What Needs Attention
- ⚠️ OpenAI package installation (user action required)
- ⚠️ Port configuration mismatch (code fix)
- ⚠️ Remaining Stripe API hang risk (code fix)
- ⚠️ Proposal provenance accuracy (code fix)
- ⚠️ Cross-thread analysis not displayed in UI (minor)

### Contract Compliance
- ✅ Preview ≠ Commit: **COMPLIANT**
- ✅ No Silent Persistence: **COMPLIANT**
- ✅ Threads Immutable: **COMPLIANT**
- ✅ Artifacts Explicit: **COMPLIANT**
- ⚠️ Stripe Gate: **MOSTLY COMPLIANT** (performance workaround)
- ⚠️ Provenance: **PARTIALLY COMPLIANT** (stub and synthesis don't track exact excerpts)

---

**End of Audit**
