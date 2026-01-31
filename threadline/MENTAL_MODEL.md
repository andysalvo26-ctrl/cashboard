# MENTAL_MODEL.md

The correct way to think about the system. This document reads like onboarding for a senior engineer or researcher.

## What a "Thread" Really Is

A Thread is an immutable chat history container. It contains:
- **Metadata**: `id`, `title`, `createdAt`, `updatedAt`, `lastActivityAt`, `archived`, `modelPreset`
- **Optional attachment**: `attachedPageIds` (array of Page IDs for Flow B)
- **Messages**: Stored separately in `messages.json`, linked by `threadId`

**Key properties**:
- Threads are never modified by AI synthesis. They are raw evidence.
- Threads can exist without Pages (Flow A: standalone chat).
- Threads can reference Pages (Flow B: chat with context).
- Threads are sorted by `lastActivityAt` (most recent first).
- Threads can be archived (soft delete).

**Storage**: `threads.json` maps `threadId -> Thread`. Messages stored separately in `messages.json`.

## What a "Page" Really Is

A Page (Artifact) is a committed thinking object. It contains:
- **Metadata**: `id`, `title`, `createdAt`, `updatedAt`
- **Content**: Either `pageDraft` (new doc format) or `blocks`/`markdown`/`citations` (legacy format)
- **Provenance**: Links back to source threads via `sources` array (new format) or `citations` (legacy)

**Key properties**:
- Pages are created from Threads via explicit user selection and commit.
- Pages can be attached to Threads to provide context for chat (Flow B).
- Pages are never auto-generated from chat activity.
- Pages preserve provenance: every section/block links back to source threads.

**Storage**: `artifacts.json` maps `artifactId -> Artifact`. Legacy format also uses `artifact_items.json`.

## What a "Chat" Is Allowed to Do vs Not Do

### Flow A: Standalone Chat (No Pages Attached)

**Allowed**:
- User sends messages, AI responds
- Conversation history is maintained (last 20 messages sent to LLM)
- Thread title auto-generated from first user message
- Thread persists across sessions

**Not allowed**:
- Including context from other threads
- Including context from Pages not explicitly attached
- Auto-creating Pages from chat activity
- Modifying Thread messages after creation

### Flow B: Chat with Attached Pages

**Allowed**:
- User attaches Pages to Thread (via `attachedPageIds`)
- System builds context from attached Pages only
- Context includes: Page title, one-liner, sections (headings, paragraphs, bullets), highlights
- LLM is instructed to cite which Page(s) it references
- Context is visible to user (Pages shown as chips)

**Not allowed**:
- Including context from Pages not in `attachedPageIds`
- Including context from other threads
- Modifying attached Page content from chat
- Auto-attaching Pages based on content similarity

## What the System Is Intentionally Dumb About

### No Automatic Thread Linking

The system does not automatically link threads based on:
- Similar titles
- Similar content
- Temporal proximity
- Keyword overlap

**Why**: Users must explicitly decide which threads to synthesize. Auto-linking would create false connections.

### No Automatic Page Suggestions

The system does not automatically suggest:
- Which threads should be combined into a Page
- Which Pages should be attached to a Thread
- When to create a Page from chat activity

**Why**: Synthesis is a user decision. The system provides tools (thread bundles, previews) but never forces synthesis.

### No Content Rewriting

The system does not rewrite:
- User-authored messages in Threads
- User notes in Pages
- Committed Page content

**Why**: Raw evidence must remain raw. Committed content is user-authorized and should not be modified by AI.

### No Hidden Context

The system does not include:
- Context from other threads in chat (unless Pages attached)
- Context from other Pages (unless explicitly attached)
- System prompts that reference unrelated content

**Why**: Transparency. Users must know what context the LLM is using.

### No Auto-Commit

The system does not automatically:
- Commit previews to Pages
- Create Pages from chat activity
- Attach Pages to Threads based on content

**Why**: User agency. Every commit must be explicit and user-authorized.

## The Preview → Commit Workflow

1. **Preview Generation**: User selects threads, system generates `pageDraft` (preview)
2. **Preview Review**: User reviews preview, selects/deselects sections
3. **Title Editing**: User can edit auto-generated title
4. **Commit**: User clicks "Create Page", system persists only selected sections
5. **Provenance Preservation**: System preserves links back to source threads

**Key insight**: Preview is ephemeral. Commit is persistent. They are separate operations.

## The Thread → Page → Thread Cycle

1. **Thread Creation**: User creates Thread, chats (Flow A)
2. **Page Creation**: User selects Threads, generates preview, commits Page (Flow C)
3. **Page Attachment**: User attaches Page to new Thread (Flow B)
4. **Context-Aware Chat**: Chat uses Page content as context

**Key insight**: Pages are reusable. Once created, they can be attached to any Thread for context-aware chat.
