# DESIGN_PHILOSOPHY_EVIDENCE.md

Extract the implicit philosophy proven by the code. Cite concrete behaviors, not words.

## What the System Is Optimizing For

### User Agency

**Evidence**:
- `app/api/artifacts/preview/route.ts`: Preview generation does not persist. User must explicitly commit.
- `app/artifacts/new/page.tsx`: User must select sections before commit. Unselected sections discarded.
- `app/api/artifacts/route.ts`: Validates at least one section selected. Empty commits rejected.

**Concrete behavior**: Every commit requires explicit user action. No auto-commit.

### Transparency

**Evidence**:
- `app/api/threads/[threadId]/messages/route.ts`: System prompt includes Page titles: "The user has attached {N} Page(s) as trusted context: {titles}"
- `app/threads/[threadId]/page.tsx`: Attached Pages displayed as chips before sending message
- `app/components/prompt-input.tsx`: Attached Pages shown as chips with remove button

**Concrete behavior**: User always knows what context LLM is using. No hidden context.

### Provenance Preservation

**Evidence**:
- `lib/artifacts.ts`: `BlockCitation` requires `threadId` and `messageId`. No uncited content allowed (legacy format).
- `lib/ai/openai.ts`: `PageDraft` includes `sources` array with thread/message references
- `app/api/artifacts/route.ts`: Validates all proposals have `sourceThreadId`. Rejects uncited content.

**Concrete behavior**: Every committed item links back to source thread/message. Provenance is non-negotiable.

### Data Integrity

**Evidence**:
- `lib/safe-fs.ts`: Atomic writes (temp file + rename). Prevents corruption from partial writes.
- `lib/safe-fs.ts`: Mutex prevents concurrent writes. Prevents race conditions.
- `lib/safe-fs.ts`: Zod validation on read. Corrupted files moved to `.corrupt.{timestamp}`.

**Concrete behavior**: System prioritizes data safety over performance. Writes are serialized and validated.

## What It Consistently Avoids

### Silent Automation

**Evidence**:
- No code exists that auto-creates Pages from chat activity
- No code exists that auto-attaches Pages to Threads
- No code exists that auto-selects threads for synthesis
- `app/api/artifacts/preview/route.ts`: Preview requires explicit `POST` request. Never auto-generated.

**Concrete behavior**: Every automation requires explicit user trigger. No background processes.

### Hidden Context

**Evidence**:
- `app/api/threads/[threadId]/messages/route.ts`: `buildPageContext()` only includes `attachedPageIds`. No other context.
- `app/api/threads/[threadId]/messages/route.ts`: If no Pages attached, system context is empty string.
- No code exists that includes context from other threads or unrelated Pages.

**Concrete behavior**: Context is explicit and visible. No inference or hidden inclusion.

### Content Rewriting

**Evidence**:
- `lib/threads.ts`: Thread messages are never modified after creation. Only appended.
- `lib/artifacts.ts`: Committed Page content is never modified by AI. Only user can edit.
- `app/api/title-suggestion/route.ts`: Title suggestion is separate from commit. User can override.

**Concrete behavior**: Raw evidence remains raw. Committed content is user-authorized and immutable by AI.

### False Confidence

**Evidence**:
- `app/artifacts/new/page.tsx`: Preview shows all sections. User must select which to commit.
- `app/components/commit-drawer.tsx`: Shows selected sections count. User reviews before commit.
- `app/api/artifacts/route.ts`: Validates selection. Empty commits rejected.

**Concrete behavior**: System never implies content is committed when it's not. Preview and commit are distinct.

## What Mistakes It Is Trying Not to Repeat

### Auto-Summarization (NotionLM Mistake)

**Evidence**:
- `lib/threads.ts`: Threads are never summarized or rewritten. Messages preserved as-is.
- `app/api/threads/[threadId]/messages/route.ts`: Full conversation history sent to LLM (last 20 messages). Not summarized.
- No code exists that summarizes threads or collapses messages.

**Concrete behavior**: Raw threads remain raw. No lossy compression or summarization.

**Mistake avoided**: NotebookLM auto-summarizes documents, losing detail and provenance. Threadline preserves everything.

### Collapsed Context (ChatGPT Mistake)

**Evidence**:
- `app/api/threads/[threadId]/messages/route.ts`: Each thread is independent. No cross-thread context unless Pages attached.
- `app/threads/[threadId]/page.tsx`: Thread view shows only this thread's messages. No other threads visible.
- No code exists that includes context from other threads automatically.

**Concrete behavior**: Threads are isolated by default. Context is explicit and opt-in.

**Mistake avoided**: ChatGPT collapses all context into one conversation, losing thread boundaries. Threadline preserves boundaries.

### Silent Synthesis (AI Writing Tools Mistake)

**Evidence**:
- `app/api/artifacts/preview/route.ts`: Preview generation is separate endpoint. Does not persist.
- `app/artifacts/new/page.tsx`: User must click "Create Page" to commit. Preview is ephemeral.
- `app/api/artifacts/route.ts`: Commit requires explicit `POST` with selected sections.

**Concrete behavior**: Synthesis is explicit and user-authorized. No silent commits.

**Mistake avoided**: Many AI writing tools auto-commit generated content, removing user control. Threadline requires explicit authorization.

### Hidden Inference (RAG Systems Mistake)

**Evidence**:
- `app/api/threads/[threadId]/messages/route.ts`: Context built only from `attachedPageIds`. No similarity search or embedding lookup.
- No code exists that uses embeddings or vector search to find relevant content.
- No code exists that infers which Pages are relevant to a Thread.

**Concrete behavior**: Relevance is explicit user decision. No hidden inference.

**Mistake avoided**: Many RAG systems use embeddings to find "relevant" content, but relevance is subjective and often wrong. Threadline requires explicit selection.

## The Core Constraint

**Constraint**: AI proposes. Human commits.

**Evidence throughout codebase**:
- Preview generation (AI proposes) → Commit (human authorizes)
- Title suggestion (AI proposes) → User edits (human overrides)
- Chat response (AI proposes) → User reviews (human accepts/rejects)

**Why this constraint exists**: Preserves user agency. Prevents AI from making decisions users didn't authorize.

**What it enables**: Users can review, edit, and reject AI proposals before committing. No surprises.

## The Explicit Context Rule

**Rule**: Context must be explicit and visible.

**Evidence**:
- Attached Pages shown as chips
- System prompt includes Page titles
- No hidden context from other threads or Pages

**Why this rule exists**: Transparency. Users must know what context LLM is using.

**What it enables**: Users can debug LLM responses, understand why LLM said what it said, and control context precisely.

## The Provenance Requirement

**Requirement**: Every committed item must link back to source.

**Evidence**:
- `BlockCitation` requires `threadId` and `messageId`
- `PageDraft.sources` array preserves thread/message references
- Validation rejects uncited content (legacy format)

**Why this requirement exists**: Accountability. Users must be able to trace committed content back to source.

**What it enables**: Users can verify claims, check sources, and understand where content came from.
