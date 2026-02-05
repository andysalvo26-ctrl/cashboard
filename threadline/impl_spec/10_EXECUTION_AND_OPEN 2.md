# Execution and Open Questions Implementation

## Build Milestones

### Milestone 1 — Threading Core
**Status:** ✅ Complete

**What Exists:**
- Thread model: `lib/threads.ts` with `createThread()`, `getAllThreads()`, `getThread()`
- Message model: `lib/threads.ts` with `addMessage()`, `getThreadMessages()`
- Chat UI: `app/threads/[threadId]/page.tsx` with message display and streaming
- Dashboard: `app/page.tsx` shows recent threads (as Pages, but threads exist)

**Required (Per MVP Spec):**
- ✅ Thread model
- ✅ Message model
- ✅ Chat UI

**Not Yet (Per MVP Spec):**
- ❌ Summaries (not implemented)
- ❌ Embeddings (not implemented)
- ❌ Suggestions (partially implemented — bundles exist but missing fields)

**Implementation Notes:**
- Threading core is fully functional
- Can start chats, store messages, display threads
- Ready for Milestone 2

### Milestone 2 — Thread Summaries + Suggestions
**Status:** ⚠️ Partially complete

**What Exists:**
- Thread bundles: `lib/thread-bundles.ts` generates 3 bundles using heuristics
- Dashboard displays bundles: `app/page.tsx` shows bundle cards
- Bundle generation uses keyword overlap, recency, message similarity

**Required (Per MVP Spec):**
- ❌ Background jobs (not implemented)
- ❌ Summary field on Thread (not implemented)
- ❌ Embedding field on Thread (not implemented)
- ⚠️ Suggestion engine exists but missing fields (`description`, `defaultPrompt`, `topicChip`)

**Not Yet (Per MVP Spec):**
- ✅ Page creation (already exists, but not required for Milestone 2)

**Required Implementation:**
1. Add `summary?: string` to Thread interface
2. Create `lib/jobs/summarize-thread.ts` job
3. Trigger summary job when thread reaches 3+ messages
4. Add `embedding?: number[]` to Thread interface
5. Create `lib/jobs/embed-thread.ts` job
6. Trigger embedding job after summary generated
7. Update `generateThreadBundles()` to use summaries (when available)
8. Update `generateThreadBundles()` to use embeddings (when available)
9. Add missing fields to `ThreadBundle` interface
10. Update dashboard to display new fields

**Estimated Effort:** 2-3 days

### Milestone 3 — Page Creation + Reuse
**Status:** ✅ Complete

**What Exists:**
- Page model: `lib/artifacts.ts` with `createArtifact()`, `listArtifacts()`, `getArtifact()`
- Page creation UI: `app/artifacts/new/page.tsx` with thread selection, preview, commit
- Page preview: `POST /api/artifacts/preview` generates `PageDraft`
- Page save: `POST /api/artifacts` saves artifact
- Page attachment: Threads support `attachedPageIds` array
- Page context: `buildPageContext()` includes attached pages in chat

**Required (Per MVP Spec):**
- ✅ Page model
- ✅ Page UI
- ✅ LLM preview generation
- ⚠️ Page revision (missing dedicated endpoint)

**Not Yet (Per MVP Spec):**
- ✅ Sharing, collaboration, versioning (out of scope)

**Required Implementation:**
1. Create `POST /api/artifacts/[artifactId]/revise` endpoint
2. Create `revisePageDraft()` function in `lib/page-draft.ts`
3. Update Page creation UI to use revision endpoint when preview exists
4. Add `sourceThreadIds` field to Artifact interface
5. Store `sourceThreadIds` when Page created

**Estimated Effort:** 1 day

## Developer Guidance Pattern

### For Cursor + ChatGPT

**Pattern:**
> "Use `impl_spec/*.md` to guide implementation. Reference `mvp_spec/*.md` for product intent. Cross-reference existing codebase files mentioned in `impl_spec/` to understand current state. At each step, verify what exists, what's missing, and what needs to be built."

**Example Workflow:**
1. Read `impl_spec/01_EXEC_SUMMARY_AND_SCOPE.md` for overview
2. Read relevant `impl_spec/*.md` file for specific feature
3. Check "Current Implementation Status" section
4. Review "Required Changes" section
5. Read existing codebase files mentioned
6. Implement missing pieces
7. Verify against MVP spec

**ChatGPT Should Follow:**
- Only reference spec files in `impl_spec/` and `mvp_spec/`
- Never invent new features
- Ask user before resolving ambiguity
- Match UI and data model to spec
- Use existing code patterns and file structure

## Open Questions and Defaults

### 1. Auth Model?
**Current:** Single-user / local dev (no authentication)
**MVP Spec Default:** Single-user / local dev
**Decision:** ✅ No changes needed
**Implementation:** File-based storage, no user IDs

### 2. Embedding Provider?
**Current:** Not implemented
**MVP Spec Default:** OpenAI embeddings
**Decision:** ✅ Use OpenAI embeddings (`text-embedding-3-small`)
**Implementation:** 
- Use `openai.embeddings.create()` API
- Fall back gracefully if API key missing
- Store embeddings as `number[]` on Thread

### 3. Suggestion TTL?
**Current:** On-demand generation (no caching)
**MVP Spec Default:** Refresh on dashboard load
**Decision:** ✅ On-demand is acceptable, optional caching for performance
**Implementation:**
- Generate bundles on each dashboard load
- Optional: In-memory cache with 30-second TTL
- Invalidate cache on thread creation/update

### 4. Page-to-Chat Behavior?
**Current:** Pages shown as chips, full markdown injected as context
**MVP Spec Default:** Pages shown as chips, full markdown not injected unless user requests
**Decision:** ⚠️ Current implementation injects full markdown (may need adjustment)
**Implementation:**
- Current: `buildPageContext()` includes full Page content
- MVP spec suggests: Show chips only, inject on request
- **Action:** Review if current behavior matches user expectations

### 5. Page Titles?
**Current:** User-entered or auto-suggested from preview
**MVP Spec Default:** User-entered or blank, no auto-naming
**Decision:** ✅ Current implementation is acceptable (auto-suggestion is helpful, user can edit)
**Implementation:**
- Title input in Page creation UI
- Auto-suggestion from `pageDraft.title` (user can edit)
- No auto-naming on save (user must confirm)

## Quality Criteria

### This Spec is Complete If:
- [x] Each `.md` file maps directly to code
- [x] A developer could build with no extra explanation
- [x] ChatGPT can guide Cursor without hallucination
- [x] The product preserves authorship and minimalism at every layer

**Verification:**
- All 10 `impl_spec/` files created ✅
- Each file references actual codebase files ✅
- Each file identifies what exists and what's missing ✅
- Each file provides implementation guidance ✅

## Implementation Priority

### High Priority (Block MVP)
1. **Thread summaries** — Required for better suggestions
2. **Bundle missing fields** — `description`, `defaultPrompt`, `topicChip`
3. **Page revision endpoint** — Required for MVP spec
4. **Source thread tracking** — `sourceThreadIds` on Pages

### Medium Priority (Enhance MVP)
1. **Thread embeddings** — Improves suggestion quality
2. **Bundle rotation** — Avoids showing same suggestions
3. **Suggestion caching** — Performance optimization

### Low Priority (Post-MVP)
1. **Page view prompt input** — Optional per MVP spec
2. **Enhanced error messages** — Current errors are acceptable
3. **Diff view for revisions** — Nice to have, not required

## Testing Strategy

### Unit Tests
**Status:** ❌ Not implemented
**Recommendation:** Test core functions:
- `generateThreadBundles()` with various thread sets
- `summarizeThread()` with different message counts
- `generatePageDraft()` with different thread combinations

### Integration Tests
**Status:** ⚠️ Partial (Playwright E2E tests exist)
**Current:** `tests/e2e/` has smoke tests
**Recommendation:** Expand E2E tests:
- Create thread → add messages → verify summary generated
- Create Page → attach to thread → verify context included
- Dashboard → click bundle → verify Page creation flow

### Manual Testing Checklist
- [ ] Create thread with 3+ messages → verify summary appears
- [ ] Create Page from threads → verify `sourceThreadIds` stored
- [ ] Revise Page → verify revision endpoint works
- [ ] Attach Page to thread → verify context in chat
- [ ] Dashboard → verify bundles show description and default prompt

## Known Limitations

### File-Based Storage
- No concurrent writes across processes (in-process mutex only)
- No database migrations (add fields incrementally)
- No backup/restore system (manual file copy)

### Background Jobs
- No job queue (fire-and-forget API calls)
- No job retry logic (failures are silent)
- No job monitoring (check logs for errors)

### LLM Integration
- No rate limiting (relies on OpenAI's limits)
- No cost tracking (no usage monitoring)
- No fallback providers (OpenAI only)

## Next Steps

1. **Implement Milestone 2:**
   - Add thread summary generation
   - Add thread embedding computation
   - Update bundle generation to use summaries/embeddings
   - Add missing bundle fields

2. **Implement Milestone 3 gaps:**
   - Create Page revision endpoint
   - Add `sourceThreadIds` tracking

3. **Testing:**
   - Expand E2E test coverage
   - Add unit tests for core functions

4. **Documentation:**
   - Update README with setup instructions
   - Document environment variables
   - Add API documentation
