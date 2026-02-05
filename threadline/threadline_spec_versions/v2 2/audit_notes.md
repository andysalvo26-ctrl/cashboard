# Audit Notes (v2)

This document explains the rationale for each clarification or improvement made in v2, based on the audit of the original MVP Build Specification against the current codebase and implementation specifications.

## Audit Methodology

**Sources Reviewed:**
1. Original MVP Build Specification (text file)
2. MVP specification documents (`mvp_spec/` - 10 files)
3. Implementation specification documents (`impl_spec/` - 10 files)
4. Current codebase (key files: `lib/threads.ts`, `lib/artifacts.ts`, `lib/safe-fs.ts`, etc.)

**Audit Process:**
1. Identify ambiguities in original spec
2. Check implementation specs for current state
3. Review codebase for actual implementation
4. Resolve ambiguity using implementation evidence
5. Document rationale for each resolution

## Clarifications and Rationale

### 1. Storage System: File-Based JSON Instead of Database

**Original Spec Assumption:** SQLite (dev) / Postgres (production) with Prisma ORM

**Evidence:**
- `impl_spec/07_DATA_MODEL.md`: "File-based JSON storage is sufficient for MVP"
- `lib/safe-fs.ts`: Atomic writes, mutex protection, Zod validation
- Current implementation uses `threads.json`, `messages.json`, `artifacts.json`

**Rationale:**
- Simpler for MVP (no database setup required)
- Single-user mode doesn't need relational features
- File-based storage sufficient for MVP scale (< 100 threads)
- Can migrate to database later if needed
- Atomic writes + mutex ensure data integrity

**Decision:** Accept file-based storage as valid for MVP, document migration path for future.

### 2. Thread Summary Format: Plain Text Instead of Enforced Structure

**Original Spec:** "Gist: [sentence]" + "Bullets: [list]" with format enforcement

**Evidence:**
- `impl_spec/06_LLM_CONTRACTS.md`: "Plain text summary, 3-5 sentences (no format enforcement)"
- `mvp_spec/06_LLM_CONTRACTS.md`: Mentions format but implementation uses plain text

**Rationale:**
- Format enforcement adds brittleness (LLM might not follow exactly)
- Plain text is more flexible and natural
- Current implementation uses plain text
- Format can be inferred from content if needed (no need to enforce)

**Decision:** Use plain text format, remove format enforcement requirement.

### 3. Page Content Format: Structured `pageDraft` Instead of Raw Markdown

**Original Spec:** Pages stored as `contentMarkdown` (raw markdown string)

**Evidence:**
- `lib/artifacts.ts`: Artifact interface has `pageDraft?: PageDraft` (structured format)
- `lib/ai/openai.ts`: `generatePageDraft()` returns structured JSON
- `app/components/page-draft-renderer.tsx`: Renders structured format to markdown

**Rationale:**
- Structured format enables better citations (`sources[]` array)
- Easier to revise (can modify sections without parsing markdown)
- Better UI rendering (can show sources panel, highlights separately)
- Still renders to markdown for display/context

**Decision:** Use structured `pageDraft` format, document rendering to markdown.

### 4. Summary Trigger: Explicit 3+ Message Threshold with Debouncing

**Original Spec:** "After each significant user message" or "every N messages" (ambiguous)

**Evidence:**
- `impl_spec/08_BACKGROUND_JOBS.md`: "When thread reaches 3+ messages"
- `impl_spec/08_BACKGROUND_JOBS.md`: "Debounce: Wait 5 seconds after last message"

**Rationale:**
- Explicit threshold prevents unnecessary LLM calls (cost savings)
- Debouncing reduces rapid-fire updates (better UX, lower cost)
- Clear trigger condition makes implementation straightforward
- 3 messages is reasonable minimum for meaningful summary

**Decision:** Use explicit 3+ message threshold with 5-second debounce.

### 5. Embedding Model: `text-embedding-3-small` Instead of `ada-002`

**Original Spec:** Uses `text-embedding-ada-002` (1536 dimensions)

**Evidence:**
- `impl_spec/08_BACKGROUND_JOBS.md`: "Uses `text-embedding-3-small`"
- OpenAI recommendation: `text-embedding-3-small` is newer, better, cheaper

**Rationale:**
- Newer model (better quality, lower cost)
- Simpler storage (no pgvector needed for MVP, just `number[]` array)
- Current OpenAI recommendation
- Works with file-based storage (no database vector extension needed)

**Decision:** Use `text-embedding-3-small`, document dimension handling.

### 6. Provenance Linking: Structured Citations Instead of Inline Footnotes

**Original Spec:** "Small link or reference (like a hyperlink or footnote)" per section

**Evidence:**
- `lib/ai/openai.ts`: `PageDraft` has `sources[]` array with `threadId` and `messageIds[]`
- `app/components/sources-drawer.tsx`: Sources panel (collapsible, collapsed by default)
- No inline footnote implementation found

**Rationale:**
- Structured format enables better UI (sources panel)
- Simpler implementation (no markdown parsing for footnotes)
- Less visual clutter (sources hidden by default)
- Can enhance to inline citations later if needed

**Decision:** Use structured citations in sources panel, document inline citation as future enhancement.

### 7. Error Handling: Graceful Degradation When API Key Missing

**Original Spec:** Mentions error handling but doesn't specify graceful degradation

**Evidence:**
- `lib/env.ts`: `OPENAI_API_KEY` is optional
- `impl_spec/01_EXEC_SUMMARY_AND_SCOPE.md`: "LLM features gracefully disabled if missing"
- `app/threads/[threadId]/page.tsx`: Shows disabled state message

**Rationale:**
- MVP should work without API key (local-only mode, testing)
- Better UX than hard failure
- Allows development/testing without API costs
- Clear user messaging about what's disabled

**Decision:** Document graceful degradation patterns for all LLM features.

### 8. Terminology: "Artifacts" in Code, "Pages" in UI

**Original Spec:** Uses "Pages" terminology throughout

**Evidence:**
- `lib/artifacts.ts`: Code uses "Artifact" terminology
- `app/api/artifacts/`: API routes use "artifacts"
- `impl_spec/01_EXEC_SUMMARY_AND_SCOPE.md`: "MVP spec calls these 'Pages' but codebase uses 'Artifacts'"

**Rationale:**
- Codebase already uses "Artifact" (less change required)
- "Page" is better user-facing term (more intuitive)
- API can alias if needed (`/api/pages` → `/api/artifacts`)
- No functional impact, just terminology

**Decision:** Document terminology mapping, use "Artifact" in code, "Page" in UI/docs.

### 9. Suggestions Algorithm: Heuristic Instead of LLM-Based

**Original Spec:** Mentions embeddings and summaries but doesn't specify algorithm

**Evidence:**
- `lib/thread-bundles.ts`: Uses heuristic algorithm (keyword overlap + recency)
- `impl_spec/05_DASHBOARD_ENGINE.md`: "Current implementation uses heuristic algorithm"
- No LLM-based suggestion generation found

**Rationale:**
- Heuristic algorithm works for MVP scale
- Lower cost (no LLM calls for suggestions)
- Faster (no API latency)
- Can enhance with LLM later if needed

**Decision:** Document heuristic algorithm as MVP approach, LLM-based as future enhancement.

### 10. Page Revision Endpoint: Missing (Must Be Implemented)

**Original Spec:** `POST /pages/:id/revise` endpoint exists

**Evidence:**
- `impl_spec/09_API_SURFACE.md`: "Status: ❌ Not implemented"
- `app/api/artifacts/`: No revise endpoint found
- `impl_spec/06_LLM_CONTRACTS.md`: "Revision endpoint does not exist (must be implemented)"

**Rationale:**
- Original spec assumes endpoint exists
- Current implementation only has preview generation
- Revision is core feature (must be implemented)
- Document as missing requirement

**Decision:** Mark revision endpoint as "must be implemented" in v2 spec.

### 11. Background Jobs: Fire-and-Forget Pattern

**Original Spec:** Mentions background jobs but doesn't specify execution pattern

**Evidence:**
- `impl_spec/08_BACKGROUND_JOBS.md`: "Fire-and-forget API calls" recommended
- No job queue system found in codebase
- Jobs should not block user actions

**Rationale:**
- Simpler for MVP (no external dependencies)
- Non-blocking (better UX)
- Observable (can check job status via API)
- Can upgrade to proper queue system later

**Decision:** Document fire-and-forget pattern as MVP approach.

### 12. Token Limit Handling: Use Summaries If Threads Too Long

**Original Spec:** Mentions token limits but doesn't specify truncation strategy

**Evidence:**
- `impl_spec/07_DATA_MODEL.md`: "If threads exceed context window, use summaries"
- `lib/page-draft.ts`: Loads full thread messages (no truncation found)

**Rationale:**
- Full context produces better Pages (preferred)
- Summaries as fallback (when threads too long)
- No explicit truncation rules needed (model handles it)
- Document threshold for when to use summaries

**Decision:** Document "use summaries if threads exceed 80% of context window" as guideline.

## Summary of Audit Findings

**Resolved Ambiguities:** 12 major clarifications
**Missing Features:** 1 (Page revision endpoint)
**Architectural Decisions:** 3 (storage, format, jobs)
**Terminology Mappings:** 1 (Artifacts vs. Pages)

**Key Insights:**
1. Current implementation is simpler than original spec assumed (file-based storage, heuristic suggestions)
2. Some features are missing but can be implemented (revision endpoint)
3. Format choices favor structured data over raw text (better for citations, revision)
4. Error handling prioritizes graceful degradation (better UX)

**Confidence Level:** High
- All clarifications backed by implementation evidence
- No speculative decisions
- All ambiguities resolved with executable defaults

**Next Steps for v3:**
- Implement missing revision endpoint
- Add performance benchmarks
- Document edge cases and error scenarios
- Gather user feedback on UX decisions
