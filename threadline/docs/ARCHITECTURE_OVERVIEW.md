# Architecture Overview

**Last Updated:** 2026-01-30

## What Threadline Is

Threadline is a Next.js application that enables users to:
1. Create chat threads with an AI assistant
2. Synthesize multiple threads into durable "Pages" (documents)
3. Use Pages as explicit context in new chat threads

**Verified in code:** `app/app/page.tsx` (lines 1-50), `app/artifacts/new/page.tsx` (lines 1-100), `app/threads/[threadId]/page.tsx` (lines 1-50)

## Core Objects and Boundaries

### Threads
- **Purpose:** Conversation containers with AI assistant
- **Storage:** `threads.json` (file-based JSON)
- **Key fields:** `id`, `title`, `lastActivityAt`, `attachedPageIds`, `modelPreset`, `archived`
- **Verified in code:** `lib/threads.ts` (lines 7-17, 72-98)

### Pages (Artifacts)
- **Purpose:** Durable synthesis documents created from threads
- **Storage:** `artifacts.json` (file-based JSON)
- **Formats:** 
  - Newest: `pageDraft` (doc-like structure with sections)
  - Legacy: `blocks[]` (structured blocks with citations)
  - Legacy: `markdown` + `citations[]`
- **Verified in code:** `lib/artifacts.ts` (lines 7-16, 136-210)

### Messages
- **Purpose:** Individual user/assistant messages within threads
- **Storage:** `messages.json` (file-based JSON)
- **Key fields:** `id`, `threadId`, `role`, `content`, `createdAt`
- **Verified in code:** `lib/threads.ts` (lines 19-25, 157-188)

### Sessions
- **Purpose:** Browser session isolation (cookie-based)
- **Storage:** `sessions.json` (file-based JSON)
- **Key fields:** `stripeSessionId`, `subscriptionId`, `customerId`
- **Verified in code:** `lib/session.ts` (lines 1-24), `lib/entitlement.ts` (lines 6-84)

## Rendering + State Model

### Next.js App Router
- **Framework:** Next.js 16 (App Router)
- **Verified in code:** `package.json` (line 16), `next.config.ts` (lines 1-11)

### Server vs Client Components
- **Server Components:** Layouts, initial page renders
- **Client Components:** Interactive UI (`'use client'` directive)
- **Pattern:** Most pages are client components for interactivity
- **Verified in code:** `app/app/page.tsx` (line 1), `app/threads/[threadId]/page.tsx` (line 1), `app/artifacts/new/page.tsx` (line 1)

### Streaming
- **Implementation:** Server-Sent Events (SSE) for chat responses
- **Route:** `POST /api/threads/[threadId]/messages/stream`
- **Runtime:** Explicitly set to `nodejs` for streaming support
- **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 7, 74-263)

### State Management
- **Pattern:** React hooks (`useState`, `useEffect`, `useCallback`) for local state
- **No global state:** Each page manages its own state
- **Persistence:** Server-side file-based storage, client fetches on mount
- **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 42-50), `app/artifacts/new/page.tsx` (lines 76-109)

### Caching
- **API-level caching:** In-memory caches for suggestions and title generation
  - Page suggestions: 5-minute TTL (`app/api/page-suggestions/route.ts` lines 6-7)
  - Title suggestions: 10-minute TTL (`app/api/title-suggestion/route.ts` lines 6-7)
- **Model validation cache:** 5-minute TTL (`lib/ai/openai.ts` lines 42-44)
- **No CDN/edge caching:** All routes are dynamic
- **Verified in code:** `app/api/page-suggestions/route.ts` (lines 5-26), `app/api/title-suggestion/route.ts` (lines 5-29), `lib/ai/openai.ts` (lines 42-80)

## Persistence Model

### File-Based JSON Storage
- **Location:** Process working directory (`process.cwd()`)
- **Files:**
  - `threads.json` - Thread records (keyed by thread ID)
  - `messages.json` - Message records (keyed by message ID)
  - `artifacts.json` - Page/artifact records (keyed by artifact ID)
  - `artifact_items.json` - Legacy item records (keyed by item ID)
  - `sessions.json` - Entitlement records (keyed by browser session ID)
- **Verified in code:** `lib/threads.ts` (lines 4-5), `lib/artifacts.ts` (lines 4-5), `lib/entitlement.ts` (line 4)

### Concurrency
- **No locking:** File writes are atomic at OS level but no explicit locking
- **Race condition risk:** Concurrent writes to same file could corrupt JSON
- **Verified in code:** All write functions use `fs.writeFile` without locking (`lib/threads.ts` lines 47-49, `lib/artifacts.ts` lines 82-84)

### Transactions
- **None:** No transaction support; operations are independent
- **Partial failures:** If artifact creation succeeds but item creation fails, data can be inconsistent
- **Verified in code:** `lib/artifacts.ts` (lines 136-210) - separate write operations

### Migrations
- **Runtime migrations:** Performed on read operations
- **Thread migrations:** `lastActivityAt`, `archived`, `modelPreset` fields migrated on `getAllThreads()`
- **Legacy model field:** Migrated to `modelPreset` on read
- **Verified in code:** `lib/threads.ts` (lines 105-142)

## AI Integration

### Provider
- **Provider:** OpenAI only
- **SDK:** `openai` package v4.0.0+
- **Verified in code:** `package.json` (line 17), `lib/ai/openai.ts` (lines 8, 20-28)

### Model Selection
- **Presets:** User-facing presets ("fast", "balanced", "deep") mapped to model IDs
- **Thread-level:** Each thread has `modelPreset` field
- **Resolution:** Thread preset > env default > safe fallback
- **Verified in code:** `lib/ai/model-presets.ts` (lines 7-29, 37-63), `lib/threads.ts` (line 15)

### Model Validation
- **Caching:** Available models cached for 5 minutes
- **Fallback:** If model unavailable, falls back to safe default (`gpt-4o-mini`)
- **Verified in code:** `lib/ai/openai.ts` (lines 42-80, 120-155)

### Context Rules
- **Explicit context only:** Chat context built ONLY from attached Pages (Flow B)
- **No hidden context:** Thread history not included unless explicitly attached
- **Page context builder:** Extracts content from `pageDraft` or legacy `items`
- **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 13-72), `app/api/threads/[threadId]/messages/route.ts` (lines 13-72)

### Safety & Error Handling
- **Missing key:** Throws error in dev, returns 503 in production
- **Model parameter errors:** Auto-strips unsupported parameters and retries
- **Reasoning models:** Special handling to omit `temperature` and other sampling params
- **Verified in code:** `lib/ai/openai.ts` (lines 30-39, 200-246), `lib/ai/model-presets.ts` (lines 46-57)

## Auth/AuthZ + Billing

### Session Management
- **Cookie-based:** `threadline_session` cookie (httpOnly, sameSite: lax)
- **Generation:** UUID generated on first request if missing
- **Verified in code:** `lib/session.ts` (lines 4-24)

### Entitlement Model
- **Storage:** `sessions.json` keyed by browser session ID
- **Fields:** `stripeSessionId`, `subscriptionId`, `customerId`, `timestamp`
- **Verified in code:** `lib/entitlement.ts` (lines 6-11, 33-84)

### Stripe Integration
- **Checkout:** Creates Stripe Checkout Session, redirects to Stripe
- **Success callback:** `/success` page calls `/api/persist-checkout` to verify and persist entitlement
- **Verification:** `/api/entitlement` retrieves subscription from Stripe and checks status
- **Billing portal:** `/api/billing-portal` creates Stripe Billing Portal session
- **Verified in code:** `app/api/checkout/route.ts` (lines 6-49), `app/api/persist-checkout/route.ts` (lines 6-96), `app/api/entitlement/route.ts` (lines 6-76), `app/api/billing-portal/route.ts` (lines 7-75)

### Enforcement Points
- **UI routes:** `/app` checks entitlement and redirects to `/` if missing
- **API routes:** Most API routes check entitlement before processing
- **Dev bypass:** `/api/debug/entitle` grants dev entitlement (dev-only)
- **Verified in code:** `app/app/page.tsx` (lines 42-50), `app/api/artifacts/route.ts` (lines 7-19), `app/api/debug/entitle/route.ts` (lines 12-46)

### Missing Auth
- **No middleware:** No Next.js middleware for route protection
- **Client-side checks:** UI routes check entitlement client-side (can be bypassed)
- **API inconsistency:** Some routes check entitlement, others don't (see ROUTES_MAP.md)
- **Verified in code:** No `middleware.ts` file found, `app/app/page.tsx` (lines 42-50) - client-side check

## Performance Characteristics

### Polling
- **None:** No polling; all updates are request-driven

### Realtime
- **SSE streaming:** Chat responses stream via Server-Sent Events
- **No WebSockets:** Only SSE for one-way streaming
- **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 74-263)

### Pagination
- **None:** All data loaded in full (threads, messages, artifacts)
- **Risk:** Large datasets will cause performance issues
- **Verified in code:** `lib/threads.ts` (lines 105-155), `lib/artifacts.ts` (lines 102-105)

### Indexes
- **None:** No database indexes; all queries are linear scans
- **Search:** Client-side string matching (`app/api/search/route.ts` lines 40-110)
- **Verified in code:** `app/api/search/route.ts` (lines 40-110) - linear search through all data

## Security Model

### Session Isolation
- **Cookie-based:** Each browser gets unique session ID
- **Data separation:** All data keyed by session ID (entitlement only; threads/artifacts are global)
- **Gap:** Threads and artifacts are NOT session-isolated (all users see all data)
- **Verified in code:** `lib/session.ts` (lines 4-24), `lib/entitlement.ts` (lines 33-84), `lib/threads.ts` (lines 35-45) - no session filtering

### Data Separation
- **Entitlement:** Properly isolated by session
- **Threads/Pages:** NOT isolated (shared across all sessions)
- **Verified in code:** `lib/threads.ts` (lines 35-45) - reads all threads, no session filter

### Rate Limiting
- **None:** No rate limiting implemented
- **Risk:** API endpoints can be abused

### CSRF
- **SameSite cookies:** Session cookie uses `sameSite: 'lax'`
- **No CSRF tokens:** API routes don't verify CSRF tokens
- **Risk:** CSRF attacks possible on state-changing operations

### Secrets Exposure
- **Server-only:** OpenAI API key never exposed to client
- **Env validation:** Stripe keys validated at import time
- **Debug endpoints:** Dev-only endpoints exist but return 404 in production
- **Verified in code:** `lib/env.ts` (lines 19-29), `lib/ai/openai.ts` (lines 20-28), `app/api/debug/env/route.ts` (lines 12-14)

## What Changed Since Previous Docs

- **Model presets:** Added user-facing presets ("fast", "balanced", "deep") replacing raw model IDs
- **Title generation:** Added LLM-assisted title suggestion API (`/api/title-suggestion`)
- **Post-create modal:** Added modal after page creation with fork options
- **Thread actions utility:** Extracted shared thread creation logic (`lib/thread-actions.ts`)
- **Page draft format:** New doc-like format (`pageDraft`) alongside legacy formats
- **Preview boundary:** Preview generation does NOT persist (strictly enforced)
- **Streaming:** Added SSE streaming for chat responses
- **Thread archiving:** Added soft-delete (`archived` field)
- **Global search:** Added search across threads, messages, and pages
- **Dev entitlement bypass:** Added `/api/debug/entitle` for testing
