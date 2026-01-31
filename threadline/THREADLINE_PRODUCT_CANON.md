# THREADLINE_PRODUCT_CANON.md

## What Threadline Is

Threadline is a workspace for cross-thread synthesis: it preserves raw chat threads as evidence, enables building committed artifacts (Pages) from selected threads, and keeps AI proposals separate from human decisions. The system combines ChatGPT-like conversational interfaces with NotebookLM-style document creation, but enforces strict boundaries between raw evidence (Threads) and committed thinking (Pages).

## What Problem It Actually Solves

People use multiple AI chat threads for research, planning, and problem-solving. Current tools either silo threads (losing cross-thread insights) or collapse them into summaries (losing provenance and creating false confidence). Threadline preserves user agency by:

1. **Keeping threads as raw evidence**: Threads are immutable chat history—they are never auto-summarized, rewritten, or collapsed.
2. **Enabling explicit synthesis**: Users select threads and generate previews, then explicitly commit only selected content to Pages.
3. **Maintaining provenance**: Every committed item in a Page links back to its source thread and message.

The core invention is a constraint + workflow that makes cross-thread synthesis legible and user-authorized, not smarter AI.

## What It Explicitly Does NOT Try to Solve

- **Auto-summarization**: Threads are never automatically summarized or rewritten.
- **Auto-linking**: Threads and Pages are never automatically linked without explicit user action.
- **Hidden context**: Chat never includes context from other threads or Pages unless explicitly attached.
- **Auto-commit**: AI proposals are never automatically committed to Pages.
- **Automatic discovery**: No embeddings or graph algorithms for automatic thread/Page discovery.
- **Content rewriting**: User-authored content is never rewritten by AI.
- **Auto-creation**: Pages are never automatically created from chat activity.

## How It Differs from ChatGPT, Notion, NotebookLM

**vs ChatGPT**: ChatGPT collapses context into a single conversation. Threadline preserves multiple independent threads and requires explicit selection for synthesis.

**vs Notion**: Notion is a general-purpose workspace. Threadline is specialized for AI chat synthesis with strict provenance tracking and explicit commit workflows.

**vs NotebookLM**: NotebookLM auto-summarizes documents. Threadline preserves raw threads and requires explicit curation—previews are proposals, not commitments.

## One Concrete User Story That Is Fully Supported Today

**User Story**: "I had three separate chat threads about product strategy. I want to create a synthesis document that combines key points from all three, but I want to review what the AI proposes before committing it."

**Flow**:
1. User clicks "Create Page" on homepage
2. User selects 3 threads from the list
3. User optionally provides an intent prompt (e.g., "Synthesis summary")
4. System generates a preview (PageDraft) with sections, paragraphs, bullets, and highlights
5. User reviews the preview, can select/deselect sections
6. User edits the auto-generated title if desired
7. User clicks "Create Page" in the commit drawer
8. System creates a Page with only the selected sections
9. Page preserves provenance links back to source threads
10. User can later attach this Page to a new thread for context-aware chat (Flow B)

This entire flow works today without Stripe, authentication, or any external dependencies beyond optional OpenAI API key.
