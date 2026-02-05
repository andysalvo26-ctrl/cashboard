# SYSTEM_BOUNDARIES.md

Explicit limits of the system. This document is critical for understanding what the system will and will not do.

## What Intelligence Is Allowed to Do

### Generate Proposals (Not Commitments)

**Allowed**:
- Generate previews (`pageDraft`) from selected threads
- Suggest thread titles from first user message
- Suggest page titles from preview content
- Generate chat responses using context from attached Pages

**Boundary**: All proposals are ephemeral until user explicitly commits. Previews are not persisted.

### Provide Context (When Explicitly Attached)

**Allowed**:
- Include Page content in chat context when Pages are attached to Thread
- Build context string from committed Page content (sections, paragraphs, bullets, highlights)
- Instruct LLM to cite which Page(s) it references

**Boundary**: Context only includes explicitly attached Pages. No hidden context.

### Auto-Generate Titles (User Can Override)

**Allowed**:
- Auto-generate Thread title from first user message (heuristic: first 6-10 words)
- Auto-generate Page title from preview content (LLM-generated)
- Auto-suggest title when preview changes

**Boundary**: User can always override. Titles are suggestions, not requirements.

## Where Automation Stops

### No Auto-Commit

**Stops at**: Preview generation. System never commits previews without explicit user action.

**Enforced by**:
- `app/api/artifacts/preview/route.ts`: Only generates previews, does not persist
- `app/artifacts/new/page.tsx`: User must click "Create Page" button to commit
- `app/api/artifacts/route.ts`: Requires explicit `POST` with selected sections

### No Auto-Attachment

**Stops at**: Page selection. System never attaches Pages to Threads automatically.

**Enforced by**:
- `app/threads/[threadId]/page.tsx`: User must explicitly select Pages to attach
- `app/components/prompt-input.tsx`: User must drag-drop or click to attach
- `app/api/threads/[threadId]/route.ts`: `attachedPageIds` only updated via explicit `PATCH`

### No Auto-Synthesis

**Stops at**: Thread selection. System never automatically selects threads for synthesis.

**Enforced by**:
- `app/artifacts/new/page.tsx`: User must explicitly select threads
- `app/api/thread-bundles/route.ts`: Generates suggestions but does not auto-select
- Homepage shows thread bundles but requires user to click "Create Page"

### No Auto-Linking

**Stops at**: Explicit user action. System never links threads or Pages automatically.

**Enforced by**:
- No code exists that auto-links threads based on content similarity
- No code exists that auto-attaches Pages based on thread content
- All linking requires explicit user selection

## Where the User Must Act

### Thread Selection

**User must**: Explicitly select which threads to synthesize into a Page.

**System provides**: Thread list, thread bundles (suggestions), thread metadata (message count, snippets).

**System does not**: Auto-select threads, suggest threads based on content similarity, or create Pages automatically.

### Section Selection

**User must**: Explicitly select which sections from preview to commit.

**System provides**: Preview with all sections, checkboxes for selection, commit drawer for review.

**System does not**: Auto-select sections, commit all sections, or skip selection step.

### Page Attachment

**User must**: Explicitly attach Pages to Threads for context-aware chat.

**System provides**: Page list, drag-drop interface, attach button.

**System does not**: Auto-attach Pages based on content similarity, suggest attachments, or include hidden context.

### Commit Authorization

**User must**: Explicitly click "Create Page" button to commit preview to persistent storage.

**System provides**: Preview, selection UI, commit drawer, title editing.

**System does not**: Auto-commit previews, skip commit step, or commit without user action.

## What Is Never Inferred

### Thread Relationships

**Never inferred**:
- Which threads are related (based on content similarity, keywords, temporal proximity)
- Which threads should be combined into a Page
- Which threads reference the same topic

**Why**: Threads are independent evidence containers. Relationships are user decisions.

### Page Relevance

**Never inferred**:
- Which Pages are relevant to a Thread (based on content similarity)
- When to attach a Page to a Thread
- Which Pages should be suggested for attachment

**Why**: Relevance is subjective. Users must decide what context is relevant.

### Content Synthesis

**Never inferred**:
- How to combine threads into a Page (beyond user-provided intent)
- Which content from threads is important
- How to structure synthesized content

**Why**: Synthesis is a thinking process. System provides tools (previews) but does not make synthesis decisions.

### User Intent

**Never inferred**:
- What user wants to do with threads (create Page, attach Page, continue chat)
- What user wants to include in a Page (beyond selected sections)
- What user wants to discuss in chat (beyond explicit messages)

**Why**: Intent is explicit. System responds to user actions, not inferred intentions.

## The Explicit Context Rule

**Rule**: Context sent to LLM must be explicitly visible to the user.

**Enforced by**:
- Attached Pages shown as chips before sending message
- System prompt includes Page titles: "The user has attached {N} Page(s) as trusted context: {titles}"
- No hidden context from other threads or Pages

**Violation would mean**: User does not know what context LLM is using, breaking transparency and trust.

## The Preview ≠ Commit Rule

**Rule**: Previews are proposals. Commits are authorizations.

**Enforced by**:
- Preview generation does not persist data
- Commit requires explicit user action
- Unselected preview content is discarded

**Violation would mean**: AI could commit content user did not authorize, breaking user agency.
