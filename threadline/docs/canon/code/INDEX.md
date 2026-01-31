# Code Canon Index

Index of code-level canonical documentation. These documents describe how the product canon is realized in code, at a level that allows reasoning about implementation.

## Documents

1. **[01_ENTRYPOINTS.md](./01_ENTRYPOINTS.md)**
   - How the system boots and where execution starts
   - Next.js entry points, config files, environment setup
   - "If the app doesn't load, check here first"

2. **[02_ROUTING_NAVIGATION.md](./02_ROUTING_NAVIGATION.md)**
   - How movement through the app works
   - App Router structure, client-side navigation, redirects, deep linking

3. **[03_STATE_OWNERSHIP.md](./03_STATE_OWNERSHIP.md)**
   - Where state lives and who owns it
   - Server state vs client state, derived vs authoritative, persisted vs ephemeral
   - Optimistic updates and reconciliation

4. **[04_THREADS_MESSAGES_PATH.md](./04_THREADS_MESSAGES_PATH.md)**
   - Full lifecycle of a thread and its messages
   - Thread creation, message creation, storage format, ordering guarantees, rendering pipeline

5. **[05_PAGES_ARTIFACTS_PATH.md](./05_PAGES_ARTIFACTS_PATH.md)**
   - Page system as code
   - What a PageDraft is, how previews are generated, how commits are persisted
   - How Pages reference source threads, how Pages are attached to threads

6. **[06_LLM_INTEGRATION.md](./06_LLM_INTEGRATION.md)**
   - Exactly where intelligence enters the system
   - Which routes invoke LLM, what inputs are passed, what outputs are expected
   - How errors are handled, what happens when API key is missing

7. **[07_ERROR_HANDLING.md](./07_ERROR_HANDLING.md)**
   - How the system fails today
   - Runtime crashes, silent failures, graceful degradations
   - User-visible vs invisible failures

8. **[08_PERFORMANCE.md](./08_PERFORMANCE.md)**
   - Observed performance properties
   - What operations are synchronous, what blocks rendering, what is streamed
   - What scales poorly, where bottlenecks emerge

9. **[09_TESTABILITY_OBSERVABILITY.md](./09_TESTABILITY_OBSERVABILITY.md)**
   - How testable the system actually is
   - What can be tested deterministically, what is hard to test
   - What is coupled too tightly, what would need seams for rewrite

10. **[10_PATTERNS.md](./10_PATTERNS.md)**
    - Recurring code patterns used
    - Atomic write, mutex, safe read, preview/commit separation, optimistic updates, etc.

11. **[11_REBUILD_TRANSLATION.md](./11_REBUILD_TRANSLATION.md)**
    - Bridge document mapping product invariants to code mechanisms
    - User action → function calls, system boundary → file/module boundary

## Where to Start

### If Debugging
1. Start with **01_ENTRYPOINTS.md** - "If the app doesn't load, check here first"
2. Check **07_ERROR_HANDLING.md** for failure modes
3. Check **06_LLM_INTEGRATION.md** if LLM-related issues

### If Rebuilding
1. Start with **11_REBUILD_TRANSLATION.md** - maps invariants to mechanisms
2. Reference **04_THREADS_MESSAGES_PATH.md** and **05_PAGES_ARTIFACTS_PATH.md** for data flows
3. Reference **10_PATTERNS.md** for implementation patterns

### If Looking for Invariant Enforcement
1. Check **11_REBUILD_TRANSLATION.md** - maps invariants to code
2. Check **04_THREADS_MESSAGES_PATH.md** - shows where invariants are enforced
3. Check **05_PAGES_ARTIFACTS_PATH.md** - shows preview/commit separation

### If Understanding Data Flow
1. Read **03_STATE_OWNERSHIP.md** - where state lives
2. Read **04_THREADS_MESSAGES_PATH.md** - thread/message lifecycle
3. Read **05_PAGES_ARTIFACTS_PATH.md** - page lifecycle

### If Understanding Performance
1. Read **08_PERFORMANCE.md** - performance characteristics
2. Read **07_ERROR_HANDLING.md** - failure modes that affect performance
3. Read **03_STATE_OWNERSHIP.md** - state synchronization overhead

## Read Order

### First-Time Code Understanding
1. **01_ENTRYPOINTS.md** - How system boots
2. **02_ROUTING_NAVIGATION.md** - How navigation works
3. **03_STATE_OWNERSHIP.md** - Where state lives
4. **04_THREADS_MESSAGES_PATH.md** - Thread/message lifecycle
5. **05_PAGES_ARTIFACTS_PATH.md** - Page lifecycle

### Deep Dive
6. **06_LLM_INTEGRATION.md** - Where LLM is called
7. **07_ERROR_HANDLING.md** - How failures work
8. **08_PERFORMANCE.md** - Performance properties
9. **09_TESTABILITY_OBSERVABILITY.md** - Testability

### Patterns and Translation
10. **10_PATTERNS.md** - Implementation patterns
11. **11_REBUILD_TRANSLATION.md** - Invariant → code mapping
