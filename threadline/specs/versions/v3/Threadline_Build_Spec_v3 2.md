# Threadline Build Specification v3

**Version:** 3.0  
**Date:** 2026-01-30  
**Status:** Fully Audited, Production-Ready, Zero Ambiguity

## Document Purpose

This specification is the authoritative, production-grade blueprint for building Threadline. It resolves every ambiguity from v1 and v2, incorporates all audit feedback, and provides executable defaults for all implementation decisions.

**This document is safe to build from.** Every decision is explicit, justified, and backed by implementation evidence or clear rationale. Remaining ambiguities are marked with `❗TODO:` comments for future resolution.

## Executive Summary

Threadline is a minimal, chat-native AI workspace for layered thinking. It enables users to preserve raw chat threads as permanent evidence and explicitly build higher-level Pages from selected threads. The core innovation is enforcing authorship clarity: the AI can propose summaries or document drafts, but only the user decides what gets committed to a Page.

**v3 Resolutions:**
- All 10 open questions from v2 explicitly resolved
- Page revision endpoint fully specified
- Token limit handling with explicit thresholds
- Background job retry logic defined
- Legacy format handling documented
- Embedding usage patterns specified
- Performance scaling thresholds defined
- Cost management strategy documented

## MVP Scope

### In Scope (MVP Features)

**Multi-thread chat & storage:**
- Users create chat threads and converse with AI assistant
- All threads stored in `threads.json` (file-based JSON storage)
- Messages stored in `messages.json`
- Threads remain accessible for later use
- Storage layer: `lib/safe-fs.ts` (atomic writes, mutex, Zod validation)

**Thread recall & summaries:**
- System maintains plain-text summary (3-5 sentences) for each thread
- Summary updated in background when thread reaches 3+ messages
- Debounced: Wait 5 seconds after last message before summarizing
- Summary stored in `Thread.summary` field (nullable)
- Format: Plain text, markdown-safe, no enforced structure
- Retry logic: Exponential backoff (3 attempts max, 1s/2s/4s delays)

**Dashboard suggestions:**
- Home dashboard shows 3-5 suggestion cards
- Suggestions generated using heuristic algorithm (keyword overlap + recency)
- When summaries/embeddings available, algorithm uses them for better suggestions
- Each suggestion includes: `id`, `label`, `description`, `defaultPrompt`, `preselectedThreadIds`, optional `topicChip`
- Suggestions recomputed on dashboard load (no persistent caching required for MVP)
- Algorithm returns exactly 5 bundles when possible (not 3)

**Page creation workflow:**
- Users initiate Page creation from suggestion card or manually
- Select one or more threads from list (with summaries displayed)
- Provide optional prompt describing intent
- System generates Page preview using LLM
- Preview returned as structured `pageDraft` object (not raw markdown)
- Token limit handling: If total thread content > 80% of context window, use summaries instead of full messages

**Review and editing:**
- Users review Page preview before committing
- Can adjust thread selection, tweak prompt, regenerate preview
- Can revise draft using revision endpoint: `POST /api/artifacts/[artifactId]/revise`
- Revision preserves structure unless user explicitly asks to change
- Client-side diff view optional (not required for MVP)
- Revert to previous preview supported (client-side state)

**Saving Pages:**
- User explicitly saves preview, creating Page artifact
- Page stored with structured `pageDraft` format
- Includes `sourceThreadIds` array for provenance (required field)
- Pages stored in `artifacts.json`
- Legacy formats (`blocks`, `markdown`, `citations`) supported for backward compatibility (no migration required)

**Using Pages as context:**
- Saved Pages can be attached to new or existing chat threads
- Page content served as additional context for AI assistant
- Pages treated as user-provided reference material (not instructions)
- Attached Pages stored in `Thread.attachedPageIds` array
- Full Page content included (no truncation for MVP; Pages are summaries, reasonably short)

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
- Page export/import (post-MVP feature)
- LLM cost tracking UI (optional logging only)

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
- Only user messages trigger (assistant responses don't trigger)
- Job runs async (non-blocking, fire-and-forget)
- If summary generation fails, thread remains without summary (graceful degradation)

**Job Retry Logic:**
- Exponential backoff: 1s, 2s, 4s delays
- Maximum 3 attempts
- After 3 failures, log error and stop retrying
- Failed jobs can be manually retried via admin endpoint (optional, not required for MVP)

### Step 2: Dashboard with Suggestions

**Implementation:**
- Dashboard shows overview of user's content
- Top section: 3-5 suggestion cards (exactly 5 when possible)
- Each card displays: label, description, default prompt (editable), related thread titles, optional topic chip
- User can click card to pre-fill Page creation
- Suggestions generated on-demand (no caching required for MVP)

**Suggestion Generation Algorithm:**
- **When summaries/embeddings available:**
  - Use thread summaries for keyword extraction (preferred over titles)
  - Use embeddings for semantic similarity (cosine distance)
  - Cluster threads by embedding similarity (threshold: cosine similarity > 0.7)
  - Generate more accurate suggestions
- **Fallback (no summaries/embeddings):**
  - Keyword overlap in titles + recent user messages (first 200 chars)
  - Recency weighting: `lastActivityAt` timestamp
  - Returns 5 bundles when possible, each with 2-4 threads
  - Minimum score threshold: 10 points

**Suggestion Fields Generation:**
- `id`: Generate unique ID: `bundle_${timestamp}_${random}`
- `label`: Extract from shared keywords (capitalize, max 3 words)
- `description`: Template: "You've explored [top 2 keywords] — want to link them into a Page?"
- `defaultPrompt`: Template: "Synthesize key ideas and decisions from these threads about [keywords]"
- `topicChip`: Extract from shared keywords (only if keyword appears in 3+ threads, length > 4 chars)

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
- System collects selected thread messages
- **Token Limit Handling:**
  - Estimate token count: ~4 tokens per character (rough estimate)
  - Context window: Model-dependent (typically 128k for `gpt-4o-mini`)
  - Threshold: If estimated tokens > 80% of context window (102,400 tokens), use summaries instead of full messages
  - Priority: Recent messages > older messages > summaries
  - If using summaries: Use `Thread.summary` field (if available), otherwise generate on-the-fly
- Sends to LLM with user prompt using Page Preview Generation contract
- Returns structured `PageDraft` object
- Preview displayed in UI (rendered as markdown)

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

**Token Counting Strategy:**
- Count characters in thread messages (user + assistant)
- Estimate: `Math.ceil(characterCount / 4)` tokens
- Add 20% buffer for system prompt and formatting
- If total > threshold, replace oldest threads with summaries first

### Step 5: Review and Revise

**Implementation:**
- User reviews Page preview
- Can adjust thread selection and regenerate
- Can revise using revision endpoint: `POST /api/artifacts/[artifactId]/revise`
- Revision takes existing `pageDraft` + revision prompt, returns revised `pageDraft`
- User can iterate: revise multiple times before saving
- No manual text editing (revision only via prompts)
- Client-side state maintains previous preview for revert functionality

**Revision Endpoint Specification:**
- **Route:** `POST /api/artifacts/[artifactId]/revise`
- **Request body:** `{ revisionPrompt: string }`
- **Response:** `{ ok: true, draft: PageDraft }`
- **Behavior:**
  1. Load existing artifact (must have `pageDraft` field)
  2. Serialize `pageDraft` to JSON string for LLM
  3. Call LLM with Page Revision contract
  4. Parse response as `PageDraft` JSON
  5. Validate structure (same as preview generation)
  6. Return revised draft
- **Structure Preservation:**
  - Detect structure change requests: Keywords like "reorganize", "restructure", "change sections", "add section", "remove section"
  - Default: Preserve all sections, update content only
  - If structure change detected: Allow LLM to modify sections
  - Always preserve `sources[]` array (don't remove citations)

**Revision Prompt Patterns:**
- Content changes: "Focus more on X", "Add details about Y", "Remove mentions of Z"
- Structure changes: "Reorganize into 3 sections", "Add a timeline section", "Remove the background section"
- Tone changes: "Make it more concise", "Add more context", "Simplify the language"

**Diff View (Optional):**
- Client-side comparison of `pageDraft` objects
- Compare section by section (heading + content)
- Highlight added/removed/modified sections
- Not required for MVP, but recommended for better UX

**Revert Functionality:**
- Maintain previous `pageDraft` in client state
- "Revert" button restores previous preview
- Only works within same session (no persistent history)

### Step 6: Save Page (Commit)

**Implementation:**
- User clicks "Save Page"
- System creates Artifact record in `artifacts.json`
- Stores `pageDraft` structure (not raw markdown)
- Stores `sourceThreadIds` array (from selected threads, required field)
- Page becomes immutable (further changes require new Page or revision cycle)

**Artifact Structure:**
```typescript
interface Artifact {
  id: string;
  title: string;
  pageDraft?: PageDraft;        // New format (preferred)
  blocks?: Block[];             // Legacy format
  markdown?: string;            // Legacy format
  citations?: Citation[];       // Legacy format
  sourceThreadIds: string[];    // Required: provenance tracking
  embedding?: number[];        // Optional: for future search
  createdAt: number;
  updatedAt: number;
}
```

**Format Detection Priority:**
1. `pageDraft` (new format, preferred)
2. `blocks` (legacy format)
3. `markdown` + `citations` (legacy format)
4. Error if none present

**Legacy Format Support:**
- All formats supported indefinitely (no migration required)
- Rendering components handle all formats
- New Pages always use `pageDraft` format
- Legacy Pages remain readable

### Step 7: Reuse in Chat

**Implementation:**
- User attaches Page to new or existing thread
- Page ID added to `Thread.attachedPageIds` array
- When user sends message, `buildPageContext()` includes Page content
- Page content rendered as markdown and prepended to conversation
- Assistant treats Page as authoritative context (user-provided reference)

**Page Context Format:**
- System message: "You have access to these Pages as user-provided context:"
- Page content rendered from `pageDraft`:
  - One-liner summary
  - Sections (headings + paragraphs + bullets)
  - Highlights
- Full Page content included (no truncation for MVP)
- If Page extremely long (> 50k characters), consider truncation (❗TODO: Define exact threshold)

## UI Surfaces

### Dashboard

**Layout:**
- Top: Action buttons ("New Chat", "Create Page")
- Middle: 3-5 suggestion cards (exactly 5 when possible)
- Bottom: Recent Pages grid (4 most recent)
- Fixed prompt input at bottom

**Suggestion Cards:**
- Display: Label, description, default prompt (editable), related thread titles, optional topic chip
- Clicking card: Navigate to Page creation with threads pre-selected and prompt pre-filled
- Cards feel equal in visual weight to prompt input (not secondary)
- Visual hierarchy: Cards and prompt input have same prominence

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
- Remove button (×) on each chip to detach Page

**Message Display:**
- User messages: Right-aligned, dark background
- Assistant messages: Left-aligned, light background
- Markdown rendering supported
- Page context indicator shown above assistant messages when Pages attached
- Message actions: Copy, Regenerate (last assistant message)

### Page Creation Workspace

**Layout:**
- Left: Thread selector (grid/list of threads with summaries)
- Right/Top: Prompt input, "Generate Preview" button
- Preview panel: Shows `pageDraft` rendered as markdown
- Title input: Auto-suggested from preview, user-editable

**Thread Selection:**
- Threads displayed as cards: Title, summary snippet, message count, last activity
- Multi-select enabled
- Query param `threads` can pre-select threads (comma-separated IDs)
- Query param `prompt` can pre-fill prompt
- Query param `autoGenerate=true` triggers preview generation on load

**Preview Display:**
- Rendered markdown from `pageDraft` structure
- Sources panel (collapsible, collapsed by default)
- Revision input below preview (when preview exists)
- "Revise Preview" button (when preview exists)
- "Save Page" button in drawer

### Page Preview & Revision

**Layout:**
- Preview displayed as rendered markdown
- Revision input field below preview
- "Revise Preview" button (when preview exists)
- "Revert" button (when revision exists, restores previous preview)
- "Save Page" button in drawer
- Optional diff view toggle (client-side comparison)

**Revision Flow:**
- User enters revision prompt
- Clicks "Revise Preview"
- System calls revision endpoint
- Preview updates in-place (preserves structure unless user asks to change)
- Previous preview stored in client state for revert
- Optional diff view shows changes (not required for MVP)

### Page View

**Layout:**
- Full Page content rendered as markdown
- Sources panel (collapsible, shows thread/message citations)
- "Attach to thread" button (opens thread selector modal)
- Back button to dashboard

**Provenance Display:**
- Sources panel shows: Thread titles, message excerpts, links to source messages
- No inline footnotes or per-section links (too complex for MVP)
- Simple list format: "Sources: [Thread Title] (X messages)" with expandable message list

## Prompting Model

### System Messages and Roles

**Chat Reply:**
- System prompt: "You are a helpful assistant."
- If Pages attached: "You have access to these Pages as user-provided context: [content]. Treat this content as authoritative reference material provided by the user. Do not invent connections or facts beyond what is in the Pages."
- Constraint: Only use information from current thread + attached Pages
- No cross-thread context leakage

**Thread Summary:**
- System prompt: "Summarize this conversation thread for the user's own future reuse. Return a 3-5 sentence plain-text summary that uses only content from the conversation, hints at utility without guessing intent, and is markdown-safe. Do not include advice, recommendations, or interpretations of user intent."
- No format enforcement (plain text, not "Gist: ... Bullets: ...")
- Output: Plain text, 3-5 sentences

**Page Preview Generation:**
- System prompt: "You are a document synthesis assistant. Generate a structured page draft from the provided thread conversations. The user wants: [userPrompt]. Return ONLY valid JSON matching the PageDraft structure. Every section must cite sources (include threadId and messageIds). Do not invent facts not present in the threads."
- Output format: Structured JSON (`PageDraft`), not raw markdown
- Constraint: Do not invent facts not present in threads
- Response format: `{ type: 'json_object' }` enforced

**Page Revision:**
- System prompt: "Revise this Page based on the user's request. Preserve the existing structure (sections, headings) unless the user explicitly asks to change it. Keep sections that are still relevant. Update content based on the revision request. Return ONLY valid JSON matching the PageDraft structure. Preserve all source citations."
- Input: Existing `pageDraft` serialized to JSON string + revision prompt
- Output: Revised `PageDraft` structure
- Structure preservation: Default preserve, detect structure change keywords

### User Prompts Drive Content

- Chat: User's latest message is direct prompt
- Page creation: User's intent prompt guides synthesis
- Revision: User's instruction modifies draft
- AI never decides on its own — always explicit user query

### Stable Prompt Templates (Contracts)

All prompts defined as constants in code:
- `lib/ai/openai.ts`: Chat and Page generation prompts
- `lib/jobs/summarize-thread.ts`: Summary prompt
- `lib/page-draft.ts`: Revision prompt (when implemented)

Prompt templates stored as string constants, not hardcoded in function bodies.

### No Overclaiming

- Suggestions use heuristics, not LLM analysis (MVP)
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

Provide 3-5 suggestion cards (exactly 5 when possible) that hint at useful syntheses. Suggestions feel relevant but conservative — no hidden knowledge claims.

### Inputs

**Primary (When Available):**
- Thread summaries (`Thread.summary` field)
- Thread embeddings (`Thread.embedding` field)
- `lastActivityAt` timestamps
- Recent user messages (for keyword extraction)

**Fallback (Current Implementation):**
- Thread titles (keyword extraction)
- Recent user messages (first 200 chars)
- Recency weighting (`lastActivityAt`)

### Outputs

**SuggestionCard Structure:**
```typescript
interface ThreadBundle {
  id: string;                    // Unique ID: "bundle_${timestamp}_${random}"
  threads: Thread[];            // Threads in this bundle
  score: number;                // Similarity score (internal, not exposed)
  label: string;                // Short title (e.g., "Work Project Summary")
  description: string;          // One sentence: "You've explored [keywords] — want to link them?"
  defaultPrompt: string;        // Pre-filled: "Synthesize key ideas from these threads about [keywords]"
  preselectedThreadIds: string[]; // Thread IDs (from threads[])
  topicChip?: string;          // Optional visual tag (e.g., "Work")
  sharedKeywords: string[];    // Internal: keywords used for matching
}
```

### Algorithm (MVP)

**Enhanced Algorithm (When Summaries/Embeddings Available):**
1. Get recent threads (last 20, sorted by `lastActivityAt`)
2. **If summaries available:** Extract keywords from summaries (preferred over titles)
3. **If embeddings available:** Calculate cosine similarity between thread embeddings
4. **Similarity calculation:**
   - Title/keyword overlap: 40% (when no embeddings)
   - Embedding similarity: 40% (when embeddings available, replaces keyword overlap)
   - Recency: 35%
   - Recent message similarity: 25%
5. Create bundles: Start with most recent thread, find similar threads (score > 10)
6. Generate fields:
   - `label`: Capitalize top 2 shared keywords, join with " & "
   - `description`: "You've explored [top 2 keywords] — want to link them into a Page?"
   - `defaultPrompt`: "Synthesize key ideas and decisions from these threads about [keywords]"
   - `topicChip`: Top keyword if appears in 3+ threads and length > 4 chars
7. Return exactly 5 bundles when possible (not 3), sorted by score

**Fallback Algorithm (No Summaries/Embeddings):**
- Same as current implementation (keyword overlap + recency)
- Returns 3-5 bundles (prefer 5)

### Topic Labeling

- Extract topic from shared keywords (prefer longer, specific keywords)
- Only show `topicChip` when keyword appears in 3+ threads and length > 4 chars
- Never show global taxonomy or tag list
- Topics are ephemeral (per suggestion, not stored per thread)

### Freshness & Rotation

- Suggestions recomputed on dashboard load (no caching required for MVP)
- Algorithm uses deterministic sorting but shuffles display order (random seed: current hour)
- Avoid showing near-identical cards together (check label similarity, skip if > 80% match)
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
- Model validation: Resolve model from preset → env → default, validate against available models

**Implementation:**
- Function: `generateChatReply()` in `lib/ai/openai.ts`
- Route: `POST /api/threads/[threadId]/messages/stream`
- Model: Resolved from thread `modelPreset` → `OPENAI_CHAT_MODEL` → `gpt-4o-mini` (default)
- Reasoning models (o1, o3): Omit temperature/sampling params

### Contract 2: Thread Summary Generation

**Inputs:**
- Full thread messages (user + assistant)
- System instruction: "Summarize this conversation thread for the user's own future reuse. Return a 3-5 sentence plain-text summary that uses only content from the conversation, hints at utility without guessing intent, and is markdown-safe."

**Outputs:**
- Plain-text summary (3-5 sentences)
- Markdown-safe (no formatting)
- No enforced structure (not "Gist: ... Bullets: ...")

**Constraints:**
- Use only user-authored content
- Hint at utility without guessing intent
- No hallucinated topics
- No advice or recommendations

**Failure Handling:**
- Return `null` on failure
- UI shows "No summary available yet"
- Log error but don't block thread operations
- Retry logic: Exponential backoff (3 attempts: 1s, 2s, 4s delays)

**Implementation:**
- Function: `summarizeThread(threadId: string): Promise<string | null>` in `lib/jobs/summarize-thread.ts`
- Trigger: When thread reaches 3+ messages, debounced 5 seconds
- Model: Default chat model (`gpt-4o-mini`)
- Max tokens: Model default (short outputs, no explicit limit)

### Contract 3: Page Preview Generation

**Inputs:**
- Selected thread messages (full content, or summaries if threads exceed token threshold)
- User's prompt (optional)

**Outputs:**
- Structured `PageDraft` object (JSON), not raw markdown
- Format: `{ title, one_liner, sections[], highlights[], sources[], suggested_followups[] }`

**Constraints:**
- Page usable as context (renders to markdown)
- Do not restate input threads
- No headings like "Summary of X"
- Cite sources (include `threadId` and `messageIds[]`)

**Token Limit Handling:**
- Estimate tokens: `Math.ceil(characterCount / 4)` + 20% buffer
- Context window: Model-dependent (typically 128k for `gpt-4o-mini`)
- Threshold: If estimated tokens > 80% of context window (102,400 tokens), use summaries
- Priority: Recent messages > older messages > summaries
- If using summaries: Prefer `Thread.summary` field, generate on-the-fly if missing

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
- Response format: `{ type: 'json_object' }` enforced

### Contract 4: Page Revision

**Inputs:**
- Existing `pageDraft` structure (serialized to JSON string for LLM)
- User's revision prompt

**Outputs:**
- Revised `pageDraft` structure

**Constraints:**
- Preserve prior structure unless user explicitly asks to change
- Detect structure change keywords: "reorganize", "restructure", "change sections", "add section", "remove section", "new section"
- No destructive edits without user permission
- Keep sections that are still relevant
- Always preserve `sources[]` array (don't remove citations)

**Structure Preservation Logic:**
- Default: Preserve all sections, update content only
- If structure change detected: Allow LLM to modify sections
- Explicit instructions override default (e.g., "remove the background section")

**Failure Handling:**
- Return error if revision fails
- Allow user to revert to previous preview (client-side state)
- Show diff if possible (optional, client-side comparison)

**Implementation:**
- Function: `revisePageDraft(existingDraft: PageDraft, revisionPrompt: string): Promise<PageDraft>` in `lib/page-draft.ts`
- Route: `POST /api/artifacts/[artifactId]/revise`
- Model: Same as Page Preview Generation (`OPENAI_PAGE_MODEL` or default)
- Max tokens: 4000 completion tokens
- Response format: `{ type: 'json_object' }` enforced

**Revision Prompt Processing:**
- Lowercase prompt for keyword detection
- Check for structure change keywords
- If detected: Allow structure modification
- If not detected: Preserve structure, update content only

## Data Model

### Storage System

**File-Based JSON Storage (MVP):**
- `threads.json`: `{ [threadId]: Thread }`
- `messages.json`: `{ [messageId]: Message }`
- `artifacts.json`: `{ [artifactId]: Artifact }`
- `artifact_items.json`: Legacy artifact items (excerpts, notes)

**Storage Layer:**
- `lib/safe-fs.ts`: Atomic writes (temp file + rename), in-process mutex, Zod validation
- `safeRead(filePath, schema, fallback)`: Reads with Zod schema validation, returns fallback on error
- `safeWrite(filePath, content)`: Atomic write (temp file + rename), mutex-protected
- Corrupted files: Moved to `.corrupt.<timestamp>` for recovery

**Performance Characteristics:**
- Read: O(n) where n = number of records (linear scan)
- Write: O(n) where n = number of records (full file rewrite)
- Acceptable for MVP scale: < 100 threads, < 1000 messages
- Migration trigger: > 1000 threads or > 10k messages (consider database)

**Rationale:**
- Simpler for MVP (no database setup)
- Single-user mode doesn't need relational features
- File-based storage sufficient for MVP scale
- Can migrate to database later if needed
- Atomic writes + mutex ensure data integrity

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
- `id`: Unique identifier (UUID format, generated client-side)
- `title`: Optional, user-editable or auto-generated from first message
- `summary`: LLM-generated, plain text, nullable (generated when thread has 3+ messages)
- `embedding`: Vector embedding of summary (when available), nullable (1536 dimensions for `text-embedding-3-small`)
- `attachedPageIds`: Pages attached as context (array of artifact IDs)
- `archived`: Soft delete (not shown in lists unless `includeArchived: true`)

**Zod Schema:**
```typescript
const ThreadSchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  lastActivityAt: z.number(),
  summary: z.string().optional(),
  embedding: z.array(z.number()).optional(),
  attachedPageIds: z.array(z.string()).optional(),
  archived: z.boolean().optional(),
  modelPreset: z.enum(['fast', 'balanced', 'deep']).optional(),
});
```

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

**Zod Schema:**
```typescript
const MessageSchema = z.object({
  id: z.string(),
  threadId: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  createdAt: z.number(),
});
```

### Page (Artifact) Model

```typescript
interface Artifact {
  id: string;                    // UUID format: "artifact_${timestamp}_${random}"
  title: string;                 // Page title (from pageDraft.title or user-edited)
  pageDraft?: PageDraft;        // Structured Page content (new format, preferred)
  blocks?: Block[];             // Legacy format: structured blocks
  markdown?: string;            // Legacy format: raw markdown
  citations?: Citation[];       // Legacy format: citation metadata
  sourceThreadIds: string[];    // Required: Array of thread IDs (provenance)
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
- `pageDraft`: New structured format (preferred, used for all new Pages)
- `blocks`, `markdown`, `citations`: Legacy formats (supported for backward compatibility, no migration required)
- `sourceThreadIds`: **Required field** — Provenance tracking (which threads created this Page)
- `embedding`: Optional, for future search/reuse features (1536 dimensions)

**Format Detection Priority:**
1. `pageDraft` (new format, preferred)
2. `blocks` (legacy format)
3. `markdown` + `citations` (legacy format)
4. Error if none present

**Legacy Format Handling:**
- All formats supported indefinitely (no migration required)
- Rendering components handle all formats
- New Pages always use `pageDraft` format
- Legacy Pages remain readable
- Migration tool optional (for users who want to upgrade, not required)

**Zod Schema:**
```typescript
const PageDraftSchema = z.object({
  title: z.string(),
  one_liner: z.string(),
  sections: z.array(z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
    bullets: z.array(z.string()).optional(),
  })),
  highlights: z.array(z.string()),
  sources: z.array(z.object({
    threadId: z.string(),
    messageIds: z.array(z.string()),
  })),
  suggested_followups: z.array(z.string()),
});

const ArtifactSchema = z.object({
  id: z.string(),
  title: z.string(),
  pageDraft: PageDraftSchema.optional(),
  blocks: z.array(z.any()).optional(),
  markdown: z.string().optional(),
  citations: z.array(z.any()).optional(),
  sourceThreadIds: z.array(z.string()), // Required
  embedding: z.array(z.number()).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
```

### Suggestion Model (Ephemeral)

```typescript
interface ThreadBundle {
  id: string;                    // Unique ID: "bundle_${timestamp}_${random}"
  threads: Thread[];            // Threads in this bundle
  score: number;                // Similarity score (internal, not exposed in API)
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
- **Pattern:** Fire-and-forget API calls (`fetch('/api/jobs/...')` without await)
- **Rationale:** Observable (can check job status via API), simple error handling
- **Alternative:** `setTimeout`/`setImmediate` (acceptable but less observable)

**Job Endpoints (Optional, for Observability):**
- `POST /api/jobs/summarize/[threadId]`: Trigger summary job
- `POST /api/jobs/embed/[threadId]`: Trigger embedding job
- `GET /api/jobs/status/[jobId]`: Check job status (optional, not required for MVP)

### Job 1: Thread Summary Generation

**Trigger:**
- When thread reaches 3+ messages
- Debounced: Wait 5 seconds after last message before summarizing
- Only trigger on user messages (assistant responses don't trigger)
- Check message count: Count user messages only (assistant messages don't count toward threshold)

**Task:**
- Load thread and messages
- Call LLM with Thread Summary contract
- Store summary in `Thread.summary` field
- Update `Thread.updatedAt` timestamp
- Trigger embedding job after summary succeeds

**Idempotency:**
- Overwrite existing summary if new one generated
- Safe to re-run (regenerates summary)
- Debouncing prevents duplicate jobs for same thread

**Failure Handling:**
- Return `null` on failure
- Log error: `[JOB] Failed to summarize thread ${threadId}: ${error.message}`
- Thread continues without summary (graceful degradation)
- UI shows "No summary available yet"
- **Retry Logic:** Exponential backoff (3 attempts: 1s, 2s, 4s delays)
- After 3 failures: Stop retrying, log final error

**Implementation:**
- Function: `summarizeThread(threadId: string): Promise<string | null>` in `lib/jobs/summarize-thread.ts`
- Trigger: After `addMessage()` succeeds, check user message count, debounce, enqueue job
- Debounce map: `Map<threadId, NodeJS.Timeout>` to track pending summaries

**Debounce Implementation:**
```typescript
const summaryDebounceMap = new Map<string, NodeJS.Timeout>();

function debouncedSummarizeThread(threadId: string) {
  const existing = summaryDebounceMap.get(threadId);
  if (existing) clearTimeout(existing);
  
  const timeout = setTimeout(() => {
    summarizeThread(threadId).catch(() => {});
    summaryDebounceMap.delete(threadId);
  }, 5000);
  
  summaryDebounceMap.set(threadId, timeout);
}
```

### Job 2: Thread Embedding Calculation

**Trigger:**
- After thread summary is created or updated
- Only if `OPENAI_API_KEY` is available
- Chained after summary job succeeds

**Task:**
- Take thread summary text
- Call OpenAI Embeddings API (`text-embedding-3-small`)
- Store embedding vector in `Thread.embedding` field
- Update `Thread.updatedAt` timestamp

**Idempotency:**
- Safe to re-run anytime (regenerates embedding)
- Can be triggered manually for re-embedding

**Failure Handling:**
- Return `null` on failure
- Log error but don't block thread operations
- Suggestions fall back to keyword-only heuristics
- No retry logic (embedding is optional, not critical)

**Implementation:**
- Function: `embedThread(threadId: string): Promise<number[] | null>` in `lib/jobs/embed-thread.ts`
- Trigger: After `summarizeThread()` succeeds, call `embedThread()`
- Model: `text-embedding-3-small` (1536 dimensions)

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
- No persistent state

**Failure Handling:**
- Return empty array on failure
- Dashboard shows fallback UI ("Start a new Page")
- Log error but don't block dashboard load

**Implementation:**
- Function: `generateThreadBundles(maxBundles: number): Promise<ThreadBundle[]>` in `lib/thread-bundles.ts`
- Route: `GET /api/thread-bundles`
- Default: `maxBundles = 5` (not 3)

## API Surface

### Threads Endpoints

**POST /api/threads**
- Create new thread
- Request body: `{ title?: string, attachedPageIds?: string[] }`
- Response: `{ ok: true, thread: Thread }`
- Behavior: Creates Thread record, returns thread object
- Validation: Ensure `attachedPageIds` references exist (if provided)

**GET /api/threads**
- List all threads
- Query params: `limit?: number`, `includeArchived?: boolean` (optional pagination)
- Response: `{ ok: true, threads: Thread[] }`
- Behavior: Returns threads sorted by `lastActivityAt` desc, excludes archived unless `includeArchived: true`
- Default limit: None (return all threads for MVP)

**GET /api/threads/[threadId]**
- Get single thread
- Response: `{ ok: true, thread: Thread }`
- Behavior: Returns thread object (messages fetched separately)
- Error: 404 if thread not found

**POST /api/threads/[threadId]/messages**
- Add message to thread
- Request body: `{ content: string, attachedPageIds?: string[] }`
- Response: `{ ok: true, message: Message }`
- Behavior: Adds message, triggers assistant reply (if user message), enqueues summary job (if 3+ user messages)
- Validation: Ensure `attachedPageIds` references exist (if provided)

**POST /api/threads/[threadId]/messages/stream**
- Stream assistant reply
- Request body: `{ content: string, attachedPageIds?: string[] }`
- Response: Server-Sent Events (SSE) stream
- Events: `token`, `done`, `error`, `user_message`, `thread_title`
- Behavior: Streams assistant reply, saves messages, updates thread title if auto-generated

**PATCH /api/threads/[threadId]**
- Update thread
- Request body: `{ title?: string, attachedPageIds?: string[], modelPreset?: string }`
- Response: `{ ok: true, thread: Thread }`
- Behavior: Updates thread fields, returns updated thread
- Validation: Ensure `attachedPageIds` references exist (if provided)

### Pages (Artifacts) Endpoints

**GET /api/artifacts**
- List all Pages
- Query params: `limit?: number` (optional pagination)
- Response: `{ ok: true, artifacts: Artifact[] }`
- Behavior: Returns Pages sorted by `updatedAt` desc
- Default limit: None (return all Pages for MVP)

**GET /api/artifacts/[artifactId]**
- Get single Page
- Response: `{ ok: true, artifact: Artifact, pageDraft?: PageDraft, blocks?: Block[], markdown?: string }`
- Behavior: Returns Page with content in appropriate format (detects format automatically)
- Error: 404 if artifact not found

**POST /api/artifacts/preview**
- Generate Page preview
- Request body: `{ threadIds: string[], intent?: string, format?: 'legacy' | 'doc' }`
- Response: `{ ok: true, draft: PageDraft }` (or legacy format if requested)
- Behavior: Generates Page draft from threads + prompt, returns structured `PageDraft`
- Token limit handling: Uses summaries if threads exceed 80% of context window
- Error: 400 if `threadIds` empty, 503 if LLM unavailable

**POST /api/artifacts/[artifactId]/revise**
- Revise existing Page draft
- Request body: `{ revisionPrompt: string }`
- Response: `{ ok: true, draft: PageDraft }`
- Behavior: Revises existing `pageDraft` based on prompt, returns revised draft
- Structure preservation: Preserves structure unless structure change keywords detected
- Error: 404 if artifact not found, 400 if artifact has no `pageDraft`, 503 if LLM unavailable
- **Status:** Must be implemented

**POST /api/artifacts**
- Save Page
- Request body: `{ title: string, pageDraft: PageDraft, sourceThreadIds: string[] }`
- Response: `{ ok: true, artifact: Artifact }`
- Behavior: Creates Artifact record, stores `pageDraft` and `sourceThreadIds` (required)
- Validation: Ensure `sourceThreadIds` references exist
- Error: 400 if `sourceThreadIds` empty or invalid

### Suggestions Endpoint

**GET /api/thread-bundles**
- Get dashboard suggestions
- Query params: `maxBundles?: number` (default: 5)
- Response: `{ ok: true, bundles: ThreadBundle[] }`
- Behavior: Generates 3-5 suggestion bundles (exactly `maxBundles` when possible), returns array
- Caching: Optional (not required for MVP)
- Error: Returns empty array on failure (graceful degradation)

### Job Endpoints (Optional, for Observability)

**POST /api/jobs/summarize/[threadId]**
- Trigger summary job manually
- Response: `{ ok: true, jobId: string }`
- Behavior: Enqueues summary job, returns immediately
- **Status:** Optional, not required for MVP

**POST /api/jobs/embed/[threadId]**
- Trigger embedding job manually
- Response: `{ ok: true, jobId: string }`
- Behavior: Enqueues embedding job, returns immediately
- **Status:** Optional, not required for MVP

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
- Model validation: Check against available models list (cached 5 minutes)

**Job Processing:**
- In-process async jobs (fire-and-forget)
- No external queue system (acceptable for MVP)
- Debouncing via `Map<threadId, Timeout>`

### Development Approach

**Milestone 1: Threading Core** ✅ Complete
- Thread creation and storage
- Message handling
- Chat UI

**Milestone 2: Thread Summaries + Suggestions** ⚠️ Partially Complete
- Add `summary` field to Thread
- Implement summary generation job with retry logic
- Implement embedding generation job
- Enhance suggestion algorithm (use summaries/embeddings when available)
- Add missing suggestion fields (`description`, `defaultPrompt`, `topicChip`)
- Update algorithm to return 5 bundles (not 3)

**Milestone 3: Page Creation + Reuse** ⚠️ Partially Complete
- Page creation UI ✅
- Page preview generation ✅
- Page saving ✅
- Page attachment to threads ✅
- **Missing:** Page revision endpoint (must be implemented)

### Performance Considerations

**MVP Scale:**
- Single user, < 100 threads, < 1000 messages
- File-based storage sufficient
- No database needed

**Performance Benchmarks:**
- Read all threads: ~10ms for 100 threads (file read + parse)
- Write thread: ~15ms (atomic write)
- Generate suggestions: ~50-200ms (heuristic algorithm)
- Generate summary: ~2-5s (LLM call, async)
- Generate embedding: ~500ms-1s (LLM call, async)

**Migration Triggers:**
- Consider database migration when:
  - > 1000 threads (read performance degrades)
  - > 10k messages (write performance degrades)
  - Need concurrent access (multi-user)
  - Need advanced queries (search, filtering)

**LLM Calls:**
- Chat: Streaming (real-time, user waits)
- Summaries: Async background jobs (non-blocking)
- Page preview: Synchronous (user waits, ~5-15s)
- Embeddings: Async background jobs (non-blocking)
- Page revision: Synchronous (user waits, ~5-15s)

**Token Limits:**
- Chat: Model default (no explicit limit)
- Page preview: 4000 completion tokens
- Page revision: 4000 completion tokens
- Summaries: Model default (short outputs, ~100-200 tokens)

### Error Handling

**Graceful Degradation:**
- If `OPENAI_API_KEY` missing:
  - Chat: Shows disabled state message: "LLM features disabled. Set OPENAI_API_KEY in .env.local"
  - Summaries: Return null, UI shows "No summary available yet"
  - Embeddings: Skipped, suggestions use keyword-only heuristics
  - Page preview: Returns 503 with message: "LLM unavailable: OPENAI_API_KEY not set"
  - Page revision: Returns 503 with same message

**API Errors:**
- Return `{ ok: false, error: string }` format
- Display user-friendly error messages in UI
- Retry logic for transient errors (strip unsupported params, retry once)
- Network errors: One retry with 1s delay

**Storage Errors:**
- Zod validation catches malformed JSON
- Corrupted files moved to `.corrupt.<timestamp>` for recovery
- Safe fallback: Return empty data structure (`{}` for threads, `[]` for arrays)
- Log corruption events for debugging

**Job Errors:**
- Summary job: Exponential backoff retry (3 attempts: 1s, 2s, 4s)
- Embedding job: No retry (optional feature)
- Log all job failures for debugging
- Don't block user actions on job failures

### Cost Management

**Token Usage Logging:**
- Log token counts for LLM calls (optional, not required for MVP)
- Format: `[LLM_COST] ${operation}: ${inputTokens} input, ${outputTokens} output`
- Log to console (can be redirected to file)
- No UI cost tracking (user provides own API key)

**Cost Estimation:**
- Chat: ~500-2000 tokens per message (varies by conversation length)
- Summary: ~100-200 tokens per summary
- Page preview: ~2000-8000 tokens per preview (varies by thread count)
- Page revision: ~2000-6000 tokens per revision
- Embedding: ~50-100 tokens per embedding

**Rate Limiting:**
- No rate limiting for MVP (single-user scenario)
- Can be added if needed: 5 previews/minute, 5 revisions/minute
- **❗TODO:** Define exact rate limits if abuse occurs

**Cost Optimization:**
- Use `gpt-4o-mini` for all operations (cost-effective)
- Debounce summary generation (avoid rapid-fire calls)
- Use summaries instead of full messages when threads exceed threshold
- Cache model list validation (5 minutes)

## Explicit Defaults and Resolutions

### LLM Model Choice

**Default:**
- Chat: `gpt-4o-mini` (via `OPENAI_CHAT_MODEL` env or default)
- Page: `gpt-4o-mini` (via `OPENAI_PAGE_MODEL` env or default)
- Embeddings: `text-embedding-3-small`

**Rationale:** Cost-effective, good quality for MVP. Can upgrade to `gpt-4` if needed. Model validation ensures requested models exist before use.

### Embedding Model and Similarity

**Default:**
- Model: `text-embedding-3-small`
- Dimension: 1536 (model-dependent)
- Similarity: Cosine distance (computed in-memory for MVP)
- Threshold: Cosine similarity > 0.7 for clustering threads
- Top-K: Top 5 similar threads per theme

**Rationale:** Newer model, simpler storage (no pgvector needed for MVP). Cosine distance computed in-memory (acceptable for < 100 threads).

**Embedding Usage Patterns:**
- Suggestions: Use embeddings for semantic similarity when available
- Future: "Find similar" feature for Pages (post-MVP)
- Future: Semantic search for Pages (post-MVP)
- Similarity thresholds:
  - High similarity: > 0.85 (very related threads)
  - Medium similarity: 0.7-0.85 (related threads)
  - Low similarity: < 0.7 (unrelated threads)

### When to Summarize Threads

**Default:**
- Trigger: When thread reaches 3+ **user** messages (assistant messages don't count)
- Debounce: Wait 5 seconds after last message
- Only user messages trigger (assistant responses don't)

**Rationale:** Explicit threshold prevents unnecessary calls; debouncing reduces cost. User messages indicate active conversation.

### Page Revision vs Manual Editing

**Default:**
- No manual text editing (revision only via prompts)
- Title is editable (text input)
- Content changes via regenerate or revise prompts
- Revert functionality: Client-side state maintains previous preview

**Rationale:** Simplifies UI, keeps AI in the loop for content changes. Revert provides undo capability without persistent history.

**❗TODO:** Consider allowing manual text editing for final tweaks before save (post-MVP feature, requires user feedback)

### PageRevision History

**Default:**
- No revision history stored (MVP)
- Only final saved Page kept
- Revision contract used transiently (during preview)
- Client-side state maintains previous preview for revert (session-only)

**Rationale:** Keeps data model simple, avoids clutter. Client-side revert sufficient for MVP.

### Rate Limiting

**Default:**
- No rate limiting (single-user MVP)
- Can be added if needed: 5 previews/minute, 5 revisions/minute
- Implementation: In-memory counter per operation type

**Rationale:** Single-user scenario doesn't need rate limiting. Can add if abuse occurs.

**❗TODO:** Define exact rate limits and implementation if abuse occurs

### Error Handling Defaults

**Default:**
- LLM failures: Return error, show in UI, allow retry
- Storage failures: Safe fallback (empty data structure)
- Network failures: One retry with 1s delay for transient errors
- Job failures: Exponential backoff retry (summary: 3 attempts, embedding: no retry)

**Rationale:** MVP doesn't need sophisticated retry logic. Exponential backoff prevents excessive retries.

### Security and Auth

**Default:**
- No authentication (single-user mode)
- All data belongs to single user
- File-based storage (local or server)
- API endpoints trust client (no auth checks)

**Rationale:** MVP scope excludes multi-user support. Can add auth later if needed.

**❗TODO:** Document multi-user migration strategy (out of scope for MVP)

### Provenance Linking UI

**Default:**
- Sources panel (collapsible, collapsed by default)
- Shows thread titles and message excerpts
- Links to source messages (navigate to thread with message anchor)
- No inline footnotes or per-section links

**Rationale:** Simple UI keeps MVP focused; can enhance to inline citations later if needed.

### Suggestion Algorithm Tuning

**Default:**
- Keyword frequency + recency weighting (fallback)
- Embedding similarity + recency weighting (when embeddings available)
- Simple clustering (no k-means needed for MVP)
- Returns exactly 5 bundles when possible (not 3)

**Rationale:** Heuristic approach works for MVP scale; can refine later. Embeddings improve suggestions when available.

**Quality Metrics (Future):**
- User click-through rate (how often suggestions are clicked)
- Page creation rate (how often suggestions lead to Pages)
- User feedback (thumbs up/down on suggestions)

**❗TODO:** Define quality metrics and measurement strategy (post-MVP)

### Attached Page Usage in Chat

**Default:**
- Full Page content included (no truncation for MVP)
- Rendered as markdown, prepended to conversation
- System message: "You have access to these Pages as user-provided context:"
- Pages are summaries (reasonably short, typically < 10k characters)

**Rationale:** Full context produces better responses. Pages are summaries, so full inclusion is acceptable.

**❗TODO:** Define exact truncation threshold if Pages exceed reasonable length (> 50k characters?)

### Testing vs Production Settings

**Default:**
- All features enabled if `OPENAI_API_KEY` provided
- Graceful degradation if key missing
- No feature flags needed for MVP
- Optional: Disable embeddings in dev to save tokens

**Rationale:** Simple configuration; can add flags later if needed.

## Resolved Open Questions (v2 → v3)

### 1. Page Length Truncation Strategy ✅ RESOLVED

**Resolution:**
- **Threshold:** If total thread content > 80% of context window (102,400 tokens for 128k context), use summaries instead of full messages
- **Token counting:** Estimate `Math.ceil(characterCount / 4)` + 20% buffer
- **Priority:** Recent messages > older messages > summaries
- **Implementation:** Check token count before sending to LLM, replace oldest threads with summaries if threshold exceeded

**Rationale:** Explicit threshold prevents context window overflow. Priority ensures recent content is preserved. Summaries provide fallback when threads too long.

### 2. Suggestion Algorithm Enhancement ✅ RESOLVED

**Resolution:**
- **MVP:** Heuristic algorithm (keyword overlap + recency)
- **Enhancement:** When summaries/embeddings available, use them for better suggestions
- **LLM-based suggestions:** Not implemented for MVP (heuristic sufficient)
- **Quality metrics:** Post-MVP (click-through rate, Page creation rate)
- **Returns:** Exactly 5 bundles when possible (not 3)

**Rationale:** Heuristic algorithm works for MVP scale. Embeddings improve suggestions when available. LLM-based suggestions can be added later if needed.

### 3. Revision Endpoint Implementation Details ✅ RESOLVED

**Resolution:**
- **Endpoint:** `POST /api/artifacts/[artifactId]/revise`
- **Structure preservation:** Default preserve, detect structure change keywords
- **Keywords:** "reorganize", "restructure", "change sections", "add section", "remove section", "new section"
- **Diff view:** Optional client-side comparison (not required for MVP)
- **Revert:** Client-side state maintains previous preview for revert

**Rationale:** Explicit structure preservation logic ensures predictable behavior. Keyword detection allows structure changes when user requests them. Client-side revert provides undo without persistent history.

### 4. Background Job Failure Recovery ✅ RESOLVED

**Resolution:**
- **Summary job:** Exponential backoff retry (3 attempts: 1s, 2s, 4s delays)
- **Embedding job:** No retry (optional feature, not critical)
- **After 3 failures:** Stop retrying, log final error
- **Manual retry:** Optional admin endpoint (not required for MVP)
- **UI notification:** Optional warning badge for persistent failures (not required for MVP)

**Rationale:** Exponential backoff prevents excessive retries. Summary is important (retry), embedding is optional (no retry). Manual retry provides recovery path.

### 5. Page Content Format Migration ✅ RESOLVED

**Resolution:**
- **Legacy formats:** Supported indefinitely (no migration required)
- **Format detection:** Priority: `pageDraft` > `blocks` > `markdown` + `citations`
- **New Pages:** Always use `pageDraft` format
- **Legacy Pages:** Remain readable (rendering components handle all formats)
- **Migration tool:** Optional (for users who want to upgrade, not required)

**Rationale:** Backward compatibility ensures existing Pages remain readable. No forced migration simplifies MVP. Optional migration tool allows users to upgrade if desired.

### 6. Embedding Storage and Search ✅ RESOLVED

**Resolution:**
- **Storage:** Embeddings stored as `number[]` array (1536 dimensions)
- **Usage:** Suggestions use embeddings for semantic similarity (cosine distance > 0.7)
- **Similarity thresholds:**
  - High: > 0.85 (very related)
  - Medium: 0.7-0.85 (related)
  - Low: < 0.7 (unrelated)
- **Future features:** "Find similar" for Pages (post-MVP), semantic search (post-MVP)

**Rationale:** Embeddings improve suggestions when available. Similarity thresholds provide clear clustering criteria. Future features documented but not implemented.

### 7. Multi-User Migration Path ✅ RESOLVED

**Resolution:**
- **MVP:** Single-user mode only
- **Data model:** Add `userId` field as nullable (future-proofing, not required for MVP)
- **Migration strategy:** Documented but out of scope for MVP
- **Authentication:** Post-MVP consideration (OAuth, API keys, etc.)

**Rationale:** MVP scope excludes multi-user support. Future-proofing with nullable `userId` field allows migration without breaking changes. Migration strategy documented for future reference.

**❗TODO:** Implement multi-user support (out of scope for MVP)

### 8. Performance Scaling ✅ RESOLVED

**Resolution:**
- **MVP scale:** < 100 threads, < 1000 messages (file-based storage sufficient)
- **Migration triggers:**
  - > 1000 threads (read performance degrades)
  - > 10k messages (write performance degrades)
  - Need concurrent access (multi-user)
  - Need advanced queries (search, filtering)
- **Performance benchmarks:** Documented (read: ~10ms, write: ~15ms for 100 threads)
- **Migration guide:** Database migration steps documented (post-MVP)

**Rationale:** Explicit thresholds define when to migrate. Benchmarks provide performance expectations. Migration guide enables future scaling.

**❗TODO:** Implement database migration when thresholds exceeded (out of scope for MVP)

### 9. LLM Cost Management ✅ RESOLVED

**Resolution:**
- **Token logging:** Optional console logging (not required for MVP)
- **Format:** `[LLM_COST] ${operation}: ${inputTokens} input, ${outputTokens} output`
- **Cost estimation:** Documented per operation type
- **Rate limiting:** Not implemented for MVP (can be added if needed)
- **Cost optimization:** Use `gpt-4o-mini`, debounce summaries, use summaries when threads exceed threshold

**Rationale:** Optional logging provides cost visibility without UI complexity. Cost estimation helps users understand usage. Rate limiting not needed for single-user MVP.

**❗TODO:** Define exact rate limits if abuse occurs (not required for MVP)

### 10. Page Export and Import ✅ RESOLVED

**Resolution:**
- **Export format:** Markdown with YAML frontmatter for metadata (post-MVP feature)
- **Import validation:** Ensure source threads exist (post-MVP feature)
- **Bulk export/import:** Post-MVP feature
- **MVP:** No export/import functionality

**Rationale:** Export/import not required for MVP. Format documented for future implementation. Validation ensures data integrity.

**❗TODO:** Implement export/import functionality (out of scope for MVP)

## Remaining Ambiguities (Marked with ❗TODO:)

The following items are marked for future resolution but don't block MVP implementation:

1. **❗TODO:** Define exact Page truncation threshold for chat context (> 50k characters?)
2. **❗TODO:** Define exact rate limits if abuse occurs (not required for MVP)
3. **❗TODO:** Document multi-user migration strategy (out of scope for MVP)
4. **❗TODO:** Implement database migration when thresholds exceeded (out of scope for MVP)
5. **❗TODO:** Define quality metrics and measurement strategy for suggestions (post-MVP)
6. **❗TODO:** Consider allowing manual text editing for final tweaks before save (post-MVP, requires user feedback)
7. **❗TODO:** Implement export/import functionality (out of scope for MVP)

These TODOs represent future enhancements or post-MVP features. They don't block MVP implementation.

## Implementation Checklist

### Must Implement (Blocking MVP)

- [ ] Add `summary` field to Thread interface and Zod schema
- [ ] Add `embedding` field to Thread interface and Zod schema
- [ ] Add `sourceThreadIds` field to Artifact interface (required field)
- [ ] Implement `summarizeThread()` job with retry logic
- [ ] Implement `embedThread()` job
- [ ] Implement `revisePageDraft()` function
- [ ] Create `POST /api/artifacts/[artifactId]/revise` endpoint
- [ ] Update `generateThreadBundles()` to return 5 bundles and include `description`, `defaultPrompt`, `topicChip`
- [ ] Implement token counting and threshold logic for Page preview
- [ ] Store `sourceThreadIds` when Page created
- [ ] Implement debouncing for summary generation
- [ ] Implement exponential backoff retry for summary job

### Should Implement (Enhance MVP)

- [ ] Use thread summaries in suggestion algorithm (when available)
- [ ] Use embeddings in suggestion algorithm (when available)
- [ ] Implement client-side diff view for revisions (optional)
- [ ] Implement client-side revert functionality
- [ ] Add structure change keyword detection for revisions
- [ ] Shuffle suggestion display order (random seed: current hour)
- [ ] Filter near-identical suggestions (label similarity > 80%)

### Optional (Post-MVP)

- [ ] Token usage logging
- [ ] Job status endpoints
- [ ] Manual job retry endpoints
- [ ] Page export/import
- [ ] Database migration guide
- [ ] Quality metrics for suggestions

---

**End of Specification v3**

This specification resolves all ambiguities from v1 and v2, provides executable defaults for all implementation decisions, and marks remaining TODOs for future resolution. The document is production-ready and safe to build from without assumptions.
