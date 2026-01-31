# Routes Map

**Last Updated:** 2026-01-30

## UI Routes

### `/` (Landing Page)
- **File:** `app/page.tsx`
- **Purpose:** Paywall/landing page; checks entitlement and redirects to `/app` if entitled
- **Auth:** Client-side entitlement check (can be bypassed)
- **Behavior:** Shows "Subscribe" button if not entitled; redirects if entitled
- **Verified in code:** `app/page.tsx` (lines 12-30, 32-67)

### `/app` (Dashboard)
- **File:** `app/app/page.tsx`
- **Purpose:** Main dashboard with suggested prompts, thread bundles, recent pages
- **Auth:** Client-side entitlement check; redirects to `/` if not entitled
- **Layout:** Uses `app/app/layout.tsx` (persistent sidebar)
- **Verified in code:** `app/app/page.tsx` (lines 42-50), `app/app/layout.tsx`

### `/threads/[threadId]` (Thread View)
- **File:** `app/threads/[threadId]/page.tsx`
- **Purpose:** Chat thread view with message history, streaming support, page attachment
- **Auth:** No explicit auth check (relies on layout)
- **Layout:** Uses `app/threads/layout.tsx` (persistent sidebar)
- **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 1-837)

### `/artifacts/[artifactId]` (Page View)
- **File:** `app/artifacts/[artifactId]/page.tsx`
- **Purpose:** View a single Page/artifact in doc-style layout with sources panel
- **Auth:** No explicit auth check (relies on layout)
- **Layout:** Uses `app/artifacts/layout.tsx` (persistent sidebar)
- **Verified in code:** `app/artifacts/[artifactId]/page.tsx` (lines 1-512)

### `/artifacts/new` (Create Page)
- **File:** `app/artifacts/new/page.tsx`
- **Purpose:** 2-step wizard for creating Pages (thread selection → preview → commit)
- **Auth:** No explicit auth check (relies on layout)
- **Layout:** Uses `app/artifacts/layout.tsx` (persistent sidebar)
- **Verified in code:** `app/artifacts/new/page.tsx` (lines 1-1165)

### `/success` (Checkout Success)
- **File:** `app/success/page.tsx`
- **Purpose:** Stripe checkout success callback; calls `/api/persist-checkout` to verify and persist entitlement
- **Auth:** No auth check (public route)
- **Verified in code:** `app/success/page.tsx` (lines 1-100)

## API Routes

### Authentication Pattern
- **No middleware:** No Next.js middleware for route protection
- **Helper pattern:** Routes use `checkEntitlement()` helper that:
  1. Gets session ID from cookie
  2. Reads entitlement from `sessions.json`
  3. Optionally verifies with Stripe API
- **Inconsistency:** Some routes check entitlement, others don't (see below)

### Threads

#### GET `/api/threads`
- **File:** `app/api/threads/route.ts`
- **Purpose:** List all threads (optionally including archived)
- **Auth:** No entitlement check
- **Query Params:** `includeArchived=true` to include archived threads
- **Response:** `{ ok: true, threads: Thread[] }`
- **Side Effects:** None
- **Verified in code:** `app/api/threads/route.ts` (lines 4-17)

#### POST `/api/threads`
- **File:** `app/api/threads/route.ts`
- **Purpose:** Create a new thread
- **Auth:** No entitlement check
- **Request Body:** `{ title?, attachedPageIds?, modelPreset? }`
- **Response:** `{ ok: true, thread: Thread }`
- **Side Effects:** Writes to `threads.json`
- **Verified in code:** `app/api/threads/route.ts` (lines 19-61)

#### GET `/api/threads/[threadId]`
- **File:** `app/api/threads/[threadId]/route.ts`
- **Purpose:** Get a single thread
- **Auth:** No entitlement check
- **Response:** `{ ok: true, thread: Thread }` or `{ ok: false, error: "Thread not found" }`
- **Side Effects:** None
- **Verified in code:** `app/api/threads/[threadId]/route.ts` (lines 4-27)

#### PATCH `/api/threads/[threadId]`
- **File:** `app/api/threads/[threadId]/route.ts`
- **Purpose:** Update thread (title, archived status, or modelPreset)
- **Auth:** No entitlement check
- **Request Body:** `{ title?, archived?: boolean, modelPreset? }`
- **Response:** `{ ok: true, thread: Thread }`
- **Side Effects:** Updates `threads.json`
- **Note:** Updating `title` does NOT update `lastActivityAt` (preserves sorting)
- **Verified in code:** `app/api/threads/[threadId]/route.ts` (lines 29-107)

### Messages

#### GET `/api/threads/[threadId]/messages`
- **File:** `app/api/threads/[threadId]/messages/route.ts`
- **Purpose:** Get all messages for a thread
- **Auth:** No entitlement check
- **Runtime:** `nodejs` (explicitly set)
- **Response:** `{ ok: true, messages: Message[] }`
- **Side Effects:** None
- **Verified in code:** `app/api/threads/[threadId]/messages/route.ts` (lines 7, 74-88)

#### POST `/api/threads/[threadId]/messages`
- **File:** `app/api/threads/[threadId]/messages/route.ts`
- **Purpose:** Send a message and get non-streaming response
- **Auth:** No entitlement check
- **Runtime:** `nodejs` (explicitly set)
- **Request Body:** `{ content: string, attachedPageIds?: string[] }`
- **Response:** `{ ok: true, message: Message }`
- **Side Effects:** 
  - Writes message to `messages.json`
  - Updates thread `lastActivityAt`
  - Auto-generates thread title if still "New chat"
- **Context:** Builds context from attached Pages if `attachedPageIds` provided
- **Verified in code:** `app/api/threads/[threadId]/messages/route.ts` (lines 7, 90-265)

#### POST `/api/threads/[threadId]/messages/stream`
- **File:** `app/api/threads/[threadId]/messages/stream/route.ts`
- **Purpose:** Send a message and stream response via SSE
- **Auth:** No entitlement check
- **Runtime:** `nodejs` (explicitly set)
- **Request Body:** `{ content: string, attachedPageIds?: string[] }`
- **Response:** `text/event-stream` with SSE events (`data`, `done`, `error`)
- **Side Effects:**
  - Writes message to `messages.json` on completion
  - Updates thread `lastActivityAt`
- **Context:** Builds context from attached Pages if thread has `attachedPageIds`
- **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 7, 74-263)

#### DELETE `/api/threads/[threadId]/messages`
- **File:** `app/api/threads/[threadId]/messages/route.ts`
- **Purpose:** Clear all messages for a thread
- **Auth:** No entitlement check
- **Runtime:** `nodejs` (explicitly set)
- **Response:** `{ ok: true }`
- **Side Effects:** Deletes all messages for thread from `messages.json`
- **Note:** Does NOT detach Pages (attached Pages remain)
- **Verified in code:** `app/api/threads/[threadId]/messages/route.ts` (lines 267-275)

### Artifacts (Pages)

#### GET `/api/artifacts`
- **File:** `app/api/artifacts/route.ts`
- **Purpose:** List all artifacts/pages
- **Auth:** Entitlement check (returns 401 if not entitled)
- **Response:** `{ ok: true, artifacts: Artifact[] }`
- **Side Effects:** None
- **Verified in code:** `app/api/artifacts/route.ts` (lines 7-19, 21-39)

#### POST `/api/artifacts`
- **File:** `app/api/artifacts/route.ts`
- **Purpose:** Create a new artifact/page
- **Auth:** Entitlement check (returns 401 if not entitled)
- **Request Body:** `{ title: string, pageDraft?, blocks?, selectedProposalIds?, proposals?, userNotes? }`
- **Response:** `{ ok: true, artifact: Artifact }`
- **Side Effects:** Writes to `artifacts.json` (and `artifact_items.json` for legacy format)
- **Verified in code:** `app/api/artifacts/route.ts` (lines 7-19, 42-240)

#### POST `/api/artifacts/preview`
- **File:** `app/api/artifacts/preview/route.ts`
- **Purpose:** Generate preview (does NOT persist)
- **Auth:** Entitlement check (returns 401 if not entitled)
- **Request Body:** `{ threadIds: string[], intent?: string, format?: 'legacy' | 'doc' }`
- **Response:** `{ ok: true, draft?: PageDraft, blocks?, threadPreviews?, crossThread?, proposals? }`
- **Side Effects:** None (strictly enforced - preview does NOT persist)
- **Verified in code:** `app/api/artifacts/preview/route.ts` (lines 8-20, 22-129)

#### GET `/api/artifacts/[artifactId]`
- **File:** `app/api/artifacts/[artifactId]/route.ts`
- **Purpose:** Get a single artifact/page
- **Auth:** Entitlement check (returns 401 if not entitled)
- **Response:** `{ ok: true, artifact: Artifact }` or `{ ok: false, error: "Artifact not found" }`
- **Side Effects:** None
- **Verified in code:** `app/api/artifacts/[artifactId]/route.ts` (lines 7-19, 21-40)

#### DELETE `/api/artifacts/[artifactId]`
- **File:** `app/api/artifacts/[artifactId]/route.ts`
- **Purpose:** Delete an artifact/page
- **Auth:** Entitlement check (returns 401 if not entitled)
- **Response:** `{ ok: true }`
- **Side Effects:** Deletes artifact from `artifacts.json`
- **Verified in code:** `app/api/artifacts/[artifactId]/route.ts` (lines 7-19, 42-58)

#### GET `/api/artifacts/[artifactId]/export`
- **File:** `app/api/artifacts/[artifactId]/export/route.ts`
- **Purpose:** Export artifact as Markdown
- **Auth:** Entitlement check (returns 401 if not entitled) - verifies Stripe subscription status
- **Query Params:** `format=md` (only format supported)
- **Response:** Markdown string (text/markdown)
- **Side Effects:** None
- **Note:** Only handles `blocks` and `markdown` formats; `pageDraft` format not supported
- **Verified in code:** `app/api/artifacts/[artifactId]/export/route.ts` (lines 8-23, 25-200)

### Entitlement & Billing

#### GET `/api/entitlement`
- **File:** `app/api/entitlement/route.ts`
- **Purpose:** Check if current session has entitlement
- **Auth:** No auth check (public endpoint)
- **Response:** `{ hasEntitlement: boolean, status?: string, subscriptionId?: string }`
- **Side Effects:** Calls Stripe API to verify subscription status (unless dev subscription)
- **Dev Bypass:** Dev subscriptions (`sub_dev_*`) bypass Stripe check
- **Verified in code:** `app/api/entitlement/route.ts` (lines 6-76)

#### POST `/api/checkout`
- **File:** `app/api/checkout/route.ts`
- **Purpose:** Create Stripe Checkout Session
- **Auth:** No auth check (public endpoint)
- **Response:** `{ ok: true, url: string }` (Stripe checkout URL)
- **Side Effects:** Creates Stripe Checkout Session
- **Verified in code:** `app/api/checkout/route.ts` (lines 6-49)

#### POST `/api/persist-checkout`
- **File:** `app/api/persist-checkout/route.ts`
- **Purpose:** Verify Stripe checkout session and persist entitlement
- **Auth:** No auth check (public endpoint)
- **Request Body:** `{ sessionId: string }`
- **Response:** `{ ok: true, payment_status, subscriptionId, subscriptionStatus }`
- **Side Effects:** 
  - Verifies Stripe session
  - Writes entitlement to `sessions.json`
- **Verified in code:** `app/api/persist-checkout/route.ts` (lines 6-96)

#### POST `/api/billing-portal`
- **File:** `app/api/billing-portal/route.ts`
- **Purpose:** Create Stripe Billing Portal session
- **Auth:** No explicit auth check (but requires entitlement record)
- **Response:** `{ ok: true, url: string }` (Stripe portal URL)
- **Side Effects:** Creates Stripe Billing Portal session
- **Requires:** `customerId` in entitlement record (may fail if missing)
- **Verified in code:** `app/api/billing-portal/route.ts` (lines 7-75)

### Search & Suggestions

#### GET `/api/search`
- **File:** `app/api/search/route.ts`
- **Purpose:** Global search across threads, messages, and pages
- **Auth:** Entitlement check (returns 401 if not entitled)
- **Query Params:** `q` (search query)
- **Response:** `{ ok: true, threads: [], messages: [], pages: [] }`
- **Side Effects:** None (read-only)
- **Algorithm:** Linear string matching (no indexing)
- **Verified in code:** `app/api/search/route.ts` (lines 7-16, 18-128)

#### POST `/api/page-suggestions`
- **File:** `app/api/page-suggestions/route.ts`
- **Purpose:** Generate AI suggestions for page creation prompts
- **Auth:** No entitlement check
- **Request Body:** `{ threadIds: string[] }`
- **Response:** `{ ok: true, suggestions: string[] }`
- **Side Effects:** None (cached 5 minutes)
- **Verified in code:** `app/api/page-suggestions/route.ts` (lines 5-7, 9-107)

#### POST `/api/title-suggestion`
- **File:** `app/api/title-suggestion/route.ts`
- **Purpose:** Generate LLM-assisted title for a page
- **Auth:** No entitlement check
- **Request Body:** `{ previewTitle?, sectionTitles?, threadTitles?, threadSnippets? }`
- **Response:** `{ ok: true, title: string, alternatives?: string[] }`
- **Side Effects:** None (cached 10 minutes)
- **Verified in code:** `app/api/title-suggestion/route.ts` (lines 5-7, 19-168)

#### GET `/api/thread-bundles`
- **File:** `app/api/thread-bundles/route.ts`
- **Purpose:** Generate suggested thread bundles for dashboard
- **Auth:** No entitlement check
- **Response:** `{ ok: true, bundles: ThreadBundle[] }`
- **Side Effects:** None
- **Error Handling:** Returns empty array on error (does not throw 500)
- **Verified in code:** `app/api/thread-bundles/route.ts` (lines 4-13)

### Debug (Dev-Only)

#### GET `/api/debug/env`
- **File:** `app/api/debug/env/route.ts`
- **Purpose:** Return environment variable status
- **Auth:** Dev-only (returns 404 in production)
- **Response:** `{ nodeEnv, cwd, hasOpenAIKey, chatModel, pageModel, appUrl }`
- **Security:** Never returns actual API keys
- **Verified in code:** `app/api/debug/env/route.ts` (lines 12-46)

#### GET `/api/debug/openai`
- **File:** `app/api/debug/openai/route.ts`
- **Purpose:** Test OpenAI client initialization
- **Auth:** Dev-only (returns 404 in production)
- **Response:** `{ ok: boolean, clientConstructed?: boolean, modelCount?: number, availableModels?: string[], error?: string }`
- **Security:** Never returns API key
- **Verified in code:** `app/api/debug/openai/route.ts` (lines 12-80)

#### GET `/api/debug/entitle`
- **File:** `app/api/debug/entitle/route.ts`
- **Purpose:** Grant dev entitlement for testing
- **Auth:** Dev-only (returns 404 in production)
- **Response:** `{ ok: true, message: string, sessionId: string }`
- **Side Effects:** Creates fake entitlement record in `sessions.json`
- **Verified in code:** `app/api/debug/entitle/route.ts` (lines 12-46)

### Models

#### GET `/api/models`
- **File:** `app/api/models/route.ts`
- **Purpose:** List available OpenAI models (debug/internal only)
- **Auth:** No entitlement check
- **Response:** `{ ok: true, models: string[] }`
- **Side Effects:** None (cached 5 minutes)
- **Note:** UI does not use this endpoint (uses presets instead)
- **Verified in code:** `app/api/models/route.ts` (lines 4-20)

### Messages (Legacy)

#### GET `/api/messages`
- **File:** `app/api/messages/route.ts`
- **Purpose:** Get message by ID (for Sources panel)
- **Auth:** Entitlement check (returns 401 if not entitled)
- **Query Params:** `messageId` (required)
- **Response:** `{ ok: true, message: Message }` or `{ ok: false, error: "Message not found" }`
- **Side Effects:** None
- **Verified in code:** `app/api/messages/route.ts` (lines 7-16, 18-40)

## Auth Mismatches

### Routes WITHOUT Entitlement Checks (Security Risk)
- `GET /api/threads` - Lists all threads (no auth)
- `POST /api/threads` - Creates thread (no auth)
- `GET /api/threads/[threadId]` - Gets thread (no auth)
- `PATCH /api/threads/[threadId]` - Updates thread (no auth)
- `GET /api/threads/[threadId]/messages` - Gets messages (no auth)
- `POST /api/threads/[threadId]/messages` - Sends message (no auth)
- `POST /api/threads/[threadId]/messages/stream` - Streams message (no auth)
- `DELETE /api/threads/[threadId]/messages` - Clears messages (no auth)
- `POST /api/page-suggestions` - Generates suggestions (no auth)
- `POST /api/title-suggestion` - Generates title (no auth)
- `GET /api/thread-bundles` - Gets bundles (no auth)
- `GET /api/models` - Lists models (no auth)
- `POST /api/checkout` - Creates checkout (public, intended)
- `POST /api/persist-checkout` - Persists entitlement (public, intended)
- `GET /api/entitlement` - Checks entitlement (public, intended)

### Routes WITH Entitlement Checks
- `GET /api/artifacts` - Lists artifacts
- `POST /api/artifacts` - Creates artifact
- `POST /api/artifacts/preview` - Generates preview
- `GET /api/artifacts/[artifactId]` - Gets artifact
- `DELETE /api/artifacts/[artifactId]` - Deletes artifact
- `GET /api/artifacts/[artifactId]/export` - Exports artifact
- `GET /api/search` - Searches content
- `GET /api/messages` - Gets message by ID

**Verified in code:** All route files in `app/api/**/route.ts`

## Route Summary

| Route | Method | Auth | Purpose |
|-------|--------|------|---------|
| `/api/threads` | GET | No | List threads |
| `/api/threads` | POST | No | Create thread |
| `/api/threads/[id]` | GET | No | Get thread |
| `/api/threads/[id]` | PATCH | No | Update thread |
| `/api/threads/[id]/messages` | GET | No | Get messages |
| `/api/threads/[id]/messages` | POST | No | Send message (non-stream) |
| `/api/threads/[id]/messages/stream` | POST | No | Send message (stream) |
| `/api/threads/[id]/messages` | DELETE | No | Clear messages |
| `/api/artifacts` | GET | Yes | List artifacts |
| `/api/artifacts` | POST | Yes | Create artifact |
| `/api/artifacts/preview` | POST | Yes | Generate preview |
| `/api/artifacts/[id]` | GET | Yes | Get artifact |
| `/api/artifacts/[id]` | DELETE | Yes | Delete artifact |
| `/api/artifacts/[id]/export` | GET | Yes | Export artifact |
| `/api/entitlement` | GET | No | Check entitlement |
| `/api/checkout` | POST | No | Create checkout |
| `/api/persist-checkout` | POST | No | Persist entitlement |
| `/api/billing-portal` | POST | No* | Create portal |
| `/api/search` | GET | Yes | Search content |
| `/api/page-suggestions` | POST | No | Generate suggestions |
| `/api/title-suggestion` | POST | No | Generate title |
| `/api/thread-bundles` | GET | No | Get bundles |
| `/api/models` | GET | No | List models |
| `/api/messages` | GET | Yes | Get message by ID |
| `/api/debug/env` | GET | Dev | Debug env |
| `/api/debug/openai` | GET | Dev | Debug OpenAI |
| `/api/debug/entitle` | GET | Dev | Grant dev entitlement |

*Billing portal requires entitlement record but doesn't check auth explicitly
