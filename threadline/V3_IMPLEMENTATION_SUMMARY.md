# v3 Rebuild Implementation Summary

**Date:** 2026-01-30  
**Status:** Milestone 1 Complete - Routing & UI Baseline

---

## A) Recon Findings

### Current Routing Structure

**Existing UI Routes (Preserved):**
- `/` - Dashboard - `app/page.tsx`
- `/app` - Redirects to `/` - `app/app/page.tsx`
- `/app/settings` - Settings - `app/app/settings/page.tsx` ⚠️ **CONFLICT**
- `/threads/[threadId]` - Thread view - `app/threads/[threadId]/page.tsx`
- `/artifacts/[artifactId]` - Page view - `app/artifacts/[artifactId]/page.tsx`
- `/artifacts/new` - Page creation - `app/artifacts/new/page.tsx`

**Existing API Routes (Preserved):**
- `/api/threads` - Threads CRUD
- `/api/artifacts` - Pages CRUD
- `/api/settings/reset` - Reset data ⚠️ **CONFLICT**

**v3 API Routes (Created):**
- ✅ `/api/v3/threads` - Threads list/create
- ✅ `/api/v3/threads/[threadId]` - Thread get/update (includes archive)
- ✅ `/api/v3/threads/[threadId]/messages` - Add message
- ✅ `/api/v3/threads/[threadId]/messages/stream` - Stream reply
- ✅ `/api/v3/pages` - Pages list/create
- ✅ `/api/v3/pages/[pageId]` - Page get
- ✅ `/api/v3/pages/preview` - Generate preview
- ✅ `/api/v3/pages/[pageId]/revise` - Revise draft
- ✅ `/api/v3/settings/reset` - Reset data (migrated)
- ✅ `/api/v3/suggestions` - Get suggestions

**v3 UI Routes (Created):**
- ✅ `/v3` - Dashboard - `app/v3/page.tsx`
- ✅ `/v3/t/[threadId]` - Thread view - `app/v3/t/[threadId]/page.tsx`
- ✅ `/v3/p/[pageId]` - Page view - `app/v3/p/[pageId]/page.tsx`
- ✅ `/v3/p/new` - Page creation - `app/v3/p/new/page.tsx`
- ✅ `/v3/settings` - Settings - `app/v3/settings/page.tsx` (migrated)

### Environment & Storage
- **Env:** `lib/env.ts` - OPENAI_API_KEY (optional), model defaults
- **Storage:** `lib/safe-fs.ts` - Atomic writes, mutex, Zod validation
- **Files:** `threads.json`, `messages.json`, `artifacts.json`, `artifact_items.json`
- **Status:** ✅ Reused as-is

### Archive Support
- **Location:** `lib/threads.ts`
- **Functions:** `archiveThread()`, `unarchiveThread()`
- **Status:** ✅ Exposed in v3 API and UI

---

## B) Normalization Actions Taken

### 1. Migrated Settings to v3 Namespace
- **From:** `app/app/settings/page.tsx` → **To:** `app/v3/settings/page.tsx`
- **From:** `app/api/settings/reset/route.ts` → **To:** `app/api/v3/settings/reset/route.ts`
- **Change:** Updated API endpoint from `/api/settings/reset` to `/api/v3/settings/reset`
- **Status:** ✅ Old routes preserved (no breaking changes)

### 2. Fixed v3 Route Structure
- **Changed:** v3 routes from `/app/v3/*` to `/v3/*` (cleaner)
- **Updated:** `app/v3/layout.tsx` to use `/v3/*` routes
- **Status:** ✅ All routes normalized

### 3. Created Complete v3 UI Baseline
- **Dashboard:** `/v3` - Shows suggestions, recent pages, actions
- **Thread View:** `/v3/t/[threadId]` - Chat interface with prompt input
- **Page View:** `/v3/p/[pageId]` - Read-only page display
- **Page Creation:** `/v3/p/new` - Select threads → prompt → preview → save
- **Settings:** `/v3/settings` - Reset local data

---

## C) File Changes Summary

### Created Files
1. `app/v3/page.tsx` - Dashboard
2. `app/v3/t/[threadId]/page.tsx` - Thread chat view
3. `app/v3/p/[pageId]/page.tsx` - Page read-only view
4. `app/v3/p/new/page.tsx` - Page creation flow
5. `app/v3/settings/page.tsx` - Settings (migrated)
6. `app/api/v3/settings/reset/route.ts` - Reset endpoint (migrated)

### Modified Files
1. `app/v3/layout.tsx` - Updated routes to `/v3/*`, added Home/Settings links, archive support
2. `app/api/v3/threads/[threadId]/route.ts` - Added PATCH support for archive

### Preserved Files (No Changes)
- All existing routes under `/`, `/app`, `/threads`, `/artifacts` remain working
- All existing API routes remain working

---

## D) UI Rebuild Principles Applied

### Layout Structure
- **Left Rail:** Threads + Pages (separate sections with tabs)
- **Main Pane:** Dashboard / Thread / Page view
- **Prompt Input:** Always visible in thread view (fixed bottom)
- **Attached Pages:** Visible as chips in thread header

### Pages vs Threads
- **Pages:** Document-like, structured sections, read-only, sources visible
- **Threads:** Conversation-like, chat bubbles, prompt always available

### Delete Affordances
- **Archive:** Threads can be archived (soft delete) via hover button in sidebar
- **Show Archived:** Toggle in sidebar to show/hide archived threads
- **Pages:** No delete yet (can be added later if needed)

---

## E) Manual Test Checklist

### 1. Dashboard Loads
- **URL:** `http://127.0.0.1:3000/v3`
- **Expected:** Sidebar with Threads/Pages tabs, dashboard with suggestions (if threads exist), "New Chat" and "Create Page" buttons
- **API:** `curl http://127.0.0.1:3000/api/v3/suggestions`
- **Expected:** `{ ok: true, bundles: [...] }` (3-5 bundles)

### 2. Create Thread
- **Action:** Click "New Chat" on dashboard
- **Expected:** Navigate to `/v3/t/[threadId]`
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/threads`
- **Expected:** `{ ok: true, thread: {...} }`

### 3. Send Message
- **Action:** Type message in prompt input, click "Send"
- **Expected:** Message appears, assistant reply appears
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/threads/[threadId]/messages -H "Content-Type: application/json" -d '{"content":"test","role":"user"}'`
- **Expected:** `{ ok: true, messages: [...] }`

### 4. Archive Thread
- **Action:** Hover over thread in sidebar, click "Archive"
- **Expected:** Thread disappears from list (unless "Show archived" is checked)
- **API:** `curl -X PATCH http://127.0.0.1:3000/api/v3/threads/[threadId] -H "Content-Type: application/json" -d '{"archived":true}'`
- **Expected:** `{ ok: true, thread: {...} }`

### 5. Create Page Preview
- **Action:** Click "Create Page", select threads, enter prompt, click "Generate Preview"
- **Expected:** Preview appears (structured pageDraft)
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/pages/preview -H "Content-Type: application/json" -d '{"threadIds":["..."],"intent":"test"}'`
- **Expected:** `{ ok: true, draft: {...} }`

### 6. Commit Page
- **Action:** Review preview, click "Save Page"
- **Expected:** Page saved, redirect to `/v3/p/[pageId]`
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/pages -H "Content-Type: application/json" -d '{"title":"Test","pageDraft":{...},"sourceThreadIds":["..."]}'`
- **Expected:** `{ ok: true, page: {...} }`

### 7. View Page
- **URL:** `http://127.0.0.1:3000/v3/p/[pageId]`
- **Expected:** Page content displayed with sections, highlights, sources
- **API:** `curl http://127.0.0.1:3000/api/v3/pages/[pageId]`
- **Expected:** `{ ok: true, page: {...} }`

### 8. Settings Reset
- **URL:** `http://127.0.0.1:3000/v3/settings`
- **Action:** Click "Reset local data", type "RESET", confirm
- **Expected:** Redirects to `/v3`, all data cleared
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/settings/reset`
- **Expected:** `{ ok: true }`

### Success Criteria
- ✅ All v3 routes accessible at `/v3/*`
- ✅ v3 API endpoints return correct data
- ✅ v3 UI uses only v3 endpoints (check network tab)
- ✅ Old routes still work (no breaking changes)
- ✅ Settings migrated to v3 namespace
- ✅ Archive functionality works

---

## F) Next Steps (Not Implemented Yet)

### Milestone 2: Summaries & Embeddings
- TODO: Expose thread summaries in v3 API responses
- TODO: Expose embeddings in v3 API responses
- TODO: Show summaries in thread list UI
- TODO: Use summaries/embeddings in suggestion algorithm (already implemented in lib, just needs exposure)

### Milestone 3: Background Jobs
- TODO: Expose job status endpoints (optional per spec)
- TODO: Add job retry endpoints (optional per spec)

### Milestone 4: Page Revision UI
- TODO: Add "Revise Preview" button in page creation flow
- TODO: Add revision prompt input
- TODO: Wire up to `/api/v3/pages/[pageId]/revise` endpoint

---

## G) Diffs Summary

### API Routes Created
- `app/api/v3/settings/reset/route.ts` (migrated from `app/api/settings/reset/route.ts`)
- `app/api/v3/threads/[threadId]/route.ts` (added PATCH for archive)

### UI Pages Created
- `app/v3/page.tsx` - Dashboard
- `app/v3/t/[threadId]/page.tsx` - Thread view
- `app/v3/p/[pageId]/page.tsx` - Page view
- `app/v3/p/new/page.tsx` - Page creation
- `app/v3/settings/page.tsx` - Settings (migrated)

### Layout Updated
- `app/v3/layout.tsx` - Routes changed to `/v3/*`, added Home/Settings links, archive support

---

**Implementation Complete:** Milestone 1 (Routing & UI Baseline)
