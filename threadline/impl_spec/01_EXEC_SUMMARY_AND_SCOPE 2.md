# Implementation Summary and Scope

## Section 1 — Current State Analysis

### What Already Exists

**Core Data Models:**
- `lib/threads.ts`: Thread and Message types stored in `threads.json` and `messages.json`
  - Thread fields: `id`, `title`, `createdAt`, `updatedAt`, `lastActivityAt`, `attachedPageIds`, `archived`, `modelPreset`
  - Message fields: `id`, `threadId`, `role`, `content`, `createdAt`
  - Threads support attaching Pages via `attachedPageIds` array
- `lib/artifacts.ts`: Artifact (Page) types stored in `artifacts.json` and `artifact_items.json`
  - Artifact fields: `id`, `title`, `pageDraft` (new format), `blocks` (legacy), `markdown` (legacy), `citations` (legacy), `createdAt`, `updatedAt`
  - Supports multiple formats: new `pageDraft` (doc-like), legacy `blocks`, legacy `markdown`
  - Note: MVP spec calls these "Pages" but codebase uses "Artifacts" — treat as synonyms

**Storage Layer:**
- `lib/safe-fs.ts`: Atomic writes, in-process mutex, Zod validation on read
- File-based JSON storage (no database)
- Safe fallback behavior for corrupted files

**UI Surfaces:**
- `app/page.tsx`: Dashboard (homepage) showing recent Pages, thread bundles, action buttons
- `app/threads/[threadId]/page.tsx`: Chat interface for individual threads
- `app/artifacts/new/page.tsx`: Page creation flow (select threads, preview, commit)
- `app/artifacts/[artifactId]/page.tsx`: Page view (read-only, can attach to threads)

**API Routes:**
- `GET /api/threads`: List all threads
- `POST /api/threads`: Create thread (supports `attachedPageIds` in body)
- `GET /api/threads/[threadId]`: Get thread with messages
- `POST /api/threads/[threadId]/messages`: Add message to thread
- `GET /api/artifacts`: List all artifacts (Pages)
- `GET /api/artifacts/[artifactId]`: Get artifact (Page)
- `POST /api/artifacts`: Create artifact (Page)
- `POST /api/artifacts/preview`: Generate Page preview from threads
- `GET /api/thread-bundles`: Generate 3 thread bundles (suggestions)

**Suggestion Engine:**
- `lib/thread-bundles.ts`: Deterministic heuristic bundling based on:
  - Title keyword overlap
  - Recency (lastActivityAt)
  - Recent user message similarity
  - Returns up to 3 bundles, each with 2-4 threads
  - No embeddings or LLM summaries used (pure heuristic)

**LLM Integration:**
- `lib/ai/openai.ts`: OpenAI client wrapper
- `lib/proposals.ts`: Legacy synthesis preview generation (proposals → blocks)
- `lib/page-draft.ts`: New doc-like Page draft generation
- `lib/blocks.ts`: Conversion utilities between formats
- Chat completion: `app/api/threads/[threadId]/messages/route.ts` builds context from attached Pages
- Page preview: `app/api/artifacts/preview/route.ts` generates draft from threads + intent

**Environment:**
- `lib/env.ts`: Only `OPENAI_API_KEY` is optional (LLM features gracefully disabled if missing)
- No Stripe, no authentication, no multi-user support

### What's Missing from MVP Spec

**Thread Summaries:**
- MVP spec requires `summary` field on Thread (LLM-generated)
- Current codebase: No `summary` field, no background job to generate summaries
- Impact: Suggestions engine cannot use summaries (currently uses heuristics only)

**Thread Embeddings:**
- MVP spec mentions optional `embedding` field for similarity
- Current codebase: No embeddings, no embedding generation
- Impact: Suggestions use keyword overlap only, not semantic similarity

**Page Revision API:**
- MVP spec requires `POST /pages/:id/revise` endpoint
- Current codebase: No revision endpoint (only preview generation for new Pages)
- Impact: Users cannot revise existing Pages via API

**Background Jobs:**
- MVP spec requires background jobs for:
  1. Thread summary generation (when thread reaches 3+ messages)
  2. Thread embedding calculation (after summary)
  3. Suggestion cache refresh (on dashboard open, after thread updates)
- Current codebase: No background job system
- Impact: Summaries and embeddings never generated, suggestions computed on-demand

**Suggestion Format Alignment:**
- MVP spec requires: `id`, `label`, `description`, `defaultPrompt`, `preselectedThreadIds`, `topicChip`
- Current codebase: `ThreadBundle` has `threads`, `score`, `label`, `sharedKeywords` (no `description`, `defaultPrompt`, `topicChip`)
- Impact: Dashboard shows bundles but lacks description and default prompt

**Page Model Alignment:**
- MVP spec requires: `id`, `title`, `contentMarkdown`, `sourceThreadIds`, `createdAt`, `updatedAt`
- Current codebase: Artifact has `pageDraft` (structured), `blocks` (legacy), `markdown` (legacy)
- Impact: Need to ensure `sourceThreadIds` is tracked (currently not stored on Artifact)

## Section 2 — Implementation Scope

### In Scope (Must Implement)

1. **Add Thread Summary Field**
   - Add `summary?: string` to `Thread` interface in `lib/threads.ts`
   - Add background job trigger when thread reaches 3+ messages
   - Store summary in `threads.json`
   - Use summary in suggestion engine (when available)

2. **Add Thread Embedding Field**
   - Add `embedding?: number[]` to `Thread` interface
   - Add background job to compute embedding after summary generation
   - Use embedding for semantic similarity in suggestions (when available)

3. **Implement Background Job System**
   - Create `lib/jobs.ts` or similar for async job execution
   - Jobs: summary generation, embedding calculation, suggestion refresh
   - Trigger on: thread creation/update, dashboard load
   - Must not block user-visible actions

4. **Align Suggestion Format**
   - Update `ThreadBundle` interface to include `description`, `defaultPrompt`, `topicChip`
   - Update `generateThreadBundles()` to generate these fields
   - Update dashboard UI to display description and default prompt

5. **Add Page Revision Endpoint**
   - Create `POST /api/artifacts/[artifactId]/revise` route
   - Input: `artifactId`, `revisionPrompt`
   - Output: revised Page draft (same format as preview)
   - Use existing `generatePageDraftFromThreads()` logic but with existing Page as input

6. **Track Source Threads on Pages**
   - Add `sourceThreadIds?: string[]` to `Artifact` interface
   - Store when Page is created from threads
   - Use for Page-to-thread provenance

7. **Update API Surface**
   - Ensure all MVP-specified endpoints exist and match spec
   - Add missing `POST /pages/:id/revise` (maps to `/api/artifacts/[artifactId]/revise`)
   - Ensure response formats match MVP spec

### Out of Scope (Already Handled or Deferred)

- **Authentication**: Already out of scope (single-user mode)
- **Multi-user support**: Already out of scope
- **Database migration**: File-based JSON is acceptable for MVP
- **Page versioning**: Out of scope per MVP spec
- **Page sharing**: Out of scope per MVP spec
- **Search**: Out of scope per MVP spec
- **Message-level embeddings**: Out of scope per MVP spec
- **Real-time collaboration**: Out of scope per MVP spec

### Implementation Notes

**Terminology Mapping:**
- MVP spec "Pages" = codebase "Artifacts"
- Use "Artifact" in code, "Page" in user-facing UI/docs
- API routes use `/api/artifacts` but can be aliased as `/api/pages` if needed

**Data Model Compatibility:**
- Current file-based storage is sufficient for MVP
- No migration needed — add new fields incrementally
- Zod schemas in `lib/safe-fs.ts` ensure backward compatibility

**Background Jobs Strategy:**
- Use Next.js API routes with async execution (no separate worker process)
- Debounce job triggers to avoid excessive LLM calls
- Cache results in memory or file system
- Jobs run after user actions complete (non-blocking)

**LLM Fallback Behavior:**
- If `OPENAI_API_KEY` missing: summaries return "No summary available yet", embeddings skipped, suggestions use heuristics only
- Page preview generation already handles missing key (returns error)
- Chat already handles missing key (shows disabled state)

## Section 3 — Verification Checklist

Before marking MVP complete, verify:

- [ ] Thread summaries generated for threads with 3+ messages
- [ ] Thread embeddings computed after summaries (when API key available)
- [ ] Dashboard suggestions include `description` and `defaultPrompt`
- [ ] Page revision endpoint exists and works
- [ ] Pages track `sourceThreadIds` when created
- [ ] Background jobs do not block user actions
- [ ] All MVP-specified API endpoints exist and match spec format
- [ ] UI surfaces match MVP spec (dashboard, chat, Page creation, Page view)
- [ ] LLM features gracefully degrade when API key missing
- [ ] File storage remains atomic and safe (no corruption)
