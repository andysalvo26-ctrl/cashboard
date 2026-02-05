# Product Canon Index

Index of product-level canonical documentation. These documents describe what Threadline is, how it works, and why it works that way.

## Documents

1. **[01_PRODUCT_CANON.md](./01_PRODUCT_CANON.md)**
   - What Threadline is at a product level
   - Problem it solves, what it doesn't do, differentiation from competitors
   - One concrete user story that works today

2. **[02_CORE_INVARIANTS.md](./02_CORE_INVARIANTS.md)**
   - Non-negotiable rules enforced by the system
   - Preview ≠ Commit, Explicit Context Only, Thread ↔ Page boundaries
   - What each invariant protects, where enforced, what breaks if violated

3. **[03_MENTAL_MODEL.md](./03_MENTAL_MODEL.md)**
   - Correct way to think about the system
   - What a Thread really is, what a Page really is
   - What Chat is allowed to do vs not do, what the system is intentionally dumb about

4. **[04_USER_FLOWS.md](./04_USER_FLOWS.md)**
   - Real end-to-end user flows that work today
   - Flow A (standalone chat), Flow B (chat with Pages), Flow C (Page creation)
   - Attach/detach behavior, failure states

5. **[05_SYSTEM_BOUNDARIES.md](./05_SYSTEM_BOUNDARIES.md)**
   - Explicit limits of the system
   - What intelligence is allowed to do, where automation stops
   - Where the user must act, what is never inferred

6. **[06_ARCHITECTURE_REALITY.md](./06_ARCHITECTURE_REALITY.md)**
   - What the system actually runs on
   - File-based JSON storage, atomic writes, mutex, Next.js App Router
   - No database, no auth, API routes

7. **[07_DEBTS_TRADEOFFS.md](./07_DEBTS_TRADEOFFS.md)**
   - Intentional and accidental compromises
   - Security shortcuts, scalability limits, performance bottlenecks
   - Why these were likely accepted

8. **[08_DESIGN_PHILOSOPHY.md](./08_DESIGN_PHILOSOPHY.md)**
   - Implicit philosophy proven by the code
   - What the system optimizes for, what it consistently avoids
   - What mistakes it is trying not to repeat

9. **[09_REBUILD_READINESS.md](./09_REBUILD_READINESS.md)**
   - If rebuilding from scratch: what must be preserved, what could change
   - Questions to answer before coding
   - Minimal viable rebuild strategy

## Read Order

### First-Time Understanding
1. Start with **01_PRODUCT_CANON.md** to understand what Threadline is
2. Read **02_CORE_INVARIANTS.md** to understand the rules
3. Read **03_MENTAL_MODEL.md** to understand how to think about it
4. Read **04_USER_FLOWS.md** to see how it works in practice

### Deep Dive
5. Read **05_SYSTEM_BOUNDARIES.md** to understand limits
6. Read **06_ARCHITECTURE_REALITY.md** to understand implementation
7. Read **07_DEBTS_TRADEOFFS.md** to understand tradeoffs
8. Read **08_DESIGN_PHILOSOPHY.md** to understand why

### Rebuilding
9. Read **09_REBUILD_READINESS.md** for rebuild guidance

## When to Reference

**"What is Threadline?"** → 01_PRODUCT_CANON.md

**"What are the rules?"** → 02_CORE_INVARIANTS.md

**"How should I think about it?"** → 03_MENTAL_MODEL.md

**"How do users use it?"** → 04_USER_FLOWS.md

**"What are the limits?"** → 05_SYSTEM_BOUNDARIES.md

**"How is it built?"** → 06_ARCHITECTURE_REALITY.md

**"What are the tradeoffs?"** → 07_DEBTS_TRADEOFFS.md

**"What is the philosophy?"** → 08_DESIGN_PHILOSOPHY.md

**"How do I rebuild it?"** → 09_REBUILD_READINESS.md
