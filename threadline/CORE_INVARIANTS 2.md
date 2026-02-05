# CORE_INVARIANTS.md

Non-negotiable rules enforced by the system. These invariants are checked in code and must not be violated.

## Preview ≠ Commit

**What it protects**: User agency. Previews are AI proposals that can be discarded. Commits are user-authorized persistence.

**Where it is enforced**:
- `app/api/artifacts/preview/route.ts`: Generates previews but does not persist them
- `app/api/artifacts/route.ts`: Only persists when `POST` is called with selected sections/blocks
- `app/artifacts/new/page.tsx`: Preview state (`pageDraft`, `blocks`, `proposals`) is separate from commit state

**What would break if violated**: Users could lose control over what gets persisted. AI could auto-commit unwanted content.

## Explicit Context Only

**What it protects**: Transparency. Users must know what context is being used in chat.

**Where it is enforced**:
- `app/api/threads/[threadId]/messages/route.ts`: `buildPageContext()` only includes attached Pages (Flow B). If no Pages attached, system context is empty (Flow A).
- `app/threads/[threadId]/page.tsx`: Attached Pages are displayed as chips before sending messages
- `app/components/prompt-input.tsx`: Pages can be attached via drag-drop or menu, shown as chips

**What would break if violated**: Users would not know what context the LLM is using, breaking trust and making debugging impossible.

## Thread ↔ Page Boundaries

**What it protects**: Clear separation between raw evidence (Threads) and committed thinking (Pages).

**Where it is enforced**:
- `lib/threads.ts`: Threads store `attachedPageIds` but never modify Page content
- `lib/artifacts.ts`: Pages store `pageDraft` or `blocks` but never modify Thread messages
- `app/api/threads/[threadId]/messages/route.ts`: When building context from Pages, reads Page content but never writes back to Threads

**What would break if violated**: Threads and Pages would become entangled, losing the evidence/artifact distinction.

## All Content Must Be Cited (Legacy Format)

**What it protects**: Provenance. Every committed item must link back to a source thread.

**Where it is enforced**:
- `app/api/artifacts/route.ts` (lines 54-60): Validates all blocks have citations except headings
- `app/api/artifacts/route.ts` (lines 97-103): Rejects user notes without citations
- `app/api/artifacts/route.ts` (lines 125-130): Validates all proposals have `sourceThreadId`

**What would break if violated**: Pages would contain uncited content, breaking provenance tracking.

**Note**: New doc format (`pageDraft`) does not enforce citation at block level—citations are preserved at the Page level via `sources` array. This is an intentional design evolution.

## User Notes Are First-Class (New Format)

**What it protects**: User agency. Users can add their own notes alongside AI proposals.

**Where it is enforced**:
- `app/artifacts/new/page.tsx`: User notes are stored in `userNotes` state
- `lib/artifacts.ts`: `NoteItem` type has `sourceThreadId: null` and `sourceMessageId: null`
- New doc format allows user-authored content without requiring citations

**What would break if violated**: Users would be forced to only use AI-generated content, reducing agency.

## No Silent Synthesis

**What it protects**: User control. AI never synthesizes or commits without explicit user action.

**Where it is enforced**:
- `app/api/artifacts/preview/route.ts`: Preview generation requires explicit `POST` request
- `app/api/artifacts/route.ts`: Commit requires explicit `POST` with selected sections/blocks
- `app/artifacts/new/page.tsx`: User must click "Create Page" button to commit

**What would break if violated**: AI would make decisions users didn't authorize, breaking the core product promise.
