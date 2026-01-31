# Threadline v3 Blitzscale Implementation Complete

**Date:** 2026-01-30  
**Status:** All MVP Spec Items Implemented

---

## Changed Files List

### API Routes (Created/Modified)
1. `app/api/v3/pages/preview/route.ts` - Added validation for empty threads and short prompts
2. `app/api/v3/pages/temp/revise/route.ts` - Created temp revise endpoint for draft-level revisions
3. `app/api/v3/threads/[threadId]/messages/route.ts` - Already triggers summary job ✅
4. `app/api/v3/threads/[threadId]/messages/stream/route.ts` - Already triggers summary job ✅

### UI Pages (Modified)
1. `app/v3/p/new/page.tsx` - Added revise/revert UI, improved validation
2. `app/v3/p/[pageId]/page.tsx` - Added sourceThreadIds display
3. `app/v3/page.tsx` - Enhanced suggestions display with defaultPrompt

### Libraries (Already Complete)
- `lib/jobs/summarize-thread.ts` - ✅ Implemented
- `lib/jobs/embed-thread.ts` - ✅ Implemented
- `lib/jobs/job-queue.ts` - ✅ Implemented with debouncing
- `lib/thread-bundles.ts` - ✅ Returns correct format (id, label, description, defaultPrompt, topicChip)
- `lib/page-draft.ts` - ✅ revisePageDraft() implemented
- `lib/threads.ts` - ✅ summary/embedding fields in schema
- `lib/artifacts.ts` - ✅ sourceThreadIds/embedding fields in schema

---

## Implementation Details

### A) Thread Summaries ✅
- **Job:** `lib/jobs/summarize-thread.ts` - Triggers at 3+ total messages
- **Debouncing:** 5 seconds after last message (`lib/jobs/job-queue.ts`)
- **Storage:** `Thread.summary` field (optional, 3-5 sentences)
- **API Exposure:** Summaries included in thread responses automatically
- **Trigger:** Both `/api/v3/threads/[threadId]/messages` routes trigger `debouncedSummarizeThread()`

### B) Thread Embeddings ✅
- **Job:** `lib/jobs/embed-thread.ts` - Runs after summary succeeds
- **Storage:** `Thread.embedding` field (optional, number[])
- **Model:** `text-embedding-3-small` (per spec)
- **Graceful Degradation:** Skips if `OPENAI_API_KEY` missing
- **Trigger:** Chained after summary job in `job-queue.ts`

### C) Suggestions Format ✅
- **Location:** `lib/thread-bundles.ts`
- **Format:** `id`, `label`, `description`, `defaultPrompt`, `preselectedThreadIds`, `topicChip?`
- **Count:** 3-5 suggestions (default 5, fewer if insufficient threads)
- **Rotation:** Hourly shuffle using time-based seed
- **Algorithm:** Uses summaries when available, embeddings for similarity (optional)
- **Conservative:** Never asserts hidden meanings

### D) SourceThreadIds Tracking ✅
- **Storage:** `Artifact.sourceThreadIds?: string[]` field
- **Creation:** Saved when Page created via `/api/v3/pages` POST
- **UI:** Passed from `/v3/p/new` page creation flow
- **Display:** Shown in page view (`/v3/p/[pageId]`)

### E) Page Revision ✅
- **Endpoint:** `/api/v3/pages/[pageId]/revise` (for persisted pages)
- **Temp Endpoint:** `/api/v3/pages/temp/revise` (for draft revisions)
- **Function:** `revisePageDraft()` in `lib/page-draft.ts`
- **UI:** Revise button + input + Revert button in `/v3/p/new`
- **Behavior:** Preserves structure unless user asks to change

### F) Preview Validation ✅
- **Empty Threads:** Validates selected threads have messages
- **User-Friendly Error:** "Selected threads have no messages. Please select threads with conversation history."
- **Short Prompt:** Logs warning but doesn't block (< 6 chars)
- **Location:** `app/api/v3/pages/preview/route.ts`

### G) v3 UI Updates ✅
- **Dashboard:** Shows suggestions with description, topicChip, defaultPrompt
- **Page Creation:** Revise/revert UI implemented
- **Page View:** Shows sourceThreadIds in Sources section

---

## Code Diffs

### 1. Preview Validation (`app/api/v3/pages/preview/route.ts`)

```diff
+ // Validate: check if selected threads have messages
+ const { getAllThreads, getThreadMessages } = await import('@/lib/threads');
+ const allThreads = await getAllThreads();
+ const validThreadIds: string[] = [];
+
+ for (const threadId of threadIds) {
+   const thread = allThreads.find(t => t.id === threadId);
+   if (!thread) continue;
+   const messages = await getThreadMessages(threadId);
+   if (messages.length === 0) continue;
+   validThreadIds.push(threadId);
+ }
+
+ if (validThreadIds.length === 0) {
+   return NextResponse.json(
+     { ok: false, error: 'Selected threads have no messages. Please select threads with conversation history.' },
+     { status: 400 }
+   );
+ }
+
+ // Validate prompt: if provided and too short, provide guidance
+ if (intent && typeof intent === 'string' && intent.trim().length > 0 && intent.trim().length < 6) {
+   console.log(`[V3-PREVIEW-API] Prompt is very short (${intent.trim().length} chars), may produce generic results`);
+ }
```

### 2. Temp Revise Endpoint (`app/api/v3/pages/temp/revise/route.ts`)

**New file created** - Handles draft-level revisions without requiring persisted pageId.

### 3. Page Creation Revise/Revert UI (`app/v3/p/new/page.tsx`)

```diff
+ const [previousPageDraft, setPreviousPageDraft] = useState<PageDraft | null>(null);
+ const [revisionPrompt, setRevisionPrompt] = useState('');

+ const handleRevisePreview = async () => {
+   // Calls /api/v3/pages/temp/revise with draft in body
+   // Stores previous draft for revert
+ };

+ const handleRevertPreview = () => {
+   // Restores previousPageDraft
+ };

+ // UI: After preview exists, show revision input + "Revise Preview" + "Revert" buttons
```

### 4. Page View SourceThreadIds (`app/v3/p/[pageId]/page.tsx`)

```diff
+ // Sources section now shows sourceThreadIds if available
+ {page.sourceThreadIds && page.sourceThreadIds.length > 0 && (
+   <div className="text-sm text-zinc-600 dark:text-zinc-400">
+     Created from {page.sourceThreadIds.length} thread{page.sourceThreadIds.length !== 1 ? 's' : ''}
+   </div>
+ )}
```

### 5. Dashboard Suggestions Enhancement (`app/v3/page.tsx`)

```diff
+ // Show defaultPrompt in suggestion cards
+ {bundle.defaultPrompt && (
+   <div className="text-xs text-zinc-500 dark:text-zinc-500 italic mt-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
+     Prompt: {bundle.defaultPrompt}
+   </div>
+ )}
```

---

## Manual Test Checklist (10 Minutes)

### 1. Thread Summary Generation
- **Action:** Navigate to `/v3`, click "New Chat", send 3+ messages
- **Wait:** 5-10 seconds after last message
- **Verify:** Check `threads.json` - thread should have `summary` field
- **API:** `curl http://127.0.0.1:3000/api/v3/threads/[threadId]`
- **Expected:** `{ ok: true, thread: { ..., summary: "..." } }`

### 2. Thread Embedding Generation
- **Prerequisite:** Thread with summary exists
- **Wait:** After summary appears, wait 1-2 seconds
- **Verify:** Check `threads.json` - thread should have `embedding` array
- **API:** `curl http://127.0.0.1:3000/api/v3/threads/[threadId]`
- **Expected:** `{ ok: true, thread: { ..., embedding: [...] } }`

### 3. Suggestions Format
- **Action:** Navigate to `/v3` dashboard
- **Verify:** Suggestions show label, description, topicChip, defaultPrompt
- **API:** `curl http://127.0.0.1:3000/api/v3/suggestions`
- **Expected:** `{ ok: true, bundles: [{ id, label, description, defaultPrompt, preselectedThreadIds, topicChip? }] }`
- **Count:** Should return 3-5 bundles

### 4. Create Page with SourceThreadIds
- **Action:** Click suggestion card or "Create Page", select threads, generate preview, save
- **Verify:** Check `artifacts.json` - artifact should have `sourceThreadIds` array
- **API:** `curl http://127.0.0.1:3000/api/v3/pages/[pageId]`
- **Expected:** `{ ok: true, page: { ..., sourceThreadIds: [...] } }`

### 5. Page Revision
- **Action:** Create page preview, enter revision prompt, click "Revise Preview"
- **Verify:** Preview updates, previous draft stored for revert
- **Action:** Click "Revert"
- **Verify:** Previous preview restored
- **API:** `curl -X POST http://127.0.0.1:3000/api/v3/pages/temp/revise -H "Content-Type: application/json" -d '{"revisionPrompt":"make it shorter","draft":{...}}'`
- **Expected:** `{ ok: true, draft: {...} }`

### 6. Preview Validation
- **Action:** Select threads with no messages, click "Generate Preview"
- **Expected:** Error: "Selected threads have no messages..."
- **Action:** Select valid threads, enter very short prompt (< 6 chars), generate
- **Expected:** Preview generates (warning logged, not blocked)

### 7. Page View SourceThreadIds
- **Action:** View a saved page at `/v3/p/[pageId]`
- **Verify:** Sources section shows "Created from X threads" or detailed source list
- **Expected:** SourceThreadIds displayed in UI

---

## Known Limitations

1. **Job Status Endpoints:** Not implemented (optional per spec)
2. **Manual Job Retry:** Not implemented (optional per spec)
3. **Page Delete:** Not implemented (archive only for threads)
4. **Streaming Revision:** Revision uses non-streaming API (acceptable for MVP)
5. **Token Usage Logging:** Not implemented (optional per spec)

---

## Verification Summary

✅ **Data Models:** Thread (summary, embedding), Artifact (sourceThreadIds, embedding)  
✅ **Background Jobs:** Summarize (3+ messages, debounced), Embed (after summary)  
✅ **Suggestions:** Correct format, 3-5 bundles, rotation, conservative  
✅ **SourceThreadIds:** Tracked and displayed  
✅ **Page Revision:** Endpoint + UI (revise/revert)  
✅ **Preview Validation:** Empty threads + short prompt handling  
✅ **v3 UI:** Dashboard, page creation, page view all updated  

**All MVP spec items implemented.**
