# Flows

**Last Updated:** 2026-01-30

## Start New Chat (Flow A)

### Step-by-Step Flow

1. **User clicks "New Chat" button**
   - **UI:** `app/app/layout.tsx` (sidebar) or `app/app/page.tsx` (dashboard)
   - **Action:** Calls `POST /api/threads` with empty body
   - **Verified in code:** `app/app/layout.tsx` (lines 200-250), `app/api/threads/route.ts` (lines 52-53)

2. **Server creates thread**
   - **Handler:** `app/api/threads/route.ts` → `createThread()`
   - **Storage:** Writes to `threads.json`
   - **Default title:** `"New chat"`
   - **Default preset:** `"balanced"`
   - **Verified in code:** `app/api/threads/route.ts` (lines 52-53), `lib/threads.ts` (lines 72-98)

3. **Client navigates to thread view**
   - **Route:** `/threads/${threadId}`
   - **Component:** `app/threads/[threadId]/page.tsx`
   - **Verified in code:** `app/app/layout.tsx` (line 250), `app/threads/[threadId]/page.tsx` (lines 1-837)

4. **Thread view loads messages**
   - **API:** `GET /api/threads/${threadId}/messages`
   - **Storage:** Reads from `messages.json`, filters by `threadId`
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 50-80), `app/api/threads/[threadId]/messages/route.ts` (lines 74-88)

5. **User sends first message**
   - **UI:** Prompt input in `app/threads/[threadId]/page.tsx`
   - **API:** `POST /api/threads/${threadId}/messages/stream`
   - **Storage:** Writes user message to `messages.json`
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 200-300), `app/api/threads/[threadId]/messages/stream/route.ts` (lines 74-263)

6. **Server generates response**
   - **AI:** Calls `generateChatReply()` with messages array
   - **Context:** Empty system context (no Pages attached)
   - **Model:** Resolved from thread `modelPreset` → env default → safe fallback
   - **Streaming:** Returns SSE stream
   - **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 100-150), `lib/ai/openai.ts` (lines 252-297)

7. **Client renders streaming response**
   - **UI:** Updates last assistant message in place as tokens arrive
   - **Abort:** User can cancel with "Stop generating" button
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 300-400)

8. **Server persists assistant message**
   - **Storage:** Writes assistant message to `messages.json` on stream completion
   - **Thread update:** Updates thread `lastActivityAt`
   - **Auto-title:** If thread title is "New chat", generates title from first user message
   - **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 240-263), `lib/threads.ts` (lines 213-231)

## Chat with Page Context (Flow B)

### Step-by-Step Flow

1. **User attaches Page to thread**
   - **Method A:** Drag-and-drop Page onto prompt input
   - **Method B:** Click "Attach Page" button and select Page
   - **UI:** `app/threads/[threadId]/page.tsx` or `app/components/prompt-input.tsx`
   - **Storage:** Updates thread `attachedPageIds` array
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 400-500), `app/components/prompt-input.tsx`

2. **User sends message**
   - **API:** `POST /api/threads/${threadId}/messages/stream`
   - **Context:** Server builds context from attached Pages
   - **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 13-72)

3. **Server builds Page context**
   - **Function:** `buildPageContext(attachedPageIds)`
   - **Source:** Reads Pages from `artifacts.json`
   - **Format Priority:** `pageDraft` (newest) → `items` (legacy)
   - **Content:** Extracts sections, paragraphs, bullets, highlights from `pageDraft`
   - **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 13-72)

4. **Server generates response with context**
   - **System message:** Prepends Page context to messages array
   - **AI:** Calls `generateChatReply()` with context + conversation history
   - **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 100-150)

5. **Client renders response**
   - **UI:** Shows attached Pages as chips/tags
   - **Response:** Assistant acknowledges attached Pages explicitly
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 500-600)

## Create a Page

### Step-by-Step Flow

1. **User navigates to Create Page**
   - **Route:** `/artifacts/new`
   - **Component:** `app/artifacts/new/page.tsx`
   - **Step 1:** Thread selection (default step)
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 580-683)

2. **User selects threads**
   - **UI:** Thread picker cards (clickable rows with checkboxes)
   - **State:** `selectedThreadIds` Set updated
   - **Metadata:** Fetches message counts and snippets for each thread
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 107-254, 627-683)

3. **User clicks "Generate Preview"**
   - **UI:** Button in Step 1 (enabled when threads selected)
   - **Action:** Transitions to Step 2 (preview step)
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 663-679)

4. **User enters prompt (optional)**
   - **UI:** Textarea in Step 2
   - **Suggestions:** AI-generated suggestions appear above textarea
   - **API:** `POST /api/page-suggestions` (cached 5 minutes)
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 740-804), `app/api/page-suggestions/route.ts`

5. **User clicks "Generate Preview"**
   - **API:** `POST /api/artifacts/preview`
   - **Request:** `{ threadIds: string[], intent?: string, format?: 'doc' }`
   - **AI:** Calls `generatePageDraftFromThreads()` or legacy `generateSynthesisPreview()`
   - **Response:** Returns `PageDraft` (newest format) or legacy formats
   - **Storage:** Does NOT persist (strictly enforced)
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 266-330), `app/api/artifacts/preview/route.ts` (lines 22-129)

6. **Preview renders**
   - **UI:** Doc-style preview with sections, paragraphs, bullets
   - **State:** `pageDraft` state updated
   - **Title:** Auto-generated via `POST /api/title-suggestion` (if not manually edited)
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 797-922), `app/api/title-suggestion/route.ts`

7. **User clicks "Save Page"**
   - **UI:** Button in preview footer
   - **Action:** Opens `CommitDrawer` modal
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 1106-1124), `app/components/commit-drawer.tsx`

8. **User confirms creation**
   - **API:** `POST /api/artifacts`
   - **Request:** `{ title: string, pageDraft: PageDraft }` (newest format)
   - **Storage:** Writes to `artifacts.json`
   - **Response:** Returns created artifact
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 410-511), `app/api/artifacts/route.ts` (lines 63-73)

9. **Post-create modal appears**
   - **Component:** `PostCreateModal`
   - **Options:** "Start Chat with This Page", "Start New Chat", "View Page"
   - **Verified in code:** `app/artifacts/new/page.tsx` (lines 1159-1161), `app/components/post-create-modal.tsx`

10. **User selects action**
    - **Start Chat with Page:** Creates thread with `attachedPageIds`, navigates to thread
    - **Start New Chat:** Creates blank thread, navigates to thread
    - **View Page:** Navigates to `/artifacts/${artifactId}`
    - **Verified in code:** `app/components/post-create-modal.tsx` (lines 40-79), `lib/thread-actions.ts`

## Attach Page to Chat

### Step-by-Step Flow

1. **User attaches Page**
   - **Method A:** Drag Page from sidebar onto prompt input
   - **Method B:** Click "Attach Page" button in thread view
   - **UI:** `app/threads/[threadId]/page.tsx` or `app/components/prompt-input.tsx`
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 400-500)

2. **Client updates thread**
   - **API:** `PATCH /api/threads/${threadId}` with `{ attachedPageIds: [pageId] }`
   - **Storage:** Updates thread `attachedPageIds` in `threads.json`
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 500-550), `app/api/threads/[threadId]/route.ts` (lines 29-107)

3. **UI shows attached Pages**
   - **Display:** Chips/tags showing Page titles
   - **State:** `attachedPages` state updated
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 600-650)

4. **User sends message**
   - **Context:** Server builds context from attached Pages (see Flow B above)
   - **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 13-72)

## Search

### Step-by-Step Flow

1. **User enters search query**
   - **UI:** Search input in sidebar (`app/app/layout.tsx`)
   - **Debounce:** 300ms debounce
   - **Verified in code:** `app/app/layout.tsx` (lines 100-150)

2. **Client calls search API**
   - **API:** `GET /api/search?q=${query}`
   - **Auth:** Entitlement check required
   - **Verified in code:** `app/app/layout.tsx` (lines 150-200), `app/api/search/route.ts`

3. **Server performs search**
   - **Algorithm:** Linear string matching (no indexing)
   - **Scope:** Threads (titles), Messages (content), Pages (titles)
   - **Filtering:** Excludes archived threads from message search
   - **Limits:** Top 10 results per category
   - **Verified in code:** `app/api/search/route.ts` (lines 40-128)

4. **Client displays results**
   - **UI:** Grouped by type (Threads, Messages, Pages)
   - **Navigation:** Clicking result navigates to appropriate route
   - **Verified in code:** `app/app/layout.tsx` (lines 200-300)

## Billing Lifecycle

### Step-by-Step Flow

1. **User clicks "Subscribe"**
   - **UI:** Landing page (`app/page.tsx`)
   - **API:** `POST /api/checkout`
   - **Action:** Creates Stripe Checkout Session
   - **Redirect:** Redirects to Stripe checkout URL
   - **Verified in code:** `app/page.tsx` (lines 32-67), `app/api/checkout/route.ts` (lines 6-49)

2. **User completes Stripe checkout**
   - **External:** Stripe-hosted checkout page
   - **Redirect:** Returns to `/success?session_id={CHECKOUT_SESSION_ID}`
   - **Verified in code:** `app/api/checkout/route.ts` (line 22)

3. **Success page verifies payment**
   - **UI:** `app/success/page.tsx`
   - **API:** `POST /api/persist-checkout` with `{ sessionId }`
   - **Verification:** Retrieves Stripe session, verifies `payment_status`
   - **Storage:** Writes entitlement to `sessions.json` keyed by browser session ID
   - **Verified in code:** `app/success/page.tsx` (lines 18-44), `app/api/persist-checkout/route.ts` (lines 6-96)

4. **User accesses app**
   - **UI:** `/app` dashboard
   - **Check:** `GET /api/entitlement` verifies subscription status
   - **Stripe API:** Calls Stripe to verify subscription is active/trialing
   - **Verified in code:** `app/app/page.tsx` (lines 42-50), `app/api/entitlement/route.ts` (lines 6-76)

5. **User manages subscription**
   - **UI:** Billing portal link
   - **API:** `POST /api/billing-portal`
   - **Requires:** `customerId` in entitlement record
   - **Action:** Creates Stripe Billing Portal session, redirects
   - **Verified in code:** `app/api/billing-portal/route.ts` (lines 7-75)

## Clear Conversation

### Step-by-Step Flow

1. **User clicks "Clear Conversation"**
   - **UI:** Button in thread view (`app/threads/[threadId]/page.tsx`)
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 650-700)

2. **Client calls delete API**
   - **API:** `DELETE /api/threads/${threadId}/messages`
   - **Storage:** Deletes all messages for thread from `messages.json`
   - **Note:** Does NOT detach Pages (attached Pages remain)
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 700-750), `app/api/threads/[threadId]/messages/route.ts` (lines 267-275)

3. **UI updates**
   - **State:** Message list cleared
   - **Attached Pages:** Remain visible (not detached)
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 750-800)

## Thread Archive

### Step-by-Step Flow

1. **User archives thread**
   - **UI:** "⋮" menu in sidebar → "Archive"
   - **API:** `PATCH /api/threads/${threadId}` with `{ archived: true }`
   - **Storage:** Updates thread `archived` field in `threads.json`
   - **Verified in code:** `app/app/layout.tsx` (lines 400-450), `app/api/threads/[threadId]/route.ts` (lines 38-52)

2. **Thread hidden from default list**
   - **Filtering:** `getAllThreads()` excludes archived threads unless `includeArchived=true`
   - **Search:** Archived threads included in search results
   - **Verified in code:** `lib/threads.ts` (lines 144-147), `app/api/search/route.ts` (line 48)

3. **User unarchives thread**
   - **UI:** "Show archived" toggle → "⋮" menu → "Unarchive"
   - **API:** `PATCH /api/threads/${threadId}` with `{ archived: false }`
   - **Verified in code:** `app/api/threads/[threadId]/route.ts` (lines 38-52)

## Model Preset Change

### Step-by-Step Flow

1. **User changes preset**
   - **UI:** Dropdown in thread header (`app/threads/[threadId]/page.tsx`)
   - **Options:** "Fast", "Balanced", "Deep"
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 100-150)

2. **Client updates thread**
   - **API:** `PATCH /api/threads/${threadId}` with `{ modelPreset: 'fast' | 'balanced' | 'deep' }`
   - **Storage:** Updates thread `modelPreset` in `threads.json`
   - **Verified in code:** `app/threads/[threadId]/page.tsx` (lines 150-200), `app/api/threads/[threadId]/route.ts` (lines 54-73)

3. **Future messages use new preset**
   - **Resolution:** `resolvePresetModel()` maps preset to model ID
   - **Model:** Used in `generateChatReply()` call
   - **Verified in code:** `lib/ai/model-presets.ts` (lines 37-63), `app/api/threads/[threadId]/messages/stream/route.ts` (lines 100-120)

## Key Invariants Enforced

1. **Preview ≠ Create:** Preview API does NOT persist; only commit API persists
   - **Enforced in:** `app/api/artifacts/preview/route.ts` (no write operations)
   - **Verified in code:** `app/api/artifacts/preview/route.ts` (lines 22-129)

2. **No Hidden Context:** Only explicitly attached Pages go into chat context
   - **Enforced in:** `buildPageContext()` function only reads from `thread.attachedPageIds`
   - **Verified in code:** `app/api/threads/[threadId]/messages/stream/route.ts` (lines 13-72)

3. **Thread Sorting Stability:** Renaming thread does NOT change position
   - **Enforced in:** `updateThreadTitle()` does NOT update `lastActivityAt`
   - **Verified in code:** `lib/threads.ts` (lines 237-248)

4. **Clear Does Not Detach:** Clearing messages does NOT detach Pages
   - **Enforced in:** `clearThreadMessages()` only deletes messages
   - **Verified in code:** `lib/threads.ts` (lines 200-207), `app/api/threads/[threadId]/messages/route.ts` (lines 267-275)
