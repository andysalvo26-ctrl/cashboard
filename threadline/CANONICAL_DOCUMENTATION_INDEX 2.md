# CANONICAL_DOCUMENTATION_INDEX.md

Complete index of all 20 canonical documentation documents. What question each one answers.

## Product Canon (Documents 1-9)

### 1. THREADLINE_PRODUCT_CANON.md
**Question**: What is Threadline at a product level?
**Answers**: Product definition, problem solved, what it doesn't do, differentiation from competitors, concrete user story.

### 2. CORE_INVARIANTS.md
**Question**: What are the non-negotiable rules enforced by the system?
**Answers**: Preview ≠ Commit, Explicit Context Only, Thread ↔ Page boundaries, citation requirements, user notes, no silent synthesis.

### 3. MENTAL_MODEL.md
**Question**: How should I think about Threads, Pages, and Chat?
**Answers**: What a Thread is (immutable chat history), what a Page is (committed thinking), what Chat can/cannot do, what the system is intentionally dumb about.

### 4. USER_FLOWS_CANONICAL.md
**Question**: What are the real end-to-end user flows that work today?
**Answers**: Flow A (standalone chat), Flow B (chat with Pages), Flow C (Page creation), attach/detach behavior, failure states.

### 5. SYSTEM_BOUNDARIES.md
**Question**: What are the explicit limits of the system?
**Answers**: What intelligence is allowed to do, where automation stops, where the user must act, what is never inferred.

### 6. ARCHITECTURE_REALITY.md
**Question**: What does the system actually run on?
**Answers**: File-based JSON storage, atomic writes, mutex, Next.js App Router, no database, no auth, API routes.

### 7. KNOWN_DEBTS_AND_TRADEOFFS.md
**Question**: What compromises were intentionally or accidentally accepted?
**Answers**: Security shortcuts (no auth), scalability limits (single-file storage), performance bottlenecks, why these were accepted.

### 8. DESIGN_PHILOSOPHY_EVIDENCE.md
**Question**: What is the implicit philosophy proven by the code?
**Answers**: Optimizes for user agency/transparency/provenance, avoids silent automation/hidden context/content rewriting, mistakes it avoids.

### 9. REBUILD_READINESS_SUMMARY.md
**Question**: If rebuilding from scratch, what must be preserved and what could change?
**Answers**: What must be preserved exactly (invariants, data model, API contracts), what could change (storage, framework, UI), questions to answer before coding.

## Code Canon (Documents 10-20)

### 10. CODEBASE_ENTRYPOINTS.md
**Question**: How does the system boot and where does execution start?
**Answers**: Next.js entry points (`app/layout.tsx`, `app/page.tsx`), config files (`next.config.ts`), environment variables (`lib/env.ts`), file system roots, API route entry points, boot sequence.

### 11. ROUTING_AND_NAVIGATION_MODEL.md
**Question**: How does movement through the app work?
**Answers**: App Router structure, client-side navigation (`useRouter`), redirect logic (`/app` → `/`), deep linking (query params), route parameters, navigation triggers.

### 12. STATE_OWNERSHIP_MODEL.md
**Question**: Where does state live and who owns it?
**Answers**: Server state (authoritative, in JSON files), client state (ephemeral, in React), derived state (sorted/filtered lists), optimistic updates, state synchronization, persistence.

### 13. THREADS_MESSAGES_CODE_PATH.md
**Question**: What is the full lifecycle of a thread and its messages?
**Answers**: Thread creation, message creation, storage format (`threads.json`, `messages.json`), ordering guarantees, rendering pipeline, mutations, invariants enforced vs assumed.

### 14. PAGES_ARTIFACTS_CODE_PATH.md
**Question**: How does the Page system work as code?
**Answers**: What a `PageDraft` is, how previews are generated, how commits are persisted, how Pages reference source threads, how Pages are attached to threads, preview vs committed state.

### 15. LLM_INTEGRATION_SURFACE.md
**Question**: Exactly where does intelligence enter the system?
**Answers**: Which routes invoke LLM (`POST /api/threads/.../messages`, `POST /api/artifacts/preview`), what inputs are passed, what outputs are expected, how errors are handled, what happens when API key is missing.

### 16. ERROR_HANDLING_AND_FAILURE_MODES.md
**Question**: How does the system fail today?
**Answers**: Runtime crashes (file system errors, JSON parse errors, missing API key), silent failures (race conditions, invalid IDs), graceful degradations (LLM unavailable, corrupted files), user-visible vs invisible failures.

### 17. PERFORMANCE_CHARACTERISTICS.md
**Question**: What are the observed performance properties?
**Answers**: Synchronous operations (file reads/writes, JSON parsing), rendering blockers (initial load, message rendering), streaming operations (chat streaming), scalability characteristics, bottlenecks.

### 18. TESTABILITY_AND_OBSERVABILITY.md
**Question**: How testable is the system actually?
**Answers**: Current testing approach (E2E with Playwright), what can be tested deterministically, what is hard to test (LLM, file system, time-dependent), what is coupled too tightly, what would need seams for rewrite.

### 19. IMPLEMENTATION_PATTERNS_USED.md
**Question**: What recurring code patterns are used?
**Answers**: Atomic write pattern, mutex pattern, safe read pattern, preview/commit separation, optimistic updates, guard clauses, context building, selection state, debounced search, auto-scroll, error toast, skeleton loading.

### 20. CODE_REBUILD_TRANSLATION_GUIDE.md
**Question**: How do I translate product invariants to code mechanisms?
**Answers**: Product invariant → code mechanism mapping, user action → function calls mapping, system boundary → file/module boundary mapping, translation examples.

## How to Use These Documents

### For Product Reasoning
**Start with**: Documents 1-9 (Product Canon)
**Then consult**: Documents 10-20 (Code Canon) for implementation details

### For Code Implementation
**Start with**: Documents 10-20 (Code Canon)
**Then consult**: Documents 1-9 (Product Canon) for invariant context

### For Rebuilding
**Start with**: Document 9 (REBUILD_READINESS_SUMMARY.md)
**Then consult**: Document 20 (CODE_REBUILD_TRANSLATION_GUIDE.md)
**Reference**: Documents 2 (CORE_INVARIANTS.md) and 12-14 (Code paths) for what must be preserved

### For Debugging
**Start with**: Document 10 (CODEBASE_ENTRYPOINTS.md) - "If the app doesn't load, check here first"
**Then consult**: Document 16 (ERROR_HANDLING_AND_FAILURE_MODES.md) for failure modes
**Reference**: Document 15 (LLM_INTEGRATION_SURFACE.md) for LLM issues

### For Adding Features
**Start with**: Document 5 (SYSTEM_BOUNDARIES.md) - What is allowed vs not allowed
**Then consult**: Document 20 (CODE_REBUILD_TRANSLATION_GUIDE.md) - How to translate requirements to code
**Reference**: Document 19 (IMPLEMENTATION_PATTERNS_USED.md) - Patterns to follow

## Document Dependencies

**Product Canon → Code Canon**:
- Document 2 (CORE_INVARIANTS.md) → Document 20 (CODE_REBUILD_TRANSLATION_GUIDE.md) maps invariants to code
- Document 4 (USER_FLOWS_CANONICAL.md) → Document 13 (THREADS_MESSAGES_CODE_PATH.md) and Document 14 (PAGES_ARTIFACTS_CODE_PATH.md) show code paths
- Document 6 (ARCHITECTURE_REALITY.md) → Document 12 (STATE_OWNERSHIP_MODEL.md) shows where state lives

**Code Canon → Product Canon**:
- Document 15 (LLM_INTEGRATION_SURFACE.md) → Document 5 (SYSTEM_BOUNDARIES.md) shows what intelligence is allowed to do
- Document 16 (ERROR_HANDLING_AND_FAILURE_MODES.md) → Document 4 (USER_FLOWS_CANONICAL.md) shows failure states
- Document 19 (IMPLEMENTATION_PATTERNS_USED.md) → Document 2 (CORE_INVARIANTS.md) shows how invariants are enforced

## Quick Reference

**"What is Threadline?"** → Document 1
**"What are the rules?"** → Document 2
**"How do I think about it?"** → Document 3
**"What flows exist?"** → Document 4
**"What are the limits?"** → Document 5
**"How is it built?"** → Document 6
**"What are the tradeoffs?"** → Document 7
**"What is the philosophy?"** → Document 8
**"How do I rebuild it?"** → Document 9
**"How does it boot?"** → Document 10
**"How does navigation work?"** → Document 11
**"Where is state?"** → Document 12
**"How do threads work?"** → Document 13
**"How do pages work?"** → Document 14
**"Where is the LLM?"** → Document 15
**"How does it fail?"** → Document 16
**"What is performance like?"** → Document 17
**"How testable is it?"** → Document 18
**"What patterns are used?"** → Document 19
**"How do I translate requirements?"** → Document 20
