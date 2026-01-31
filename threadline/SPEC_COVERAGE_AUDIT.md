# Threadline Spec Coverage Audit

**Date:** 2026-01-30  
**Spec Version:** v3 (Threadline_Build_Spec_v3.md)  
**Implementation Specs:** impl_spec/01-10.md  
**Audit Mode:** Evidence-based verification only

---

## 1. Milestone Checklist

| Milestone | Status | % Complete | Notes |
|-----------|--------|------------|-------|
| **Milestone 1: Threading Core** | ✅ Complete | 100% | Thread creation, storage, message handling, chat UI all implemented |
| **Milestone 2: Thread Summaries + Suggestions** | ⚠️ Mostly Complete | ~95% | All core features implemented; minor gaps in token counting |
| **Milestone 3: Page Creation + Reuse** | ⚠️ Mostly Complete | ~90% | Core features implemented; token threshold logic missing |

**Overall MVP Completion:** ~95%

---

## 2. Missing Implementation Items

### Milestone 2 Gaps

#### M2.1: Token Counting & Threshold Logic for Page Preview
- **Spec Reference:** `Threadline_Build_Spec_v3.md` lines 167-172, 196-200
- **Expected Behavior:** When generating page preview, estimate token count (~4 tokens per character). If estimated tokens > 80% of context window (102,400 tokens for 128k models), replace oldest threads with summaries instead of full messages. Priority: recent messages > older messages > summaries.
- **Where It Should Live:** `lib/page-draft.ts` → `generatePageDraftFromThreads()` function, before calling `generatePageDraft()`. Add token estimation helper function.
- **Effort Class:** **M** (≤2 hrs)
- **Evidence:** 
  - `lib/page-draft.ts:12-58` sends all messages directly without token counting
  - `lib/ai/openai.ts:322-419` receives full thread messages without truncation logic
  - Spec explicitly requires: "Token limit handling: If total thread content > 80% of context window, use summaries instead of full messages"

---

### Milestone 3 Gaps

#### M3.1: Token Counting & Threshold Logic (Same as M2.1)
- **Spec Reference:** Same as M2.1
- **Expected Behavior:** Same as M2.1
- **Where It Should Live:** Same as M2.1
- **Effort Class:** **M** (≤2 hrs)
- **Note:** This is the same item as M2.1, listed here because it affects Page Creation workflow.

---

## 3. Next 5 Items for Maximum Product Progress

**Priority Order (by impact/time ratio):**

1. **Token Counting & Threshold Logic** (M2.1/M3.1)
   - **Impact:** High — Prevents context window overflow errors when users select many threads
   - **Time:** M (≤2 hrs)
   - **Risk:** Medium — Must correctly estimate tokens and handle edge cases (no summaries available, all threads exceed threshold)
   - **Implementation:** Add `estimateTokens(text: string): number` helper (~4 chars/token), add `truncateThreadsForContext(threads, maxTokens)` function that replaces oldest threads with summaries when threshold exceeded, integrate into `generatePageDraftFromThreads()`

2. **Verify Summary Trigger Uses Total Messages** ✅ Already Fixed
   - **Status:** Implemented correctly (uses `allMessages.length >= 3`, not user-only)
   - **Evidence:** `app/api/threads/[threadId]/messages/route.ts:256` checks `allMessages.length >= 3`

3. **Verify Revise Endpoint Temp Guard** ✅ Already Fixed
   - **Status:** Implemented correctly (explicit guard for `artifactId === 'temp'`)
   - **Evidence:** `app/api/artifacts/[artifactId]/revise/route.ts:21-26` has explicit guard

4. **Verify Client-Side Revert Functionality** ✅ Already Implemented
   - **Status:** Implemented correctly (stores `previousPageDraft`, has `handleRevertPreview()`)
   - **Evidence:** `app/artifacts/new/page.tsx:105, 367, 392-400` implements revert

5. **Verify SourceThreadIds Storage** ✅ Already Implemented
   - **Status:** Implemented correctly (stored when Page created)
   - **Evidence:** `app/artifacts/new/page.tsx:540` includes `sourceThreadIds` in commit, `lib/artifacts.ts:174` stores it

---

## 4. Risks / Sharp Edges

### Risk 1: Token Counting Missing — Context Window Overflow
- **Severity:** Medium-High
- **Evidence:** 
  - `lib/page-draft.ts:12-58` sends all thread messages without token counting
  - `lib/ai/openai.ts:322-419` receives full messages array without truncation
  - Spec requires: "If estimated tokens > 80% of context window (102,400 tokens), use summaries instead of full messages"
- **Impact:** Users selecting many threads (>25-30 threads with long messages) may hit context window limits, causing LLM errors or incomplete previews
- **Mitigation:** Implement token counting + threshold logic (M2.1/M3.1)

### Risk 2: Summary Trigger Condition Mismatch (RESOLVED)
- **Severity:** Low (Fixed)
- **Evidence:** 
  - `app/api/threads/[threadId]/messages/route.ts:256` correctly uses `allMessages.length >= 3`
  - `lib/jobs/summarize-thread.ts:26` correctly checks `messages.length < 3` (total messages)
- **Status:** ✅ Fixed in recent patches

### Risk 3: Revise Endpoint Temp Ambiguity (RESOLVED)
- **Severity:** Low (Fixed)
- **Evidence:** 
  - `app/api/artifacts/[artifactId]/revise/route.ts:21-26` has explicit guard: `if (artifactId === 'temp' && !draft) return 400`
- **Status:** ✅ Fixed in recent patches

### Risk 4: Embedding Job Trigger Chain
- **Severity:** Low
- **Evidence:** 
  - `lib/jobs/job-queue.ts:29` triggers `embedThread()` after summary succeeds
  - `lib/jobs/embed-thread.ts:13-58` gracefully handles missing API key
- **Status:** ✅ Correctly implemented (chained after summary, graceful degradation)

### Risk 5: Suggestion Algorithm Rotation/Filtering
- **Severity:** Low
- **Evidence:** 
  - `lib/thread-bundles.ts:314-337` implements hourly shuffle and near-identical filtering
  - Algorithm returns up to 5 bundles with all required fields (`label`, `description`, `defaultPrompt`, `topicChip`)
- **Status:** ✅ Correctly implemented

---

## 5. Implementation Verification Summary

### ✅ Fully Implemented Features

1. **Thread Model Updates**
   - `summary?: string` field added to Thread interface (`lib/threads.ts:14`)
   - `embedding?: number[]` field added to Thread interface (`lib/threads.ts:15`)
   - Zod schemas updated (`lib/threads.ts:39-51`)

2. **Artifact/Page Model Updates**
   - `sourceThreadIds?: string[]` field added to Artifact interface (`lib/artifacts.ts:15`)
   - `embedding?: number[]` field added to Artifact interface (`lib/artifacts.ts:16`)
   - Zod schemas updated (`lib/artifacts.ts:81`)
   - `createArtifact()` stores `sourceThreadIds` (`lib/artifacts.ts:174`)

3. **Background Job System**
   - `summarize-thread` job implemented (`lib/jobs/summarize-thread.ts`)
   - `embed-thread` job implemented (`lib/jobs/embed-thread.ts`)
   - Debouncing implemented (`lib/jobs/job-queue.ts:16-41`)
   - Exponential backoff retry logic (`lib/jobs/summarize-thread.ts:40-72`)
   - Trigger condition: 3+ total messages (`app/api/threads/[threadId]/messages/route.ts:256`)

4. **Dashboard Suggestions**
   - Algorithm returns 5 bundles (`lib/thread-bundles.ts:24`)
   - All required fields: `id`, `label`, `description`, `defaultPrompt`, `preselectedThreadIds`, `topicChip` (`lib/thread-bundles.ts:3-12`)
   - Uses summaries/embeddings when available (`lib/thread-bundles.ts:112-136`)
   - Rotation/shuffle implemented (`lib/thread-bundles.ts:314-321`)
   - Near-identical filtering implemented (`lib/thread-bundles.ts:323-337`)

5. **Page Revision Endpoint**
   - `POST /api/artifacts/[artifactId]/revise` implemented (`app/api/artifacts/[artifactId]/revise/route.ts`)
   - `revisePageDraft()` function implemented (`lib/page-draft.ts:65-126`)
   - Structure preservation logic (`lib/page-draft.ts:72-77`)
   - Temp guard implemented (`app/api/artifacts/[artifactId]/revise/route.ts:21-26`)

6. **Client-Side Revert**
   - `previousPageDraft` state (`app/artifacts/new/page.tsx:105`)
   - `handleRevertPreview()` function (`app/artifacts/new/page.tsx:392-400`)
   - UI button for revert (`app/artifacts/new/page.tsx:1164-1170`)

### ⚠️ Partially Implemented Features

1. **Token Counting & Threshold Logic**
   - **Status:** Missing
   - **Gap:** No token estimation or truncation logic in `generatePageDraftFromThreads()`
   - **Impact:** May cause context window overflow with many threads

---

## 6. Spec Compliance Summary

| Spec Requirement | Status | Evidence |
|------------------|--------|----------|
| Thread `summary` field | ✅ | `lib/threads.ts:14` |
| Thread `embedding` field | ✅ | `lib/threads.ts:15` |
| Artifact `sourceThreadIds` field | ✅ | `lib/artifacts.ts:15` |
| Summary job (3+ messages, debounced) | ✅ | `lib/jobs/summarize-thread.ts`, `lib/jobs/job-queue.ts` |
| Embedding job (after summary) | ✅ | `lib/jobs/embed-thread.ts`, `lib/jobs/job-queue.ts:29` |
| Suggestion algorithm (5 bundles, all fields) | ✅ | `lib/thread-bundles.ts` |
| Page revision endpoint | ✅ | `app/api/artifacts/[artifactId]/revise/route.ts` |
| Client-side revert | ✅ | `app/artifacts/new/page.tsx:392-400` |
| Token counting/threshold | ❌ | Missing in `lib/page-draft.ts` |

---

## 7. Recommendations

**Immediate Priority:**
1. Implement token counting & threshold logic (M2.1/M3.1) to prevent context window overflow

**Future Enhancements (Post-MVP):**
- Token usage logging (optional per spec)
- Job status endpoints (optional per spec)
- Manual job retry endpoints (optional per spec)

---

**End of Audit**
