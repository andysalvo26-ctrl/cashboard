# Threadline Build Specification v4 (Codebase-Aligned)

**Version:** 4.0  
**Date:** 2026-01-30  
**Status:** Deterministic Snapshot of Current Implementation  
**Purpose:** Document what the codebase actually does, not what it should do

## Document Purpose

This specification is a deterministic snapshot of Threadline's current implementation as of 2026-01-30. It documents actual behavior, routing, data structures, and implementation details as they exist in the codebase.

**This document reflects reality, not aspirations.** Every claim is verifiable in the codebase. Discrepancies with v3 are explicitly marked.

## Executive Summary

Threadline is a chat-native AI workspace that enables users to create chat threads and build Pages (documents) from selected threads. The current implementation includes:

- **V4 UI layer** (`/v4/*` routes) - Modern UI rebuild calling `/api/v3/*` endpoints
- **V3 API layer** (`/api/v3/*` routes) - Feature-complete API surface
- **Legacy routes** (`/app/*`, `/artifacts/*`, `/threads/*`) - Still functional, not deprecated
- **LLM-driven suggestions** with server-side caching and threshold gating
- **Background jobs** for thread summarization and embedding
- **File-based JSON storage** using atomic writes with mutex

## MVP Scope (As Implemented)

### In Scope (Currently Implemented)

**Multi-thread chat & storage:**
- Users create chat threads via `POST /api/v3/threads`
- All threads stored in `threads.json` (file-based JSON storage)
- Messages stored in `messages.json`
- Storage layer: `lib/safe-fs.ts` (atomic writes, mutex, Zod validation)
- Threads accessible via `GET /api/v3/threads` and `GET /api/v3/threads/[threadId]`
- Messages accessible via `GET /api/v3/threads/[threadId]/messages`

**Thread recall & summaries:**
- System maintains plain-text summary (`Thread.summary` field, nullable)
- Summary generated in background when thread reaches 3+ **total messages** (not user-only)
- Debounced: Wait 5 seconds after last message before summarizing
- Job implementation: `lib/jobs/summarize-thread.ts`
- Debounce implementation: `lib/jobs/job-queue.ts` (in-memory map, 5-second timeout)
- Retry logic: Exponential backoff (3 attempts, 1s/2s/4s delays)
- Trigger: `debouncedSummarizeThread(threadId)` called after message added
- Format: Plain text, 3-5 sentences, markdown-safe
- Graceful degradation: If summary generation fails, thread remains without summary

**Thread embeddings:**
- Generated after summary succeeds (triggered by job queue)
- Uses `text-embedding-3-small` model
- Stored in `Thread.embedding` field (nullable array of numbers)
- Skips if `OPENAI_API_KEY` not set (graceful degradation)
- Implementation: `lib/jobs/embed-thread.ts`

**Dashboard suggestions:**
- Home dashboard shows 3-5 suggestion cards (up to `maxBundles` param, default 5)
- **Current implementation:** LLM-driven generation with heuristic fallback
- **LLM generator:** `lib/thread-bundles.ts` → `generateLLMSuggestions()`
- **Heuristic fallback:** `lib/thread-bundles.ts` → simple thread-based bundles
- **Server-side caching:** `lib/suggestions-cache.ts` with threshold gating
- **Cache thresholds:**
  - `MIN_NEW_CHARS = 500` (characters in recent messages)
  - `MIN_NEW_TURNS = 2` (user messages in recent 4 messages)
  - `COOLDOWN_MS = 120000` (2 minutes)
- **Cache behavior:**
  - Computes input signature from: thread `lastActivityAt`, message count, last message ID, summary hash
  - Returns cached suggestions if signature unchanged OR thresholds not met OR cooldown not passed
  - Only calls LLM when signature changed AND thresholds met AND cooldown passed
  - Cache stored in `suggestions_cache.json` (same pattern as threads/pages)
- **Suggestion fields:**
  - `id`: Unique ID
  - `label`: Title (2-6 words, from LLM or thread title)
  - `description`: One sentence (from LLM `why` field or fallback)
  - `defaultPrompt`: Pre-filled prompt (from LLM `draftPrompt` or fallback)
  - `preselectedThreadIds`: Array of thread IDs
  - `topicChip`: Optional visual tag (from LLM or undefined)
  - **LLM-only fields:** `kind`, `why`, `actionLabel`, `draftPrompt`, `confidence`
- **LLM prompt:** Analyzes up to 3 most recent threads with last ~12 messages each
- **LLM output:** JSON with `suggestions` array, each with `id`, `title`, `kind`, `why`, `actionLabel`, `threadIds`, `draftPrompt`, `confidence`
- **Fallback:** Creates 1 bundle per thread (or 3 bundles for single thread) with generic labels

**Page creation workflow:**
- Users initiate from suggestion card (`/v4/p/new?threads=...&prompt=...`) or manually (`/v4/p/new`)
- Select one or more threads from list (with summaries displayed if available)
- Provide optional prompt describing intent
- System generates Page preview using LLM: `POST /api/v3/pages/preview`
- Preview returned as structured `pageDraft` object
- **Token limit handling:** `lib/page-draft.ts` → `generatePageDraftFromThreads()`
  - Estimates tokens: ~4 characters per token
  - Threshold: 80% of context window (102,400 tokens for 128k model)
  - If over threshold: Replaces oldest threads with summaries (prioritizes newest threads)
  - Uses `PAGE_CONTEXT_WINDOW_TOKENS` constant (128000) from `lib/ai/openai.ts`

**Review and editing:**
- Users review Page preview before committing
- Can adjust thread selection, tweak prompt, regenerate preview
- Can revise draft: `POST /api/v3/pages/temp/revise` (for unsaved drafts)
- Can revise saved page: `POST /api/v3/pages/[pageId]/revise`
- Revision implementation: `lib/page-draft.ts` → `revisePageDraft()`
- Client-side revert supported (stores `previousPageDraft` in state)

**Saving Pages:**
- User explicitly saves preview: `POST /api/v3/pages`
- Page stored with structured `pageDraft` format
- Includes `sourceThreadIds` array (required for provenance)
- Pages stored in `artifacts.json`
- Legacy formats (`blocks`, `markdown`, `citations`) supported for backward compatibility
- Artifact ID format: `artifact_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

**Using Pages as context:**
- Saved Pages can be attached to threads via `Thread.attachedPageIds` array
- Page content served as additional context: `buildPageContext()` in message route
- Full Page content included (no truncation)
- Page content rendered from `pageDraft` structure (one-liner, sections, highlights)

### Out of Scope (Not Implemented)

- Authentication (single-user mode)
- Multi-user support
- Automatic cross-thread synthesis
- Page versioning UI
- Page sharing or collaboration
- Search functionality
- Message-level embeddings
- Page export/import
- LLM cost tracking UI

## Routing Structure (As Implemented)

### V4 UI Routes (Current Primary Interface)

- `/v4` - Dashboard (Home)
- `/v4/t/[threadId]` - Thread chat view
- `/v4/p/new` - Page creation workspace
- `/v4/p/[pageId]` - Page read-only view
- `/v4/settings` - Settings page (reset local data)

**Layout:** `app/v4/layout.tsx` wraps all V4 routes, uses `V4Layout` component

**Left Rail:** `components/v4/layout/LeftRail.tsx`
- Home/Settings navigation
- "New Chat" button (creates thread via `POST /api/v3/threads`)
- "Create Page" button (navigates to `/v4/p/new`)
- Threads tab: Lists threads with title, summary (if available), date
- Pages tab: Lists pages with title, date
- Archive toggle for threads (filters archived threads)

### V3 API Routes (Backend)

- `GET /api/v3/threads` - List threads (supports `?includeArchived=false`)
- `POST /api/v3/threads` - Create thread
- `GET /api/v3/threads/[threadId]` - Get thread
- `POST /api/v3/threads/[threadId]/messages` - Add message (triggers summary job)
- `GET /api/v3/threads/[threadId]/messages` - Get messages
- `POST /api/v3/threads/[threadId]/messages/stream` - Stream message response
- `GET /api/v3/pages` - List pages (artifacts)
- `POST /api/v3/pages` - Create page (artifact)
- `GET /api/v3/pages/[pageId]` - Get page
- `POST /api/v3/pages/preview` - Generate page preview
- `POST /api/v3/pages/temp/revise` - Revise unsaved draft
- `POST /api/v3/pages/[pageId]/revise` - Revise saved page
- `GET /api/v3/suggestions` - Get suggestions (with caching)
- `POST /api/v3/settings/reset` - Reset local data (deletes JSON files)

### Legacy Routes (Still Functional)

- `/` - Legacy dashboard (`app/page.tsx`)
- `/threads/[threadId]` - Legacy thread view
- `/artifacts/new` - Legacy page creation
- `/artifacts/[artifactId]` - Legacy page view
- `/api/threads/*` - Legacy API routes
- `/api/artifacts/*` - Legacy API routes

**Note:** V4 UI calls `/api/v3/*` endpoints only. Legacy routes remain for backward compatibility.

## Data Models (As Implemented)

### Thread Interface

```typescript
interface Thread {
  id: string;                    // Format: "thread_${Date.now()}_${random}"
  title: string;
  createdAt: number;
  updatedAt: number;             // Kept for backward compatibility
  lastActivityAt: number;        // Last time message added (used for sorting)
  summary?: string;              // Plain-text summary (3-5 sentences, nullable)
  embedding?: number[];          // Vector embedding (nullable, optional)
  attachedPageIds?: string[];   // Array of artifact/page IDs
  archived?: boolean;            // Soft delete flag (defaults to false)
  modelPreset?: 'fast' | 'balanced' | 'deep'; // Model preset
  model?: string;                // DEPRECATED: Legacy field
}
```

**Storage:** `threads.json` (file-based JSON, keyed by thread ID)

**Zod Schema:** `ThreadSchema` in `lib/threads.ts` (includes `.passthrough()` for backward compatibility)

### Message Interface

```typescript
interface Message {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}
```

**Storage:** `messages.json` (file-based JSON, keyed by message ID)

**Zod Schema:** `MessageSchema` in `lib/threads.ts` (includes `.passthrough()`)

### Artifact (Page) Interface

```typescript
interface Artifact {
  id: string;                    // Format: "artifact_${Date.now()}_${random}"
  title: string;
  pageDraft?: any;                // Newest format: doc-like page draft
  blocks?: Block[];               // Legacy: structured blocks with citations
  markdown?: string;              // Legacy: markdown content
  citations?: Citation[];          // Legacy: citation metadata
  sourceThreadIds?: string[];     // Array of thread IDs (provenance tracking)
  embedding?: number[];           // Vector embedding (nullable, optional)
  createdAt: number;
  updatedAt: number;
}
```

**Storage:** `artifacts.json` (file-based JSON, keyed by artifact ID)

**Zod Schema:** `ArtifactSchema` in `lib/artifacts.ts` (lenient, supports all formats)

### ThreadBundle (Suggestion) Interface

```typescript
interface ThreadBundle {
  id: string;
  threads: Thread[];
  score: number;                  // Internal similarity score
  label: string;                  // Short title (2-6 words)
  description: string;             // One sentence suggestion
  defaultPrompt: string;           // Pre-filled prompt
  preselectedThreadIds: string[]; // Thread IDs
  topicChip?: string;             // Optional visual tag
  sharedKeywords: string[];       // Internal keywords
  // LLM-driven fields (optional):
  kind?: 'create_page' | 'ask_followup' | 'extract_decisions' | 'make_checklist' | 'name_thesis';
  why?: string;                   // <= 140 chars, references concrete detail
  actionLabel?: string;           // <= 24 chars, button text
  draftPrompt?: string;            // Short prompt for Page/follow-up
  confidence?: number;            // 0-1
}
```

**Storage:** Cached in `suggestions_cache.json` (not persisted per-bundle)

### SuggestionsCache Interface

```typescript
interface SuggestionsCache {
  suggestions: ThreadBundle[];
  generatedAt: number;
  inputSignature: string;         // Computed from thread metadata
  sourceThreadIds: string[];       // Thread IDs used in signature
}
```

**Storage:** `suggestions_cache.json` (file-based JSON)

**Signature Computation:** `lib/suggestions-cache.ts` → `computeInputSignature()`
- Format: `threadId:updatedAt:messageCount:lastMessageId:summaryHash|...`
- Includes top 3 most recent threads
- Summary hash: Simple hash function (not cryptographic)

## Core Loop (As Implemented)

### Step 1: Standard AI Chat

**Implementation:**
- User sends message: `POST /api/v3/threads/[threadId]/messages` with `{ content: string, role: 'user' }`
- Route handler: `app/api/v3/threads/[threadId]/messages/route.ts`
- Adds user message via `addMessage()` → updates `thread.lastActivityAt` and `thread.updatedAt`
- Builds page context if `thread.attachedPageIds` exists
- Generates assistant reply via `generateChatReply()`
- Adds assistant message
- Returns `{ ok: true, messages: [userMessage, assistantMessage] }`
- **Background job trigger:** After message added, checks `allMessages.length >= 3`, calls `debouncedSummarizeThread(threadId)`

**Summary Job:**
- Waits 5 seconds (debounce)
- Calls `summarizeThread()` → `lib/jobs/summarize-thread.ts`
- Requires 3+ **total messages** (not user-only)
- Uses system prompt: "Summarize this conversation thread for the user's own future reuse..."
- Retries: 3 attempts with exponential backoff (1s, 2s, 4s)
- On success: Stores summary, triggers `embedThread()` job
- On failure: Logs error, thread remains without summary

**Embedding Job:**
- Triggered after summary succeeds
- Uses `text-embedding-3-small` model
- Skips if `OPENAI_API_KEY` not set
- Stores embedding in `Thread.embedding` field

### Step 2: Dashboard with Suggestions

**Implementation:**
- Dashboard route: `/v4` → `app/v4/page.tsx`
- Fetches suggestions: `GET /api/v3/suggestions`
- Fetches pages: `GET /api/v3/pages`
- **Refresh behavior:**
  - Initial load on mount
  - Refresh on pathname change (when navigating back to `/v4`)
  - Refetch on `threadline:message-sent` custom event (dispatched from thread page)
  - **No polling, no setInterval, no window focus refetch**

**Suggestion Generation Flow:**
1. Check cache: `shouldRegenerateSuggestions()` → `lib/suggestions-cache.ts`
2. If cache hit: Return cached suggestions (no LLM call)
3. If cache miss/thresholds met/cooldown passed:
   - Try LLM generation: `generateLLMSuggestions()` → uses up to 3 recent threads with last ~12 messages
   - If LLM fails or returns < 3 suggestions: Fall back to heuristic
   - Heuristic: Creates 1 bundle per thread (or 3 for single thread)
4. Cache results: `saveSuggestionsCache()`
5. Return bundles

**LLM Generation:**
- Model: `OPENAI_SUGGESTIONS_MODEL` (defaults to `OPENAI_CHAT_MODEL`)
- Input: Up to 3 most recent threads, last ~12 messages each, optional recent pages titles
- Output: JSON with `suggestions` array (3-5 suggestions)
- Each suggestion: `id`, `title`, `kind`, `why`, `actionLabel`, `threadIds`, `draftPrompt`, `confidence`
- Validates required fields before returning

**Heuristic Fallback:**
- Creates bundles from recent threads
- Single thread: 3 bundles with different labels
- Multiple threads: 1 bundle per thread
- Labels: 'Synthesis summary', 'Action plan', 'Open questions', 'Key decisions', 'Discussion points'

### Step 3: Initiate Page Creation

**Implementation:**
- Route: `/v4/p/new` → `app/v4/p/new/page.tsx`
- URL params:
  - `threads`: Comma-separated thread IDs (pre-selects threads)
  - `prompt`: Pre-fills prompt textarea
- Loads threads: `GET /api/v3/threads?includeArchived=false`
- Displays threads with checkboxes (title, summary if available, date)
- User can adjust selection and prompt before generating

### Step 4: Generate Page Preview

**Implementation:**
- User clicks "Generate Preview"
- Calls: `POST /api/v3/pages/preview` with `{ threadIds: string[], intent?: string }`
- Route handler: `app/api/v3/pages/preview/route.ts`
- Validates: At least one thread selected, threads have messages
- Calls: `generatePageDraftFromThreads()` → `lib/page-draft.ts`
- **Token handling:**
  - Estimates tokens: `Math.ceil(text.length / 4)`
  - Threshold: `Math.floor(PAGE_CONTEXT_WINDOW_TOKENS * 0.8)` = 102,400 tokens
  - If over threshold: Replaces oldest threads with summaries (newest-first priority)
  - Uses `Thread.summary` if available, otherwise full messages
- Returns: `{ ok: true, draft: PageDraft }`

**PageDraft Structure:**
```typescript
interface PageDraft {
  title: string;
  one_liner: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  highlights: string[];
  sources: Array<{
    threadId: string;
    messageIds: string[];
  }>;
}
```

**Preview Display:**
- Rendered via `PagePreview` component (`components/v4/page/PagePreview.tsx`)
- Shows title, one-liner, sections, highlights
- Sources panel (collapsible)

### Step 5: Review and Revise

**Implementation:**
- After preview exists, shows "Revise" input + button
- **Unsaved draft revision:** `POST /api/v3/pages/temp/revise` with `{ revisionPrompt: string, draft: PageDraft }`
- **Saved page revision:** `POST /api/v3/pages/[pageId]/revise` with `{ revisionPrompt: string }`
- Revision implementation: `lib/page-draft.ts` → `revisePageDraft(existingDraft, revisionPrompt)`
- Preserves structure unless user explicitly asks to change
- Client-side revert: Stores `previousPageDraft` in state, "Revert" button restores it

### Step 6: Save Page (Commit)

**Implementation:**
- User clicks "Save Page"
- Calls: `POST /api/v3/pages` with `{ title: string, pageDraft: PageDraft, sourceThreadIds: string[] }`
- Route handler: `app/api/v3/pages/route.ts`
- Validates: `title` required, `pageDraft.sections` must be non-empty array
- Creates artifact via `createArtifact()` → `lib/artifacts.ts`
- Stores in `artifacts.json` with `sourceThreadIds` array
- Returns: `{ ok: true, page: Artifact }`
- Navigates to: `/v4/p/${artifact.id}`

### Step 7: Reuse in Chat

**Implementation:**
- User attaches Page to thread: Sets `Thread.attachedPageIds` array
- When sending message: `buildPageContext()` includes Page content
- Page content rendered from `pageDraft`:
  - One-liner summary
  - Sections (headings + paragraphs + bullets)
  - Highlights
- Full content included (no truncation)

## Environment Configuration (As Implemented)

**File:** `lib/env.ts`

**Variables:**
- `OPENAI_API_KEY` - Optional, gracefully disabled if missing
- `OPENAI_CHAT_MODEL` - Default: `'gpt-4o-mini'`
- `OPENAI_PAGE_MODEL` - Default: `'gpt-4o-mini'`
- `OPENAI_SUGGESTIONS_MODEL` - Default: `OPENAI_CHAT_MODEL`

**Model Resolution:**
- `resolveChatModel()` - Validates against available models, falls back to `SAFE_DEFAULT_MODEL` (`'gpt-4o-mini'`)
- `resolvePageModel()` - Same validation pattern
- `resolveSuggestionsModel()` - Falls back to chat model if not set
- Model validation: Caches available model IDs for 5 minutes

## Storage Layer (As Implemented)

**Files:**
- `threads.json` - Thread storage (keyed by thread ID)
- `messages.json` - Message storage (keyed by message ID)
- `artifacts.json` - Artifact/Page storage (keyed by artifact ID)
- `artifact_items.json` - Legacy artifact items (keyed by item ID)
- `suggestions_cache.json` - Suggestions cache (single object)

**Implementation:** `lib/safe-fs.ts`
- Atomic writes: Write to temp file, rename (atomic on most filesystems)
- Mutex: In-process mutex per file (prevents concurrent writes)
- Zod validation: All reads validated against schemas
- Fallback: Returns empty object `{}` if file doesn't exist
- Error handling: Moves corrupted files to backup, returns fallback

**Read Pattern:**
```typescript
const data = await safeRead(FILE_PATH, ZodSchema, fallback);
```

**Write Pattern:**
```typescript
await safeWrite(FILE_PATH, JSON.stringify(data, null, 2));
```

## Background Jobs (As Implemented)

**Job Queue:** `lib/jobs/job-queue.ts`
- In-memory debounce map: `Map<threadId, NodeJS.Timeout>`
- Debounce: 5 seconds after last message
- Fire-and-forget: Jobs never block API responses
- After summary succeeds: Triggers `embedThread()` job

**Summary Job:** `lib/jobs/summarize-thread.ts`
- Trigger: Thread has 3+ **total messages** (user + assistant)
- Retry: 3 attempts, exponential backoff (1s, 2s, 4s)
- On failure: Returns `null`, logs error, thread remains without summary
- System prompt: Fixed template in code

**Embedding Job:** `lib/jobs/embed-thread.ts`
- Trigger: After summary succeeds
- Model: `text-embedding-3-small`
- Skips if `OPENAI_API_KEY` not set
- On failure: Returns `null`, logs error, thread remains without embedding

## Suggestions System (As Implemented)

### Cache Gating Logic

**File:** `lib/suggestions-cache.ts`

**Thresholds:**
- `MIN_NEW_CHARS = 500` - Minimum characters in recent messages (last 4 messages per thread)
- `MIN_NEW_TURNS = 2` - Minimum user messages in recent messages
- `COOLDOWN_MS = 120000` - 2 minutes between regenerations

**Signature Computation:**
- Input: Top 3 most recent threads (sorted by `lastActivityAt`)
- For each thread: `threadId:updatedAt:messageCount:lastMessageId:summaryHash`
- Summary hash: Simple hash function (not cryptographic)
- Signature: Joined with `|` separator

**Regeneration Logic:**
1. Read cache from `suggestions_cache.json`
2. Compute current signature
3. If signature unchanged → return cache (no LLM call)
4. If signature changed:
   - Check cooldown: If < 2 minutes → return cache
   - Check thresholds: If < 500 chars AND < 2 turns → return cache
   - If thresholds met AND cooldown passed → regenerate
5. Save new cache after generation

**Logging:**
- `[SUGGESTIONS] cache_miss` - No cache exists
- `[SUGGESTIONS] cache_hit` - Signature unchanged
- `[SUGGESTIONS] threshold_skip` - Thresholds not met
- `[SUGGESTIONS] cooldown_skip` - Cooldown not passed
- `[SUGGESTIONS] regenerated` - All conditions met, regenerating
- `[SUGGESTIONS] cached N suggestions` - After saving cache

### LLM Generation

**Implementation:** `lib/thread-bundles.ts` → `generateLLMSuggestions()`

**Input:**
- Up to 3 most recent threads (sorted by `lastActivityAt`)
- Last ~12 messages per thread
- Optional: Recent pages titles (up to 5)

**LLM Prompt:**
- System prompt: Defines JSON schema, rules for suggestions
- User prompt: Thread contexts + pages context
- Response format: `{ type: 'json_object' }`
- Temperature: 0.7

**Output Validation:**
- Validates: `title` (string, non-empty), `threadIds` (array, non-empty), `why` (string, non-empty)
- Filters invalid suggestions
- Ensures at least one thread found for each suggestion

**Fallback:**
- If LLM fails or returns < 3 suggestions: Falls back to heuristic
- Heuristic: Creates 1 bundle per thread (or 3 for single thread)
- Labels: Generic labels from fixed array

### Client Refresh Behavior

**File:** `app/v4/page.tsx`

**Refresh Triggers:**
1. Initial mount: `useEffect(() => { loadBundles(); }, [loadBundles])`
2. Pathname change: `useEffect(() => { if (pathname === '/v4') loadBundles(); }, [pathname])`
3. Custom event: `window.addEventListener('threadline:message-sent', handleMessageSent)`

**No Polling:**
- No `setInterval`
- No `refreshInterval`
- No window focus refetch (removed)

**Event Dispatch:**
- After successful message send: `window.dispatchEvent(new CustomEvent('threadline:message-sent'))`
- Location: `app/v4/t/[threadId]/page.tsx` → `handleSend()` function

## Page Draft Generation (As Implemented)

**File:** `lib/page-draft.ts`

**Token Estimation:**
- Heuristic: `Math.ceil(text.length / 4)` tokens per character
- Estimates tokens for all thread messages
- Adds 20% buffer for system prompt

**Truncation Logic:**
- Threshold: `Math.floor(PAGE_CONTEXT_WINDOW_TOKENS * 0.8)` = 102,400 tokens
- If over threshold:
  1. Sort threads by recency (newest first)
  2. Keep newest threads with full messages
  3. Replace oldest threads with summaries
  4. If thread has no summary, keep full messages (prioritizes newest)
- Result: Always stays under threshold

**Context Window:**
- Constant: `PAGE_CONTEXT_WINDOW_TOKENS = 128000` (exported from `lib/ai/openai.ts`)
- Assumed model: `gpt-4o-mini` (128k context window)

**Revision:**
- Function: `revisePageDraft(existingDraft, revisionPrompt)`
- Preserves structure unless user explicitly asks to change
- Uses LLM with revision prompt
- Returns revised `PageDraft`

## API Surface (As Implemented)

### Threads API

**`GET /api/v3/threads`**
- Query params: `?includeArchived=false` (optional)
- Returns: `{ ok: true, threads: Thread[] }`
- Headers: `Cache-Control: no-store`

**`POST /api/v3/threads`**
- Body: `{ title?: string, attachedPageIds?: string[], modelPreset?: 'fast' | 'balanced' | 'deep' }`
- Returns: `{ ok: true, thread: Thread }`
- Creates thread with `lastActivityAt = createdAt`

**`GET /api/v3/threads/[threadId]`**
- Returns: `{ ok: true, thread: Thread }` or `{ ok: false, error: string }` (404)

**`POST /api/v3/threads/[threadId]/messages`**
- Body: `{ content: string, role: 'user' }` (role must be 'user')
- Returns: `{ ok: true, messages: [userMessage, assistantMessage] }`
- Triggers: Summary job if `allMessages.length >= 3`
- Updates: `thread.lastActivityAt`, `thread.updatedAt`

**`GET /api/v3/threads/[threadId]/messages`**
- Returns: `{ ok: true, messages: Message[] }`

### Pages API

**`GET /api/v3/pages`**
- Returns: `{ ok: true, pages: Artifact[] }`
- Headers: `Cache-Control: no-store`

**`POST /api/v3/pages`**
- Body: `{ title: string, pageDraft: PageDraft, sourceThreadIds?: string[] }`
- Validates: `title` required, `pageDraft.sections` must be non-empty array
- Returns: `{ ok: true, page: Artifact }`
- Stores `sourceThreadIds` on artifact

**`GET /api/v3/pages/[pageId]`**
- Returns: `{ ok: true, page: Artifact, pageDraft: PageDraft }` or 404
- Route param: `pageId` (Next.js decodes automatically)

**`POST /api/v3/pages/preview`**
- Body: `{ threadIds: string[], intent?: string }`
- Validates: At least one thread selected, threads have messages
- Returns: `{ ok: true, draft: PageDraft, meta: { threadIds, prompt } }`

**`POST /api/v3/pages/temp/revise`**
- Body: `{ revisionPrompt: string, draft: PageDraft }`
- Returns: `{ ok: true, draft: PageDraft }`
- For unsaved drafts only

**`POST /api/v3/pages/[pageId]/revise`**
- Body: `{ revisionPrompt: string }`
- Returns: `{ ok: true, draft: PageDraft }`
- Loads existing artifact, revises `pageDraft`

### Suggestions API

**`GET /api/v3/suggestions`**
- Query params: `?maxBundles=5` (optional, default 5)
- Returns: `{ ok: true, bundles: ThreadBundle[] }`
- Headers: `Cache-Control: no-store` (client-side, server uses file cache)
- **Cache check:** Before generating, checks `shouldRegenerateSuggestions()`
- **Logging:** `[V3-SUGGESTIONS-API] Returning cached suggestions` or `[V3-SUGGESTIONS-API] Generated N bundles`

## UI Components (V4 Implementation)

### Layout Components

**`V4Layout`** (`components/v4/layout/V4Layout.tsx`)
- Main layout shell: Left rail + main pane
- Wraps all V4 pages

**`LeftRail`** (`components/v4/layout/LeftRail.tsx`)
- Navigation: Home, Settings
- Actions: "New Chat", "Create Page"
- Tabs: Threads / Pages
- Archive toggle for threads
- Active route highlighting
- Fetches: `GET /api/v3/threads`, `GET /api/v3/pages`
- Refresh: On tab switch, on navigation

### Shared Components

**`Button`** (`components/v4/shared/Button.tsx`)
- Variants: `primary`, `secondary`
- Reusable button component

**`Input`** (`components/v4/shared/Input.tsx`)
- Label, error support
- Passes through `onChange` prop

**`LoadingSkeleton`** (`components/v4/shared/LoadingSkeleton.tsx`)
- Reusable skeleton loader

**`ErrorMessage`** (`components/v4/shared/ErrorMessage.tsx`)
- Inline error message with retry

**`EmptyState`** (`components/v4/shared/EmptyState.tsx`)
- Empty state component with title, description, optional action

### Card Components

**`SuggestionCard`** (`components/v4/shared/cards/SuggestionCard.tsx`)
- Displays: `label` (title), `topicChip` (if present), `description` (why), `defaultPrompt`, `actionLabel` (if LLM)
- Handles both LLM and heuristic bundles
- Hides `topicChip` if value is "Fallback"

**`PageCard`** (`components/v4/cards/PageCard.tsx`)
- Displays: Page title, date
- Links to `/v4/p/[pageId]`

### Thread Components

**`ThreadHeader`** (`components/v4/thread/ThreadHeader.tsx`)
- Displays: Thread title, attached pages as chips
- Chips link to `/v4/p/[pageId]`

**`MessageBubble`** (`components/v4/thread/MessageBubble.tsx`)
- Renders: Message content, role styling, timestamp
- User: Right-aligned, dark background
- Assistant: Left-aligned, light background

**`MessageList`** (`components/v4/thread/MessageList.tsx`)
- Renders: List of messages, auto-scroll, loading skeletons, empty state
- Shows "Generating..." indicator when `generating` prop is true
- Uses `message.id` as React key (not array index)

**`Composer`** (`components/v4/composer/Composer.tsx`)
- Sticky bottom composer
- Auto-expanding textarea
- Send button
- Enter = send, Shift+Enter = newline

### Page Components

**`PagePreview`** (`components/v4/page/PagePreview.tsx`)
- Renders: Page draft in document-like style
- Shows: Title, one-liner, sections, highlights

**`PageDocument`** (`components/v4/page/PageDocument.tsx`)
- Renders: Saved page in document-like style
- Shows: Sources with links to `/v4/t/[threadId]`
- Includes: "Start chat with this page" CTA (creates new thread with attached page)

## Failure Modes (As Implemented)

### Thread Summary Failures

- **No API key:** Summary job skips, thread remains without summary
- **LLM failure:** Retries 3 times, then gives up, thread remains without summary
- **Empty summary:** Treats as failure, retries
- **Thread not found:** Logs warning, returns null

### Suggestions Failures

- **Cache read failure:** Treats as cache miss, regenerates
- **LLM failure:** Falls back to heuristic generation
- **Heuristic failure:** Returns empty array, API still returns 200
- **Invalid LLM response:** Filters invalid suggestions, returns valid ones
- **No threads:** Returns empty array

### Page Generation Failures

- **No threads selected:** Returns 400 error
- **Threads have no messages:** Returns 400 error
- **LLM failure:** Returns 500 error with message
- **Token estimation error:** Falls back to full messages (may exceed context window)

### Storage Failures

- **File read error:** Returns fallback (empty object `{}`)
- **File write error:** Logs error, throws (caller handles)
- **Corrupted file:** Moves to backup, returns fallback
- **Zod validation error:** Moves to backup, returns fallback

## Known Discrepancies with v3 Spec

### Summary Trigger

**v3 Spec claims:** "After user message added, background job triggered (if thread has 3+ messages)" and "Only user messages trigger"

**Actual implementation:** Triggers on 3+ **total messages** (user + assistant), not user-only. See `app/api/v3/threads/[threadId]/messages/route.ts` line 145: `if (allMessages.length >= 3)`.

### Suggestions Caching

**v3 Spec claims:** "Suggestions recomputed on dashboard load (no persistent caching required for MVP)"

**Actual implementation:** Server-side caching with `suggestions_cache.json`, threshold gating, cooldown. See `lib/suggestions-cache.ts`.

### Suggestions Refresh

**v3 Spec claims:** "Suggestions recomputed on dashboard load"

**Actual implementation:** Cached server-side, only regenerates when thresholds met. Client refetches on mount, pathname change, and message-sent event. No polling.

### LLM-Driven Suggestions

**v3 Spec claims:** "Suggestions generated using heuristic algorithm"

**Actual implementation:** LLM-driven generation with heuristic fallback. LLM generates 3-5 suggestions with structured JSON schema. Falls back to heuristic if LLM fails or returns < 3 suggestions.

### Model Configuration

**v3 Spec claims:** Only `OPENAI_CHAT_MODEL` and `OPENAI_PAGE_MODEL`

**Actual implementation:** Also includes `OPENAI_SUGGESTIONS_MODEL` (defaults to `OPENAI_CHAT_MODEL`). See `lib/env.ts`.

### UI Routes

**v3 Spec claims:** Routes at `/artifacts/new`, `/threads/[threadId]`

**Actual implementation:** Primary UI is V4 routes (`/v4/*`). Legacy routes still exist but V4 is the current interface.

## Implementation Details

### Thread Activity Tracking

- `lastActivityAt` set on thread creation
- Updated when message added via `addMessage()`
- Used for sorting threads (most recent first)
- Falls back to `updatedAt` or `createdAt` if `lastActivityAt` missing

### Message Addition

- `addMessage()` updates both `thread.updatedAt` and `thread.lastActivityAt`
- Thread title auto-generated from first user message if title is "New chat"
- Title generation: `generateThreadTitle()` → calls LLM with first message

### Page Revision

- Two endpoints: `/temp/revise` (unsaved) and `/[pageId]/revise` (saved)
- Both use same `revisePageDraft()` function
- Temp revise requires `draft` in body
- Saved revise loads artifact from storage

### Error Handling

- All API routes return `{ ok: boolean, data?: any, error?: string }`
- Status codes: 200 (success), 400 (bad request), 404 (not found), 500 (server error), 503 (service unavailable)
- Client-side: Displays error messages, allows retry
- Server-side: Logs errors, returns user-friendly messages

### Model Validation

- Caches available model IDs for 5 minutes
- Validates requested model against available models
- Falls back to `SAFE_DEFAULT_MODEL` (`'gpt-4o-mini'`) if model not found
- Logs warnings when fallback occurs

## Storage File Locations

All storage files in `process.cwd()` (project root):

- `threads.json` - Thread storage
- `messages.json` - Message storage
- `artifacts.json` - Artifact/Page storage
- `artifact_items.json` - Legacy artifact items
- `suggestions_cache.json` - Suggestions cache

**Note:** Files are gitignored (see `.gitignore`)

## API Response Formats

### Success Response

```typescript
{
  ok: true,
  data: T,  // or specific field name (thread, page, bundles, etc.)
}
```

### Error Response

```typescript
{
  ok: false,
  error: string
}
```

**Status Codes:**
- 200: Success
- 400: Bad request (validation error)
- 404: Not found
- 500: Server error
- 503: Service unavailable (e.g., LLM unavailable)

## Client-Server Boundaries

### Server Components

- API routes (`app/api/**/route.ts`)
- Server-side data fetching in layouts (if any)

### Client Components

- All V4 pages (`app/v4/**/page.tsx`) are `'use client'`
- All V4 components (`components/v4/**`) are client components
- Uses `fetch()` with `cache: 'no-store'` for data fetching
- Uses React hooks (`useState`, `useEffect`, `useCallback`)

### Navigation

- Uses Next.js `next/navigation`: `useRouter()`, `useParams()`, `useSearchParams()`, `usePathname()`
- Client-side navigation: `router.push()`, `router.replace()`
- No server-side redirects in V4 UI

## Development Setup

**Run command:** `npm run dev` (from `threadline/` directory)

**Dev server:** Binds to `127.0.0.1:3000`

**Environment:** `.env.local` file (gitignored)

**Required:** None (all env vars optional with defaults)

**Recommended:** `OPENAI_API_KEY` for LLM features

## Testing

**Manual testing:** Primary verification method

**Automated tests:** Playwright tests exist (`tests/` directory)

**Test data:** Can be seeded via `/api/debug/seed` endpoint (if exists)

## Deployment Considerations

**Storage:** File-based JSON (not suitable for serverless without shared filesystem)

**Jobs:** In-memory debounce (not suitable for multi-instance deployments)

**Cache:** File-based (not suitable for multi-instance deployments)

**Model validation:** Caches model list for 5 minutes (works in serverless)

## Remaining Ambiguities

1. **Page length truncation:** No explicit threshold for Page content when attached to threads. Current implementation includes full content.

2. **Multi-instance deployment:** File-based storage and in-memory jobs not suitable for horizontal scaling. Would need migration to database + job queue.

3. **Legacy route deprecation:** V3 spec doesn't mention legacy routes, but they still exist and function. No deprecation plan documented.

4. **Error recovery:** Some errors are logged but not surfaced to user (e.g., cache write failures).

5. **Model preset usage:** `modelPreset` field exists but actual model selection logic may not fully use it in all code paths.
