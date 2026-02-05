# Decision 001: Settings as Modal, Not Page

**Date:** 2026-01-30  
**Status:** ACCEPTED  
**Context:** V7.1 Implementation

---

## Decision

Settings functionality is implemented as a modal triggered from the left rail options menu, NOT as a separate `/settings` page.

---

## Rationale

1. **V7 Build Contract §1** states: "V7 has exactly four surfaces. No others are permitted."
2. The four allowed surfaces are: Chat, Selection, Preview, Source View
3. A `/settings` page would be a fifth surface, violating the contract
4. A modal is not a "surface" — it's a transient overlay on the Chat surface
5. The only settings action needed in MVP is "Clear Data"

---

## Implementation

- Options menu (···) button in left rail footer
- Modal appears on click with confirmation for Clear Data
- Uses `BRAND.copy.clearData*` strings
- Calls `/api/settings/reset` on confirm
- Redirects to `/` (which creates new thread) after clearing

---

## Alternatives Considered

| Alternative | Rejected Because |
|-------------|------------------|
| Keep `/settings` page | Violates V7 surface constraint |
| Dropdown menu only (no modal) | Destructive action needs confirmation |
| No settings at all | Users need ability to clear data |

---

## References

- V7 Build Contract: `specs/Threadline_V7_Build_Contract.md`
- Audit: `docs/audits/AUDIT_2026-01-30_2200.md`

---

**End of Decision**
