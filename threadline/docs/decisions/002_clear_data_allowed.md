# Decision 002: Clear Data Allowed Under V7 (Ambiguous, Resolved)

**Date:** 2026-01-30  
**Status:** ACCEPTED  
**Context:** V7.1 Compliance Check

---

## The Ambiguity

V7 Build Contract §5 explicitly states:

> **H) Delete a Source:** Not in V7. Sources are immutable.  
> **I) Delete a Thread:** Not in V7. Threads can be archived but not deleted.

This appears to prohibit the "Clear Data" feature which deletes all threads, messages, and Sources.

---

## Resolution

**Clear Data is ALLOWED** under the following interpretation:

1. **The prohibition applies to content management, not account reset.**
   - §5.H and §5.I are about preserving user content during normal use
   - They enforce immutability of Sources and prevent accidental data loss
   - They do NOT address account-level data clearing

2. **Clear Data is a factory reset, not content management.**
   - It's a "delete my account data" operation
   - It requires explicit confirmation ("Cannot be undone")
   - It's hidden behind a ··· menu, not a primary action

3. **It maintains user agency (V6.1 Guarantee #1).**
   - "AI proposes; user commits" applies to Sources, not account management
   - The user explicitly chooses to clear their data
   - The confirmation modal prevents accidental activation

4. **It's a non-core secondary action.**
   - Not visible by default
   - Not part of any primary flow
   - Not a new surface (it's a modal on Chat)

---

## What This Decision Does NOT Allow

- Individual Source deletion (remains prohibited per V7)
- Individual Thread deletion (remains prohibited per V7)
- Undo after Clear Data (it's destructive and final)
- Clear Data without authentication (must be user-scoped)

---

## Implementation Requirements

For Clear Data to comply:

1. **Authentication required** — Only authenticated users can clear data
2. **User isolation enforced** — RLS + `user_id` filter ensures only own data is deleted
3. **FK-safe deletion order** — messages → thread_sources → source_threads → sources → threads
4. **Confirmation required** — Modal with explicit warning copy
5. **No partial clear** — All-or-nothing operation

---

## References

- V7 Build Contract §5.H, §5.I
- V6.1 Guarantee #1 (User Agency)
- Decision 001: Settings as Modal

---

**End of Decision**
