# v3 Rebuild Recon & Normalization

**Date:** 2026-01-30

---

## A) Recon Findings

### Current Routing Structure

**Existing UI Routes:**
- `/` - Dashboard (homepage with suggestions) - `app/page.tsx`
- `/app` - Redirects to `/` - `app/app/page.tsx`
- `/app/settings` - Settings page - `app/app/settings/page.tsx` ⚠️ **CONFLICT: Should be in v3**
- `/threads/[threadId]` - Thread chat view - `app/threads/[threadId]/page.tsx`
- `/artifacts/[artifactId]` - Page view - `app/artifacts/[artifactId]/page.tsx`
- `/artifacts/new` - Page creation - `app/artifacts/new/page.tsx`

**Existing API Routes:**
- `/api/threads` - Threads list/create
- `/api/threads/[threadId]` - Thread get/update
- `/api/threads/[threadId]/messages` - Add message
- `/api/threads/[threadId]/messages/stream` - Stream reply
- `/api/artifacts` - Pages list/create
- `/api/artifacts/[artifactId]` - Page get
- `/api/artifacts/preview` - Generate preview
- `/api/artifacts/[artifactId]/revise` - Revise draft
- `/api/settings/reset` - Reset data - ⚠️ **CONFLICT: Should be in v3**
- `/api/thread-bundles` - Suggestions

**v3 API Routes (Already Created):**
- ✅ `/api/v3/threads` - Threads list/create
- ✅ `/api/v3/threads/[threadId]` - Thread get
- ✅ `/api/v3/threads/[threadId]/messages` - Add message
- ✅ `/api/v3/threads/[threadId]/messages/stream` - Stream reply
- ✅ `/api/v3/pages` - Pages list/create
- ✅ `/api/v3/pages/[pageId]` - Page get
- ✅ `/api/v3/pages/preview` - Generate preview
- ✅ `/api/v3/pages/[pageId]/revise` - Revise draft
- ✅ `/api/v3/suggestions` - Get suggestions

**v3 UI Routes (Partially Created):**
- ⚠️ `/app/v3` - Layout exists but no page.tsx
- ❌ `/app/v3/t/[threadId]` - Missing
- ❌ `/app/v3/p/[pageId]` - Missing
- ❌ `/app/v3/p/new` - Missing
- ❌ `/app/v3/settings` - Missing (exists at `/app/app/settings`)

### Environment Configuration
- **Location:** `lib/env.ts`
- **OPENAI_API_KEY:** `process.env.OPENAI_API_KEY` (optional, gracefully disabled if missing)
- **OPENAI_CHAT_MODEL:** Defaults to `'gpt-4o-mini'`
- **OPENAI_PAGE_MODEL:** Defaults to `'gpt-4o-mini'`
- **Status:** ✅ Reusable as-is

### Storage Files
- **Location:** `lib/safe-fs.ts`
- **Mechanism:** Atomic writes (temp → rename), in-process mutex, Zod validation
- **Files:** `threads.json`, `messages.json`, `artifacts.json`, `artifact_items.json` (all in `process.cwd()`)
- **Status:** ✅ Reusable as-is

### Archive Support
- **Location:** `lib/threads.ts`
- **Functions:** `archiveThread()`, `unarchiveThread()`
- **Field:** `archived?: boolean` on Thread interface
- **Status:** ✅ Available, needs v3 API exposure

---

## B) Normalization Plan

### Conflicts Identified
1. **Settings under wrong namespace:** `app/app/settings/page.tsx` → should be `app/v3/settings/page.tsx`
2. **Settings API under wrong namespace:** `app/api/settings/reset/route.ts` → should be `app/api/v3/settings/reset/route.ts`
3. **v3 layout incomplete:** `app/v3/layout.tsx` exists but routes to `/app/v3/*` instead of `/v3/*`
4. **Missing v3 pages:** Dashboard, thread view, page view, page creation, settings

### Normalization Steps
1. **Migrate Settings:**
   - Copy `app/app/settings/page.tsx` → `app/v3/settings/page.tsx` (update API endpoint to `/api/v3/settings/reset`)
   - Copy `app/api/settings/reset/route.ts` → `app/api/v3/settings/reset/route.ts`
   - Keep old routes working (no breaking changes)

2. **Fix v3 Route Structure:**
   - Change v3 routes from `/app/v3/*` to `/v3/*` (cleaner, matches spec intent)
   - Update `app/v3/layout.tsx` to use `/v3/*` routes
   - Create `app/v3/page.tsx` (dashboard)
   - Create `app/v3/t/[threadId]/page.tsx` (thread view)
   - Create `app/v3/p/[pageId]/page.tsx` (page view)
   - Create `app/v3/p/new/page.tsx` (page creation)

3. **Complete v3 Layout:**
   - Add Home link (dashboard)
   - Add Settings link
   - Separate Threads and Pages sections (clear distinction)
   - Add archive support in UI

---

## C) Implementation Plan

### File Structure (Normalized)
```
app/
  v3/
    layout.tsx                    # Sidebar + main pane (updated routes)
    page.tsx                      # Dashboard (NEW)
    t/
      [threadId]/
        page.tsx                  # Thread chat view (NEW)
    p/
      [pageId]/
        page.tsx                  # Page read-only view (NEW)
      new/
        page.tsx                  # Page creation flow (NEW)
    settings/
      page.tsx                    # Settings (MIGRATED from app/app/settings)

app/api/v3/
  settings/
    reset/
      route.ts                    # Reset data (MIGRATED from api/settings/reset)
  (other routes already exist)
```

### Route Mapping (Final)
- `/v3` → Dashboard
- `/v3/t/[threadId]` → Thread view
- `/v3/p/[pageId]` → Page view
- `/v3/p/new` → Page creation
- `/v3/settings` → Settings

---

## D) Manual Test Checklist

### 1. Dashboard Loads
- **URL:** `http://127.0.0.1:3000/v3`
- **Expected:** Sidebar visible, dashboard with suggestions, "New Chat" and "Create Page" buttons
- **API:** `curl http://127.0.0.1:3000/api/v3/suggestions`
- **Expected:** `{ ok: true, bundles: [...] }` (3-5 bundles)

### 2. Create Thread
- **Action:** Click "New Chat" on dashboard
- **Expected:** Navigate to `/v3/t/[threadId]`
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/threads`
- **Expected:** `{ ok: true, thread: {...} }`

### 3. Send Message
- **Action:** Type message, send
- **Expected:** Message appears, assistant reply streams
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/threads/[threadId]/messages -H "Content-Type: application/json" -d '{"content":"test","role":"user"}'`
- **Expected:** `{ ok: true, messages: [...] }`

### 4. Create Page Preview
- **Action:** Click "Create Page", select threads, enter prompt, click "Generate Preview"
- **Expected:** Preview appears
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/pages/preview -H "Content-Type: application/json" -d '{"threadIds":["..."],"intent":"test"}'`
- **Expected:** `{ ok: true, draft: {...} }`

### 5. Commit Page
- **Action:** Review preview, click "Save Page"
- **Expected:** Page saved, redirect to `/v3/p/[pageId]`
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/pages -H "Content-Type: application/json" -d '{"title":"Test","pageDraft":{...},"sourceThreadIds":["..."]}'`
- **Expected:** `{ ok: true, page: {...} }`

### 6. View Page
- **URL:** `http://127.0.0.1:3000/v3/p/[pageId]`
- **Expected:** Page content displayed
- **API:** `curl http://127.0.0.1:3000/api/v3/pages/[pageId]`
- **Expected:** `{ ok: true, page: {...} }`

### 7. Settings Reset
- **URL:** `http://127.0.0.1:3000/v3/settings`
- **Action:** Click "Reset local data", type "RESET", confirm
- **Expected:** Redirects to `/v3`, all data cleared
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/settings/reset`
- **Expected:** `{ ok: true }`

### Success Criteria
- ✅ All v3 routes accessible at `/v3/*` (not `/app/v3/*`)
- ✅ v3 API endpoints return correct data
- ✅ v3 UI uses only v3 endpoints (check network tab)
- ✅ Old routes still work (no breaking changes)
- ✅ Settings migrated to v3 namespace
