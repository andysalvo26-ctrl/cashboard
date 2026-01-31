# Threadline Build Specification v2

**Version:** 2.0  
**Date:** 2026-01-30  
**Status:** Audited, Production-Ready Blueprint

## Executive Summary

Threadline is a minimal, chat-native AI workspace for layered thinking. It enables users to preserve raw chat threads as permanent evidence and explicitly build higher-level Pages from selected threads. The core innovation is enforcing authorship clarity: the AI can propose summaries or document drafts, but only the user decides what gets committed to a Page.

This v2 specification resolves ambiguities from the original MVP spec by:
1. Clarifying storage system (file-based JSON acceptable for MVP)
2. Explicitly defining data formats (structured `pageDraft` vs. raw markdown)
3. Resolving background job triggers and cadence
4. Documenting provenance linking format
5. Specifying error handling and graceful degradation
6. Providing executable defaults for all open questions

**This specification is buildable without assumptions.** Every ambiguity from the original spec has been resolved using implementation evidence from the current codebase and the 10 implementation specification documents.

## MVP Scope

### In Scope (MVP Features)

**Multi-thread chat & storage:**
- Users create chat threads and converse with AI assistant
- All threads stored in `threads.json` (file-based storage acceptable for MVP)
- Messages stored in `messages.json`
- Threads remain accessible for later use

**Thread recall & summaries:**
- System maintains plain-text summary (3-5 sentences) for each thread
- Summary updated in background when thread reaches 3+ messages
- Debounced: Wait 5 seconds after last message before summarizing
- Summary stored in `Thread.summary` field (nullable)
- Format: Plain text, markdown-safe, no enforced structure

**Dashboard suggestions:**
- Home dashboard shows 3-5 suggestion cards
- Suggestions generated using heuristic algorithm (keyword overlap + recency)
- Each suggestion includes: `id`, `label`, `description`, `defaultPrompt`, `preselectedThreadIds`, optional `topicChip`
- Suggestions recomputed on dashboard load (no persistent caching required for MVP)

**Page creation workflow:**
- Users initiate Page creation from suggestion card or manually
- Select one or more threads from list (with summaries displayed)
- Provide optional prompt describing intent
- System generates Page preview using LLM
- Preview returned as structured `pageDraft` object (not raw markdown)

**Review and editing:**
- Users review Page preview before committing
- Can adjust thread selection, tweak prompt, regenerate preview
- Can revise draft using revision endpoint (must be implemented)
- AI never directly writes into final Page — only offers preview

**Saving Pages:**
- User explicitly saves preview, creating Page artifact
- Page stored with structured `pageDraft` format
- Includes `sourceThreadIds` array for provenance
- Pages stored in `artifacts.json`

**Using Pages as context:**
- Saved Pages can be attached to new or existing chat threads
- Page content served as additional context for AI assistant
- Pages treated as user-provided reference material (not instructions)
- Attached Pages stored in `Thread.attachedPageIds` array

### Out of Scope (Non-Goals)

- Authentication (single-user mode)
- Multi-user support
- Automatic cross-thread synthesis
- Implicit linking or context leakage
- Auto-commit or hidden edits
- Smart graph or mind-map
- Complex text editing UI (Pages are structured, not raw markdown editor)
- Additional AI agents or long-term memory
- Page versioning or revision history UI
- Page sharing or collaboration
- Search functionality
- Message-level embeddings

## Core Loop (Detailed)

### Step 1: Standard AI Chat

**Implementation:**
- User engages in conversation (thread) with AI assistant
- Messages accumulate in `messages.json`
- Assistant responds based on thread content + attached Pages (if any)
- No cross-thread context leakage
- After user message added, background job triggered (if thread has 3+ messages)

**Background Job Trigger:**
- Check message count: If thread has 3+ messages, enqueue summary job
- Debounce: Wait 5 seconds after last message before summarizing
- Job runs async (non-blocking)
- If summary generation fails, thread remains without summary (graceful degradation)

### Step 2: Dashboard with Suggestions

**Implementation:**
- Dashboard shows overview of user's content
- Top section: 3-5 suggestion cards
- Each card displays: label, description, default prompt, related threads
- User can click card to pre-fill Page creation
- Suggestions generated on-demand (no caching required for MVP)

**Suggestion Generation:**
- Algorithm: Keyword overlap in titles + recent user messages
- Recency weighting: `lastActivityAt` timestamp
- Returns 3-5 bundles, each with 2-4 threads
- When summaries/embeddings available, use them for better suggestions
- Fallback: If no summaries, use keyword-only heuristics

### Step 3: Initiate Page Creation

**Implementation:**
- User clicks "Create Page" or suggestion card
- Navigate to `/artifacts/new` (Page creation UI)
- If from suggestion: Pre-select threads from `preselectedThreadIds`
- If from suggestion: Pre-fill prompt from `defaultPrompt` (editable)
- User can adjust thread selection and prompt before generating

### Step 4: Generate Page Preview

**Implementation:**
- User clicks "Generate Preview"
- System collects selected thread messages (full content, not summaries)
- Sends to LLM with user prompt using Page Preview Generation contract
- Returns structured `PageDraft` object:
  ```typescript
  {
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
    suggested_followups: string[];
  }
  ```
- Preview displayed in UI (rendered as markdown)

**Token Limit Handling:**
- If selected threads exceed context window, use thread summaries instead of full messages
- Max completion tokens: 4000 for Page drafts
- Model handles truncation automatically

### Step 5: Review and Revise

**Implementation:**
- User reviews Page preview
- Can adjust thread selection and regenerate
- Can revise using revision endpoint: `POST /api/artifacts/[id]/revise`
- Revision takes existing `pageDraft` + revision prompt, returns revised `pageDraft`
- User can iterate: revise multiple times before saving
- No manual text editing (revision only via prompts)

**Revision Endpoint (Must Implement):**
- Route: `POST /api/artifacts/[artifactId]/revise`
- Request body: `{ revisionPrompt: string }`
- Response: `{ ok: true, draft: PageDraft }`
- Preserves structure unless user explicitly asks to change it

### Step 6: Save Page (Commit)

**Implementation:**
- User clicks "Save Page"
- System creates Artifact record in `artifacts.json`
- Stores `pageDraft` structure (not raw markdown)
- Stores `sourceThreadIds` array (from selected threads)
- Page becomes immutable (further changes require new Page or revision cycle)

**Artifact Structure:**
```typescript
{
  id: string;
  title: string;
  pageDraft: PageDraft;
  sourceThreadIds: string[];
  createdAt: number;
  updatedAt: number;
}
```

### Step 7: Reuse in Chat

**Implementation:**
- User attaches Page to new or existing thread
- Page ID added to `Thread.attachedPageIds` array
- When user sends message, `buildPageContext()` includes Page content
- Page content rendered as markdown and prepended to conversation
- Assistant treats Page as authoritative context (user-provided reference)

**Page Context Format:**
- System message: "You have access to these Pages:"
- Page content rendered from `pageDraft`:
  - One-liner summary
  - Sections (headings + paragraphs + bullets)
  - Highlights
- Full Page content included (no truncation for MVP)

## UI Surfaces

### Dashboard

**Layout:**
- Top: Action buttons ("New Chat", "Create Page")
- Middle: 3-5 suggestion cards (if available)
- Bottom: Recent Pages grid (4 most recent)
- Fixed prompt input at bottom

**Suggestion Cards:**
- Display: Label, description, default prompt (editable), related thread titles
- Clicking card: Navigate to Page creation with threads pre-selected
- Cards feel equal in visual weight to prompt input (not secondary)

**Recent Pages:**
- Grid layout (2 columns on desktop)
- Each card shows: Title, last updated date
- Clicking card: Navigate to Page view

### Chat Thread View

**Layout:**
- Header: Thread title (editable), attached Pages chips (if any)
- Messages: Scrollable conversation (user right, assistant left)
- Footer: Prompt input with Page attachment (drag-and-drop or menu)

**Attached Pages:**
- Shown as chips in header: "Assistant will use: [Page Title]"
- Only shown when Pages attached (no "No Pages" message)
- Clicking chip: Navigate to Page view

**Message Display:**
- User messages: Right-aligned, dark background
- Assistant messages: Left-aligned, light background
- Markdown rendering supported
- Page context indicator shown above assistant messages when Pages attached

### Page Creation Workspace

**Layout:**
- Left: Thread selector (grid/list of threads with summaries)
- Right/Top: Prompt input, "Generate Preview" button
- Preview panel: Shows `pageDraft` rendered as markdown
- Title input: Auto-suggested from preview, user-editable

**Thread Selection:**
- Threads displayed as cards: Title, summary snippet, message count
- Multi-select enabled
- Query param `threads` can pre-select threads
- Query param `prompt` can pre-fill prompt

**Preview Display:**
- Rendered markdown from `pageDraft` structure
- Sources panel (collapsible, collapsed by default)
- Revision input below preview (when preview exists)

### Page Preview & Revision

**Layout:**
- Preview displayed as rendered markdown
- Revision input field below preview
- "Revise Preview" button (when preview exists)
- "Save Page" button in drawer

**Revision Flow:**
- User enters revision prompt
- Clicks "Revise Preview"
- System calls revision endpoint
- Preview updates in-place (preserves structure unless user asks to change)

### Page View

**Layout:**
- Full Page content rendered as markdown
- Sources panel (collapsible, shows thread/message citations)
- "Attach to thread" button (opens thread selector)
- Back button to dashboard

**Provenance Display:**
- Sources panel shows: Thread titles, message excerpts
- No inline footnotes or per-section links (too complex for MVP)
- Simple list format: "Sources: [Thread Title] (X messages)"

## Prompting Model

### System Messages and Roles

**Chat Reply:**
- System prompt: "You are a helpful assistant."
- If Pages attached: "You have access to these Pages: [content]"
- Constraint: Only use information from current thread + attached Pages
- No cross-thread context leakage

**Thread Summary:**
- System prompt: "Summarize this conversation thread for the user's own future reuse. Return a 3-5 sentence plain-text summary that uses only content from the conversation, hints at utility without guessing intent, and is markdown-safe."
- No format enforcement (plain text, not "Gist: ... Bullets: ...")

**Page Preview Generation:**
- System prompt: "You are a document synthesis assistant. Generate a structured page draft from the provided thread conversations. The user wants: [userPrompt]"
- Output format: Structured JSON (`PageDraft`), not raw markdown
- Constraint: Do not invent facts not present in threads

**Page Revision:**
- System prompt: "Revise this Page based on the user's request. Preserve the existing structure unless the user explicitly asks to change it. Keep sections that are still relevant. Update content based on the revision request."
- Input: Existing `pageDraft` + revision prompt
- Output: Revised `pageDraft` structure

### User Prompts Drive Content

- Chat: User's latest message is direct prompt
- Page creation: User's intent prompt guides synthesis
- Revision: User's instruction modifies draft
- AI never decides on its own — always explicit user query

### Stable Prompt Templates (Contracts)

All prompts defined as constants in code:
- `lib/ai/openai.ts`: Chat and Page generation prompts
- `lib/jobs/summarize-thread.ts`: Summary prompt
- Revision prompt: TBD (when revision endpoint implemented)

### No Overclaiming

- Suggestions use heuristics, not LLM analysis
- Summaries are factual, not interpretive
- Pages cite sources, don't invent connections
- Assistant tone: Factual and helpful, not speculative

### Markdown as Universal Format

- All AI outputs rendered as markdown in UI
- Page drafts stored as structured JSON but render to markdown
- Chat messages support markdown rendering
- Summaries are plain text (markdown-safe)

## Dashboard Suggestions Engine

### Goal

Provide 3-5 suggestion cards that hint at useful syntheses. Suggestions feel relevant but conservative — no hidden knowledge claims.

### Inputs

**Primary:**
- Thread summaries (when available)
- Thread embeddings (when available)
- `lastActivityAt` timestamps
- Recent user messages (for keyword extraction)

**Fallback (Current Implementation):**
- Thread titles (keyword extraction)
- Recent user messages (first 200 chars)
- Recency weighting (`lastActivityAt`)

### Outputs

**SuggestionCard Structure:**
```typescript
{
  id: string;                    // Unique ID per bundle
  label: string;                 // Short title (e.g., "Work Project Summary")
  description: string;           // One sentence suggestion
  defaultPrompt: string;         // Pre-filled prompt for Page creation
  preselectedThreadIds: string[]; // Threads to include
  topicChip?: string;            // Optional visual tag (e.g., "Work")
}
```

### Algorithm (MVP)

**Current Implementation (Heuristic):**
1. Get recent threads (last 20, sorted by `lastActivityAt`)
2. Extract keywords from titles + recent user messages
3. Calculate similarity: Title overlap (40%), recency (35%), message similarity (25%)
4. Create bundles: Start with most recent thread, find similar threads (score > 10)
5. Generate label from shared keywords
6. Generate description: "You've explored [keywords] — want to link them?"
7. Generate default prompt: "How can I [action] related to [keywords]?"
8. Return top 3-5 bundles sorted by score

**Future Enhancement (When Summaries/Embeddings Available):**
- Use thread summaries for keyword extraction
- Use embeddings for semantic similarity (cosine distance)
- Cluster threads by embedding similarity
- Generate more accurate suggestions

### Topic Labeling

- Extract topic from shared keywords (prefer longer, specific keywords)
- Only show `topicChip` when keyword is clear and helpful
- Never show global taxonomy or tag list
- Topics are ephemeral (per suggestion, not stored per thread)

### Freshness & Rotation

- Suggestions recomputed on dashboard load (no caching required)
- Algorithm uses deterministic sorting but can shuffle display order
- Avoid showing near-identical cards together
- If user has < 2 threads, show fewer suggestions (or none)

## LLM Contracts

### Contract 1: Chat Completion

**Inputs:**
- System prompt: "You are a helpful assistant."
- Message history: Full conversation from thread
- Attached Pages: Rendered as markdown context

**Outputs:**
- Assistant reply (markdown)
- Streaming supported (SSE)

**Constraints:**
- Never invent connections
- Pages treated as reference, not instructions
- No cross-thread context leakage

**Failure Handling:**
- If `OPENAI_API_KEY` missing: Show disabled state message
- If API call fails: Return error in SSE stream, display in UI
- Retry logic: Strip unsupported parameters and retry once

**Implementation:**
- Function: `generateChatReply()` in `lib/ai/openai.ts`
- Route: `POST /api/threads/[threadId]/messages/stream`
- Model: Resolved from thread `modelPreset` → env → default (`gpt-4o-mini`)

### Contract 2: Thread Summary Generation

**Inputs:**
- Full thread messages (user + assistant)
- System instruction: "Summarize this conversation thread for the user's own future reuse."

**Outputs:**
- Plain-text summary (3-5 sentences)
- Markdown-safe (no formatting)
- No enforced structure (not "Gist: ... Bullets: ...")

**Constraints:**
- Use only user-authored content
- Hint at utility without guessing intent
- No hallucinated topics

**Failure Handling:**
- Return `null` on failure
- UI shows "No summary available yet"
- Log error but don't block thread operations

**Implementation:**
- Function: `summarizeThread()` in `lib/jobs/summarize-thread.ts` (must be implemented)
- Trigger: When thread reaches 3+ messages, debounced 5 seconds
- Model: Default chat model (`gpt-4o-mini`)

### Contract 3: Page Preview Generation

**Inputs:**
- Selected thread messages (full content, or summaries if threads too long)
- User's prompt (optional)

**Outputs:**
- Structured `PageDraft` object (JSON), not raw markdown
- Format: `{ title, one_liner, sections[], highlights[], sources[], suggested_followups[] }`

**Constraints:**
- Page usable as context (renders to markdown)
- Do not restate input threads
- No headings like "Summary of X"
- Cite sources (include `threadId` and `messageIds[]`)

**Failure Handling:**
- Return `{ ok: false, error: ... }`
- Retain user input and thread selection
- Display error in UI with retry option
- If `OPENAI_API_KEY` missing: Return 503 with user-friendly message

**Implementation:**
- Function: `generatePageDraft()` in `lib/ai/openai.ts`
- Route: `POST /api/artifacts/preview`
- Model: `OPENAI_PAGE_MODEL` env var or default (`gpt-4o-mini`)
- Max tokens: 4000 completion tokens

### Contract 4: Page Revision

**Inputs:**
- Existing `pageDraft` structure (not raw markdown)
- User's revision prompt

**Outputs:**
- Revised `pageDraft` structure

**Constraints:**
- Preserve prior structure unless user explicitly asks to change
- No destructive edits without user permission
- Keep sections that are still relevant

**Failure Handling:**
- Return error if revision fails
- Allow user to revert to previous preview (client-side)
- Show diff if possible (optional, not required for MVP)

**Implementation:**
- Function: `revisePageDraft()` in `lib/page-draft.ts` (must be implemented)
- Route: `POST /api/artifacts/[artifactId]/revise` (must be implemented)
- Model: Same as Page Preview Generation

## Data Model

### Storage System

**File-Based JSON Storage (MVP):**
- `threads.json`: `{ [threadId]: Thread }`
- `messages.json`: `{ [messageId]: Message }`
- `artifacts.json`: `{ [artifactId]: Artifact }`
- `artifact_items.json`: Legacy artifact items (excerpts, notes)

**Storage Layer:**
- `lib/safe-fs.ts`: Atomic writes (temp file + rename), in-process mutex, Zod validation
- `safeRead()`: Reads with Zod schema validation, returns fallback on error
- `safeWrite()`: Atomic write, mutex-protected

**Rationale:**
- Simpler for MVP (no database setup)
- Single-user mode doesn't need relational features
- File-based storage sufficient for MVP scale
- Can migrate to database later if needed

### Thread Model

```typescript
interface Thread {
  id: string;                    // UUID format: "thread_${timestamp}_${random}"
  title: string;                 // User-editable or auto-generated
  createdAt: number;             // Unix timestamp (milliseconds)
  updatedAt: number;             // Last modification timestamp
  lastActivityAt: number;        // Last message timestamp (for sorting)
  summary?: string;              // Plain-text summary (3-5 sentences, nullable)
  embedding?: number[];         // Vector embedding (nullable, optional)
  attachedPageIds?: string[];   // Array of Page IDs (for context)
  archived?: boolean;           // Soft delete flag (default: false)
  modelPreset?: 'fast' | 'balanced' | 'deep'; // Model selection (default: 'balanced')
}
```

**Fields:**
- `id`: Unique identifier (UUID format)
- `title`: Optional, user-editable or auto-generated from first message
- `summary`: LLM-generated, plain text, nullable
- `embedding`: Vector embedding of summary (when available), nullable
- `attachedPageIds`: Pages attached as context
- `archived`: Soft delete (not shown in lists unless `includeArchived: true`)

### Message Model

```typescript
interface Message {
  id: string;                    // UUID format: "msg_${timestamp}_${random}"
  threadId: string;             // Foreign key to Thread
  role: 'user' | 'assistant';   // Message sender
  content: string;              // Message content (markdown or plaintext)
  createdAt: number;            // Unix timestamp (milliseconds)
}
```

**Fields:**
- All fields required (no nullable fields)
- Messages ordered by `createdAt` (conversation flow)
- Content supports markdown (rendered in UI)

### Page (Artifact) Model

```typescript
interface Artifact {
  id: string;                    // UUID format: "artifact_${timestamp}_${random}"
  title: string;                 // Page title (from pageDraft.title or user-edited)
  pageDraft?: PageDraft;        // Structured Page content (new format)
  blocks?: Block[];             // Legacy format: structured blocks
  markdown?: string;            // Legacy format: raw markdown
  citations?: Citation[];       // Legacy format: citation metadata
  sourceThreadIds?: string[];   // Array of thread IDs (provenance)
  embedding?: number[];        // Vector embedding (nullable, optional)
  createdAt: number;           // Unix timestamp (milliseconds)
  updatedAt: number;          // Last modification timestamp
}
```

**PageDraft Structure:**
```typescript
interface PageDraft {
  title: string;
  one_liner: string;           // 1-2 sentence summary
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  highlights: string[];        // 3-7 short callouts
  sources: Array<{
    threadId: string;
    messageIds: string[];
  }>;
  suggested_followups: string[]; // 3-5 prompts
}
```

**Fields:**
- `pageDraft`: New structured format (preferred)
- `blocks`, `markdown`, `citations`: Legacy formats (supported for backward compatibility)
- `sourceThreadIds`: Provenance tracking (which threads created this Page)
- `embedding`: Optional, for future search/reuse features

### Suggestion Model (Ephemeral)

```typescript
interface ThreadBundle {
  id: string;                    // Unique ID per bundle
  threads: Thread[];            // Threads in this bundle
  score: number;                // Similarity score (internal)
  label: string;                // Short title
  description: string;          // One sentence suggestion
  defaultPrompt: string;        // Pre-filled prompt
  preselectedThreadIds: string[]; // Thread IDs (from threads[])
  topicChip?: string;          // Optional visual tag
  sharedKeywords: string[];    // Internal: keywords used for matching
}
```

**Note:** Suggestions are ephemeral (not stored, recomputed on demand)

## Background Jobs

### Job System Architecture

**Implementation:**
- Lightweight, in-process job system (no external dependencies)
- Jobs run async (non-blocking)
- Fire-and-forget pattern (don't await job completion)
- Debouncing to avoid excessive LLM calls

**Job Execution:**
- Option 1: Fire-and-forget API calls (`fetch('/api/jobs/...')` without await)
- Option 2: `setTimeout`/`setImmediate` for async execution
- Option 3: Next.js API route with async handler (returns immediately)

**Recommendation:** Use Option 1 (fire-and-forget API calls) for observability and error handling.

### Job 1: Thread Summary Generation

**Trigger:**
- When thread reaches 3+ messages
- Debounced: Wait 5 seconds after last message before summarizing
- Only trigger on user messages (assistant responses don't trigger)

**Task:**
- Load thread and messages
- Call LLM with Thread Summary contract
- Store summary in `Thread.summary` field
- Update `Thread.updatedAt` timestamp

**Idempotency:**
- Overwrite existing summary if new one generated
- Safe to re-run (regenerates summary)

**Failure Handling:**
- Return `null` on failure
- Log error: `[JOB] Failed to summarize thread ${threadId}: ${error}`
- Thread continues without summary (graceful degradation)
- UI shows "No summary available yet"

**Implementation:**
- Function: `summarizeThread(threadId: string): Promise<string | null>`
- File: `lib/jobs/summarize-thread.ts` (must be created)
- Trigger: After `addMessage()` succeeds, check message count, debounce, enqueue job

### Job 2: Thread Embedding Calculation

**Trigger:**
- After thread summary is created or updated
- Only if `OPENAI_API_KEY` is available

**Task:**
- Take thread summary text
- Call OpenAI Embeddings API (`text-embedding-3-small`)
- Store embedding vector in `Thread.embedding` field
- Update `Thread.updatedAt` timestamp

**Idempotency:**
- Safe to re-run anytime (regenerates embedding)

**Failure Handling:**
- Return `null` on failure
- Log error but don't block thread operations
- Suggestions fall back to keyword-only heuristics

**Implementation:**
- Function: `embedThread(threadId: string): Promise<number[] | null>`
- File: `lib/jobs/embed-thread.ts` (must be created)
- Trigger: After `summarizeThread()` succeeds, call `embedThread()`

### Job 3: Suggestion Cache Refresh

**Trigger:**
- On dashboard load (recompute on-demand)
- After thread created/updated (invalidate cache, if caching implemented)
- Optional: Periodic refresh (not required for MVP)

**Task:**
- Generate 3-5 suggestions using current thread data
- Return suggestions to dashboard
- Optional: Cache in memory for 30 seconds (not required for MVP)

**Idempotency:**
- Entirely ephemeral — overwrite on each run

**Failure Handling:**
- Return empty array on failure
- Dashboard shows fallback UI ("Start a new Page")
- Log error but don't block dashboard load

**Implementation:**
- Function: `generateThreadBundles(maxBundles: number): Promise<ThreadBundle[]>`
- File: `lib/thread-bundles.ts` (exists, needs enhancement)
- Route: `GET /api/thread-bundles` (exists)

## API Surface

### Threads Endpoints

**POST /api/threads**
- Create new thread
- Request body: `{ title?: string, attachedPageIds?: string[] }`
- Response: `{ ok: true, thread: Thread }`
- Behavior: Creates Thread record, returns thread object

**GET /api/threads**
- List all threads
- Query params: `limit?: number` (optional pagination)
- Response: `{ ok: true, threads: Thread[] }`
- Behavior: Returns threads sorted by `lastActivityAt` desc, excludes archived unless `includeArchived: true`

**GET /api/threads/[threadId]**
- Get single thread
- Response: `{ ok: true, thread: Thread }`
- Behavior: Returns thread object (messages fetched separately)

**POST /api/threads/[threadId]/messages**
- Add message to thread
- Request body: `{ content: string, attachedPageIds?: string[] }`
- Response: `{ ok: true, message: Message }`
- Behavior: Adds message, triggers assistant reply (if user message), enqueues summary job (if 3+ messages)

**POST /api/threads/[threadId]/messages/stream**
- Stream assistant reply
- Request body: `{ content: string, attachedPageIds?: string[] }`
- Response: Server-Sent Events (SSE) stream
- Events: `token`, `done`, `error`, `user_message`, `thread_title`

**PATCH /api/threads/[threadId]**
- Update thread
- Request body: `{ title?: string, attachedPageIds?: string[], modelPreset?: string }`
- Response: `{ ok: true, thread: Thread }`
- Behavior: Updates thread fields, returns updated thread

### Pages (Artifacts) Endpoints

**GET /api/artifacts**
- List all Pages
- Query params: `limit?: number` (optional pagination)
- Response: `{ ok: true, artifacts: Artifact[] }`
- Behavior: Returns Pages sorted by `updatedAt` desc

**GET /api/artifacts/[artifactId]**
- Get single Page
- Response: `{ ok: true, artifact: Artifact, pageDraft?: PageDraft, blocks?: Block[], markdown?: string }`
- Behavior: Returns Page with content in appropriate format

**POST /api/artifacts/preview**
- Generate Page preview
- Request body: `{ threadIds: string[], intent?: string, format?: 'legacy' | 'doc' }`
- Response: `{ ok: true, draft: PageDraft }` (or legacy format)
- Behavior: Generates Page draft from threads + prompt, returns structured `PageDraft`

**POST /api/artifacts/[artifactId]/revise**
- Revise existing Page draft
- Request body: `{ revisionPrompt: string }`
- Response: `{ ok: true, draft: PageDraft }`
- Behavior: Revises existing `pageDraft` based on prompt, returns revised draft
- **Status:** Must be implemented

**POST /api/artifacts**
- Save Page
- Request body: `{ title: string, pageDraft: PageDraft, sourceThreadIds?: string[] }`
- Response: `{ ok: true, artifact: Artifact }`
- Behavior: Creates Artifact record, stores `pageDraft` and `sourceThreadIds`

### Suggestions Endpoint

**GET /api/thread-bundles**
- Get dashboard suggestions
- Response: `{ ok: true, bundles: ThreadBundle[] }`
- Behavior: Generates 3-5 suggestion bundles, returns array
- Caching: Optional (not required for MVP)

## Execution Layer

### Tech Stack

**Frontend:**
- Next.js 16+ (App Router)
- React Server Components + Client Components
- Tailwind CSS for styling
- TypeScript

**Backend:**
- Next.js API Routes (Route Handlers)
- File-based JSON storage (`lib/safe-fs.ts`)
- Zod for schema validation

**AI Integration:**
- OpenAI API (Chat Completions + Embeddings)
- Models: `gpt-4o-mini` (default), `text-embedding-3-small`
- Streaming supported (SSE)

**Job Processing:**
- In-process async jobs (fire-and-forget)
- No external queue system (acceptable for MVP)

### Development Approach

**Milestone 1: Threading Core** ✅ Complete
- Thread creation and storage
- Message handling
- Chat UI

**Milestone 2: Thread Summaries + Suggestions** ⚠️ Partially Complete
- Add `summary` field to Thread
- Implement summary generation job
- Implement embedding generation job
- Enhance suggestion algorithm (use summaries/embeddings)
- Add missing suggestion fields (`description`, `defaultPrompt`, `topicChip`)

**Milestone 3: Page Creation + Reuse** ✅ Complete
- Page creation UI
- Page preview generation
- Page saving
- Page attachment to threads
- **Missing:** Page revision endpoint

### Performance Considerations

**MVP Scale:**
- Single user, < 100 threads, < 1000 messages
- File-based storage sufficient
- No database needed

**LLM Calls:**
- Chat: Streaming (real-time)
- Summaries: Async background jobs
- Page preview: Synchronous (user waits)
- Embeddings: Async background jobs

**Token Limits:**
- Chat: Model default (no explicit limit)
- Page preview: 4000 completion tokens
- Summaries: Model default (short outputs)

### Error Handling

**Graceful Degradation:**
- If `OPENAI_API_KEY` missing:
  - Chat: Shows disabled state message
  - Summaries: Return null, UI shows "No summary available yet"
  - Embeddings: Skipped, suggestions use keyword-only
  - Page preview: Returns 503 error

**API Errors:**
- Return `{ ok: false, error: string }` format
- Display user-friendly error messages in UI
- Retry logic for transient errors (strip unsupported params)

**Storage Errors:**
- Zod validation catches malformed JSON
- Corrupted files moved to `.corrupt.<timestamp>`
- Safe fallback: Return empty data structure

## Explicit Defaults and Resolutions

### LLM Model Choice

**Default:**
- Chat: `gpt-4o-mini` (via `OPENAI_CHAT_MODEL` env or default)
- Page: `gpt-4o-mini` (via `OPENAI_PAGE_MODEL` env or default)
- Embeddings: `text-embedding-3-small`

**Rationale:** Cost-effective, good quality for MVP. Can upgrade to `gpt-4` if needed.

### Embedding Model and Similarity

**Default:**
- Model: `text-embedding-3-small`
- Dimension: Model-dependent (typically 1536)
- Similarity: Cosine distance (computed in-memory for MVP)
- Threshold: Top 5 similar threads per theme

**Rationale:** Newer model, simpler storage (no pgvector needed for MVP).

### When to Summarize Threads

**Default:**
- Trigger: When thread reaches 3+ messages
- Debounce: Wait 5 seconds after last message
- Only user messages trigger (assistant responses don't)

**Rationale:** Explicit threshold prevents unnecessary calls; debouncing reduces cost.

### Page Revision vs Manual Editing

**Default:**
- No manual text editing (revision only via prompts)
- Title is editable (text input)
- Content changes via regenerate or revise prompts

**Rationale:** Simplifies UI, keeps AI in the loop for content changes.

### PageRevision History

**Default:**
- No revision history stored (MVP)
- Only final saved Page kept
- Revision contract used transiently (during preview)

**Rationale:** Keeps data model simple, avoids clutter.

### Rate Limiting

**Default:**
- No rate limiting (single-user MVP)
- Can be added if needed

**Rationale:** Single-user scenario doesn't need rate limiting.

### Error Handling Defaults

**Default:**
- LLM failures: Return error, show in UI, allow retry
- Storage failures: Safe fallback (empty data structure)
- Network failures: One retry for transient errors

**Rationale:** MVP doesn't need sophisticated retry logic.

### Security and Auth

**Default:**
- No authentication (single-user mode)
- All data belongs to single user
- File-based storage (local or server)

**Rationale:** MVP scope excludes multi-user support.

### Provenance Linking UI

**Default:**
- Sources panel (collapsible, collapsed by default)
- Shows thread titles and message excerpts
- No inline footnotes or per-section links

**Rationale:** Simple UI keeps MVP focused; can enhance later.

### Suggestion Algorithm Tuning

**Default:**
- Keyword frequency + recency weighting
- Embedding similarity (when available)
- Simple clustering (no k-means needed for MVP)

**Rationale:** Heuristic approach works for MVP scale; can refine later.

### Attached Page Usage in Chat

**Default:**
- Full Page content included (no truncation)
- Rendered as markdown, prepended to conversation
- System message: "You have access to these Pages:"

**Rationale:** Pages are summaries (reasonably short); full context produces better responses.

### Testing vs Production Settings

**Default:**
- All features enabled if `OPENAI_API_KEY` provided
- Graceful degradation if key missing
- No feature flags needed for MVP

**Rationale:** Simple configuration; can add flags later if needed.

---

**End of Specification v2**

This specification resolves all ambiguities from the original MVP spec and provides executable defaults for building Threadline. All implementation details are explicit and buildable without assumptions.
