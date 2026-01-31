# Threadline v3 Rebuild Plan

**Date:** 2026-01-30  
**Status:** Planning → Milestone 1 Implementation

---

## A) Recon Findings

### Environment Configuration
- **Location:** `lib/env.ts`
- **OPENAI_API_KEY:** Loaded from `process.env.OPENAI_API_KEY` (optional, gracefully disabled if missing)
- **OPENAI_CHAT_MODEL:** Defaults to `'gpt-4o-mini'`
- **OPENAI_PAGE_MODEL:** Defaults to `'gpt-4o-mini'`
- **Status:** ✅ Reusable as-is

### File Storage
- **Location:** `lib/safe-fs.ts`
- **Mechanism:** Atomic writes (temp file → rename), in-process mutex per file, Zod validation on read
- **Storage Files:**
  - `threads.json` (process.cwd())
  - `messages.json` (process.cwd())
  - `artifacts.json` (process.cwd())
  - `artifact_items.json` (process.cwd())
- **Status:** ✅ Reusable as-is

### Existing API Routes
- **Threads:** `/api/threads` (GET, POST), `/api/threads/[threadId]` (GET, PATCH)
- **Messages:** `/api/threads/[threadId]/messages` (GET, POST), `/api/threads/[threadId]/messages/stream` (POST)
- **Artifacts:** `/api/artifacts` (GET, POST), `/api/artifacts/[artifactId]` (GET)
- **Preview:** `/api/artifacts/preview` (POST) - generates pageDraft
- **Thread Bundles:** `/api/thread-bundles` (GET)
- **Status:** ✅ Can proxy/reuse logic

### Existing UI Routes
- **Root:** `/` - Dashboard (homepage with suggestions)
- **App:** `/app` - Redirects to `/`
- **Threads:** `/threads/[threadId]` - Chat view
- **Pages:** `/artifacts/[artifactId]` - Page view, `/artifacts/new` - Page creation
- **Layout:** `/app/layout.tsx` - Sidebar with threads/pages list
- **Status:** ✅ Keep working, add v3 parallel routes

### Existing Libraries (Reusable)
- `lib/threads.ts` - Thread/message CRUD, includes `summary`, `embedding` fields
- `lib/artifacts.ts` - Artifact CRUD, includes `sourceThreadIds`, `embedding` fields
- `lib/ai/openai.ts` - OpenAI wrapper, model resolution, chat/page generation
- `lib/page-draft.ts` - Page draft generation with token truncation
- `lib/thread-bundles.ts` - Suggestion generation (already returns 5 bundles with all fields)
- `lib/jobs/` - Background jobs (summarize-thread, embed-thread, job-queue)
- **Status:** ✅ Reusable, may need thin wrappers for v3 API shape

### Missing Spec Items (To Implement in v3)
- Thread summaries (✅ implemented, needs v3 API exposure)
- Embeddings (✅ implemented, needs v3 API exposure)
- Background jobs (✅ implemented, needs v3 API exposure)
- Page revise endpoint (✅ exists at `/api/artifacts/[artifactId]/revise`, needs v3 route)
- SourceThreadIds on pages (✅ implemented, needs v3 API exposure)
- Suggestion format alignment (✅ implemented, needs v3 API exposure)

---

## B) Parallel v3 Strategy

### Route Structure
- **UI:** `/app/v3/*` - New UI routes (dashboard, thread, page, new-page)
- **API:** `/app/api/v3/*` - New API routes (proxy/reuse existing logic)
- **Lib:** Reuse `lib/*` directly (no `/lib/v3/*` unless isolation needed)

### Migration Path
1. Build v3 routes in parallel
2. Test v3 routes independently
3. Once stable, redirect root routes to v3 (or rename)
4. Old routes remain as fallback

### Key Principles
- **No breaking changes** - Old routes continue working
- **Thin proxies** - v3 API routes call existing lib functions
- **Clean UI** - v3 UI uses v3 endpoints only
- **Spec compliance** - Follow v3 spec exactly

---

## C) File Tree

```
app/
  v3/
    layout.tsx                    # Clean sidebar + main pane layout
    page.tsx                       # Dashboard with 3-5 suggestions
    threads/
      [threadId]/
        page.tsx                   # Thread chat view with prompt input
    pages/
      [pageId]/
        page.tsx                   # Page read-only view
      new/
        page.tsx                   # Page creation: select threads → preview → commit

app/api/v3/
  threads/
    route.ts                       # GET (list), POST (create) - proxy to lib/threads
    [threadId]/
      route.ts                     # GET (get one) - proxy to lib/threads
      messages/
        route.ts                   # POST (add message) - proxy to lib/threads + openai
        stream/
          route.ts                 # POST (stream reply) - reuse existing logic
  pages/
    route.ts                       # GET (list), POST (create) - proxy to lib/artifacts
    [pageId]/
      route.ts                     # GET (get one) - proxy to lib/artifacts
      revise/
        route.ts                   # POST (revise draft) - proxy to lib/page-draft
    preview/
      route.ts                     # POST (generate preview) - proxy to lib/page-draft
  suggestions/
    route.ts                       # GET (3-5 bundles) - proxy to lib/thread-bundles

lib/
  (reuse existing - no v3 subfolder)
```

---

## D) UI Rebuild Principles

### Layout Rules (from spec)
- **Sidebar:** Threads list (left), Pages list (tabs or separate section)
- **Main Pane:** Dashboard / Thread view / Page view
- **Prompt Input:** Always visible in thread view (bottom of main pane)
- **Attached Pages:** Visible in thread view (chips or sidebar section)

### Dashboard (v3/page.tsx)
- **Top:** 3-5 suggestion cards (from `/api/v3/suggestions`)
- **Each card:** label, description, defaultPrompt (editable), topicChip, preselectedThreadIds
- **Actions:** "New Chat" button, "Create Page" button
- **Recent Pages:** Grid below suggestions (4 most recent)

### Thread View (v3/threads/[threadId]/page.tsx)
- **Header:** Thread title (editable), attached Pages (chips with remove)
- **Messages:** Scrollable list (user/assistant)
- **Prompt Input:** Fixed bottom, always visible
- **Attached Pages:** Sidebar section or header chips
- **Delete:** Soft delete (archive) if supported

### Page Creation (v3/pages/new/page.tsx)
- **Step 1:** Select threads (with summaries displayed)
- **Step 2:** Enter prompt (optional, editable)
- **Step 3:** Generate preview (explicit button)
- **Step 4:** Review preview (structured pageDraft)
- **Step 5:** Commit (explicit save button)
- **Revise:** "Revise Preview" button (calls `/api/v3/pages/[pageId]/revise`)

### Page View (v3/pages/[pageId]/page.tsx)
- **Read-only:** Display pageDraft structure
- **Sources:** Expandable section showing source threads
- **Delete:** Soft delete if supported

### Key Constraints
- **No silent AI actions** - User must explicitly generate preview and save
- **Pages feel like Pages** - Structured, read-only, sources visible
- **Threads feel like Threads** - Chat-like, prompt always available
- **Conservative suggestions** - Never assert meaning or relationships

---

## E) Milestone 1 Implementation

### Scope
- Create shell pages with placeholder UI but correct routing
- Create v3 API routes that proxy/reuse existing logic
- Ensure v3 UI uses v3 endpoints
- Leave TODO stubs for summaries/embeddings/jobs

### Implementation Files
1. `app/v3/layout.tsx` - Sidebar + main pane layout
2. `app/v3/page.tsx` - Dashboard shell
3. `app/v3/threads/[threadId]/page.tsx` - Thread view shell
4. `app/v3/pages/[pageId]/page.tsx` - Page view shell
5. `app/v3/pages/new/page.tsx` - Page creation shell
6. `app/api/v3/threads/route.ts` - Threads list/create
7. `app/api/v3/threads/[threadId]/route.ts` - Thread get
8. `app/api/v3/threads/[threadId]/messages/route.ts` - Add message
9. `app/api/v3/threads/[threadId]/messages/stream/route.ts` - Stream reply
10. `app/api/v3/pages/route.ts` - Pages list/create
11. `app/api/v3/pages/[pageId]/route.ts` - Page get
12. `app/api/v3/pages/preview/route.ts` - Generate preview
13. `app/api/v3/pages/[pageId]/revise/route.ts` - Revise draft
14. `app/api/v3/suggestions/route.ts` - Get suggestions

---

## F) Manual Verification Checklist

### 1. Dashboard Loads
- **URL:** `http://127.0.0.1:3000/app/v3`
- **Expected:** Sidebar visible, dashboard with "New Chat" and "Create Page" buttons
- **API:** `curl http://127.0.0.1:3000/api/v3/suggestions`
- **Expected:** JSON with `bundles` array (3-5 items)

### 2. Create Thread
- **Action:** Click "New Chat" on dashboard
- **Expected:** Navigate to `/app/v3/threads/[threadId]`
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/threads`
- **Expected:** `{ ok: true, thread: {...} }`

### 3. Send Message
- **Action:** Type message in prompt input, send
- **Expected:** Message appears, assistant reply streams
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/threads/[threadId]/messages -H "Content-Type: application/json" -d '{"content":"test"}'`
- **Expected:** `{ ok: true, messages: [...] }`

### 4. Create Page Preview
- **Action:** Click "Create Page", select threads, enter prompt, click "Generate Preview"
- **Expected:** Preview appears (structured pageDraft)
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/pages/preview -H "Content-Type: application/json" -d '{"threadIds":["..."],"intent":"test"}'`
- **Expected:** `{ ok: true, draft: {...} }`

### 5. Commit Page
- **Action:** Review preview, click "Save Page"
- **Expected:** Page saved, redirect to `/app/v3/pages/[pageId]`
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/pages -H "Content-Type: application/json" -d '{"title":"Test","pageDraft":{...},"sourceThreadIds":["..."]}'`
- **Expected:** `{ ok: true, page: {...} }`

### 6. View Page
- **URL:** `http://127.0.0.1:3000/app/v3/pages/[pageId]`
- **Expected:** Page content displayed, sources visible
- **API:** `curl http://127.0.0.1:3000/api/v3/pages/[pageId]`
- **Expected:** `{ ok: true, page: {...} }`

### Success Criteria
- ✅ All v3 routes accessible
- ✅ v3 API endpoints return correct data
- ✅ v3 UI uses v3 endpoints (check network tab)
- ✅ Old routes still work (no breaking changes)
