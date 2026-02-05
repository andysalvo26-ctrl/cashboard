# Threadline Canonical Documentation Index

Complete index of all 20 canonical documentation documents. This documentation pack provides a deep, accurate mental model of Threadline as it exists today, enabling product reasoning, system redesign, and rebuilds without re-reading the original code.

## Purpose

This canon pack serves as a translation layer between natural-language product reasoning and concrete implementation. When uploaded to ChatGPT, it enables the model to:
- Reason about product decisions at the invariant level
- Propose rebuild plans grounded in real-world code patterns
- Suggest changes without hallucinating architecture
- Speak fluently about Threadline as both a product and a system

## How to Use with ChatGPT

### Upload Strategy

**Option 1: Upload both folders**
- Upload `docs/canon/product/` (9 documents)
- Upload `docs/canon/code/` (11 documents)
- Upload `docs/canon/INDEX.md` (this file)

**Option 2: Upload zip**
- Zip `docs/canon/` directory
- Upload zip file
- ChatGPT can extract and navigate

### Usage Patterns

**For product reasoning**: Start with product docs (01-09), consult code docs (01-11) for implementation details.

**For code implementation**: Start with code docs (01-11), consult product docs (01-09) for invariant context.

**For rebuilding**: Start with `product/09_REBUILD_READINESS.md` and `code/11_REBUILD_TRANSLATION.md`, reference invariant docs for what must be preserved.

## Quick Reference Table

| Question You Have | Read This |
|-------------------|-----------|
| What is Threadline? | [product/01_PRODUCT_CANON.md](./product/01_PRODUCT_CANON.md) |
| What rules are enforced? | [product/02_CORE_INVARIANTS.md](./product/02_CORE_INVARIANTS.md) + [code/11_REBUILD_TRANSLATION.md](./code/11_REBUILD_TRANSLATION.md) |
| How should I think about it? | [product/03_MENTAL_MODEL.md](./product/03_MENTAL_MODEL.md) |
| What flows exist? | [product/04_USER_FLOWS.md](./product/04_USER_FLOWS.md) |
| What are the limits? | [product/05_SYSTEM_BOUNDARIES.md](./product/05_SYSTEM_BOUNDARIES.md) |
| How is it built? | [product/06_ARCHITECTURE_REALITY.md](./product/06_ARCHITECTURE_REALITY.md) |
| What are the tradeoffs? | [product/07_DEBTS_TRADEOFFS.md](./product/07_DEBTS_TRADEOFFS.md) |
| What is the philosophy? | [product/08_DESIGN_PHILOSOPHY.md](./product/08_DESIGN_PHILOSOPHY.md) |
| How do I rebuild it? | [product/09_REBUILD_READINESS.md](./product/09_REBUILD_READINESS.md) |
| How does it boot? | [code/01_ENTRYPOINTS.md](./code/01_ENTRYPOINTS.md) |
| How does navigation work? | [code/02_ROUTING_NAVIGATION.md](./code/02_ROUTING_NAVIGATION.md) |
| Where is state? | [code/03_STATE_OWNERSHIP.md](./code/03_STATE_OWNERSHIP.md) |
| How do threads work? | [code/04_THREADS_MESSAGES_PATH.md](./code/04_THREADS_MESSAGES_PATH.md) |
| How do pages work? | [code/05_PAGES_ARTIFACTS_PATH.md](./code/05_PAGES_ARTIFACTS_PATH.md) |
| Where is the LLM? | [code/06_LLM_INTEGRATION.md](./code/06_LLM_INTEGRATION.md) |
| How does it fail? | [code/07_ERROR_HANDLING.md](./code/07_ERROR_HANDLING.md) |
| What is performance like? | [code/08_PERFORMANCE.md](./code/08_PERFORMANCE.md) |
| How testable is it? | [code/09_TESTABILITY_OBSERVABILITY.md](./code/09_TESTABILITY_OBSERVABILITY.md) |
| What patterns are used? | [code/10_PATTERNS.md](./code/10_PATTERNS.md) |
| How do I translate requirements? | [code/11_REBUILD_TRANSLATION.md](./code/11_REBUILD_TRANSLATION.md) |

## Minimum Upload Set

If limited to fewer documents, these 8 carry the most context:

1. **[product/01_PRODUCT_CANON.md](./product/01_PRODUCT_CANON.md)** - What Threadline is
2. **[product/02_CORE_INVARIANTS.md](./product/02_CORE_INVARIANTS.md)** - The rules
3. **[product/03_MENTAL_MODEL.md](./product/03_MENTAL_MODEL.md)** - How to think about it
4. **[product/04_USER_FLOWS.md](./product/04_USER_FLOWS.md)** - How it works
5. **[code/03_STATE_OWNERSHIP.md](./code/03_STATE_OWNERSHIP.md)** - Where state lives
6. **[code/04_THREADS_MESSAGES_PATH.md](./code/04_THREADS_MESSAGES_PATH.md)** - Thread lifecycle
7. **[code/05_PAGES_ARTIFACTS_PATH.md](./code/05_PAGES_ARTIFACTS_PATH.md)** - Page lifecycle
8. **[code/11_REBUILD_TRANSLATION.md](./code/11_REBUILD_TRANSLATION.md)** - Invariant → code mapping

## Document Structure

### Product Canon (9 documents)

Located in `product/` directory. Describes what Threadline is, how it works, and why it works that way.

See [product/INDEX.md](./product/INDEX.md) for detailed index.

### Code Canon (11 documents)

Located in `code/` directory. Describes how the product canon is realized in code.

See [code/INDEX.md](./code/INDEX.md) for detailed index.

**Note**: Code canon has 11 documents (exceeds 10 max). Document 11 (`REBUILD_TRANSLATION.md`) is the bridge document and is essential for understanding how product invariants map to code mechanisms.

## Document Dependencies

**Product Canon → Code Canon**:
- `product/02_CORE_INVARIANTS.md` → `code/11_REBUILD_TRANSLATION.md` maps invariants to code
- `product/04_USER_FLOWS.md` → `code/04_THREADS_MESSAGES_PATH.md` and `code/05_PAGES_ARTIFACTS_PATH.md` show code paths
- `product/06_ARCHITECTURE_REALITY.md` → `code/03_STATE_OWNERSHIP.md` shows where state lives

**Code Canon → Product Canon**:
- `code/06_LLM_INTEGRATION.md` → `product/05_SYSTEM_BOUNDARIES.md` shows what intelligence is allowed to do
- `code/07_ERROR_HANDLING.md` → `product/04_USER_FLOWS.md` shows failure states
- `code/10_PATTERNS.md` → `product/02_CORE_INVARIANTS.md` shows how invariants are enforced

## Usage Scenarios

### Scenario 1: Understanding Threadline
1. Read `product/01_PRODUCT_CANON.md`
2. Read `product/03_MENTAL_MODEL.md`
3. Read `product/04_USER_FLOWS.md`

### Scenario 2: Debugging an Issue
1. Read `code/01_ENTRYPOINTS.md` - "If the app doesn't load, check here first"
2. Read `code/07_ERROR_HANDLING.md` - Failure modes
3. Read `code/06_LLM_INTEGRATION.md` - If LLM-related

### Scenario 3: Adding a Feature
1. Read `product/05_SYSTEM_BOUNDARIES.md` - What is allowed vs not allowed
2. Read `code/11_REBUILD_TRANSLATION.md` - How to translate requirements to code
3. Read `code/10_PATTERNS.md` - Patterns to follow

### Scenario 4: Rebuilding Threadline
1. Read `product/09_REBUILD_READINESS.md` - What must be preserved
2. Read `code/11_REBUILD_TRANSLATION.md` - Invariant → code mapping
3. Reference `product/02_CORE_INVARIANTS.md` and code path docs for what must be preserved

## File Organization

```
docs/canon/
├── INDEX.md (this file)
├── product/
│   ├── INDEX.md
│   ├── 01_PRODUCT_CANON.md
│   ├── 02_CORE_INVARIANTS.md
│   ├── 03_MENTAL_MODEL.md
│   ├── 04_USER_FLOWS.md
│   ├── 05_SYSTEM_BOUNDARIES.md
│   ├── 06_ARCHITECTURE_REALITY.md
│   ├── 07_DEBTS_TRADEOFFS.md
│   ├── 08_DESIGN_PHILOSOPHY.md
│   └── 09_REBUILD_READINESS.md
└── code/
    ├── INDEX.md
    ├── 01_ENTRYPOINTS.md
    ├── 02_ROUTING_NAVIGATION.md
    ├── 03_STATE_OWNERSHIP.md
    ├── 04_THREADS_MESSAGES_PATH.md
    ├── 05_PAGES_ARTIFACTS_PATH.md
    ├── 06_LLM_INTEGRATION.md
    ├── 07_ERROR_HANDLING.md
    ├── 08_PERFORMANCE.md
    ├── 09_TESTABILITY_OBSERVABILITY.md
    ├── 10_PATTERNS.md
    └── 11_REBUILD_TRANSLATION.md
```
