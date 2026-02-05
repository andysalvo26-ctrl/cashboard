# Threadline V5 MVP Product Specification

**Version:** 5.0  
**Date:** 2026-01-30  
**Status:** Product Definition  
**Audience:** Product, Design, Engineering

## V5 Product Definition

Threadline is a chat interface where conversations become reusable Sources. Users chat normally. When a conversation contains material worth preserving, they select it and save it as a Source. Saved Sources can be explicitly attached to new conversations to ground future thinking.

Threadline is not ChatGPT with memory. It does not automatically reuse past conversations. It does not decide what becomes durable. Users explicitly select and save what matters to them.

Threadline is not NotebookLM. Users do not upload documents. Instead, they create Sources through conversation, then use those Sources to ground new conversations. The Sources are synthesized from selected conversations, not raw uploads.

The difference: In NotebookLM, you upload sources and chat about them. In Threadline, you chat first, then create sources from those chats, then chat with those sources.

## V5 Mental Model

### What the User Believes

The user believes they are using a chat interface. They type messages and receive responses. Over time, some conversations contain material they want to reuse. They can select conversations and save them as Sources. When starting a new conversation, they can attach Sources to provide context.

The user does not think in terms of "layered thinking" or "synthesis." They think: "I had a good conversation about X. I'll save it as a Source. Now I'll start a new conversation and attach that Source so I can build on it."

### What is Hidden

- The concept of "Pages" or "Artifacts" (internal implementation detail)
- The concept of "synthesis" or "layered thinking" (emergent, not taught)
- Background jobs (summarization, embeddings) happen silently
- Suggestions exist but feel like helpful prompts, not system decisions

### What is Visible

- Chat conversations (primary surface)
- Selection action (lightweight, always available)
- Preview before saving (transparent, user-controlled)
- Saved Sources (library or list, secondary surface)
- Attach Source action (explicit, per-conversation)

### When Layers Become Apparent

Layers become apparent through use, not explanation. A user chats about topic A, saves it as Source A. Later, they chat about topic B, attach Source A, and the conversation builds on both. They realize they can create Source B from this conversation, which references Source A. The layering emerges naturally.

No onboarding explains this. The product teaches through affordances: selection is always available, preview shows what will be saved, Sources are visible and attachable.

## V5 Core User Flows

### First-Time Use

1. User opens Threadline.
2. They see a chat interface identical to ChatGPT.
3. They type a message and receive a response.
4. They continue chatting normally.
5. After several exchanges, they notice a "Select" or "Save as Source" affordance (subtle, always visible).
6. They select the conversation (or part of it).
7. They see a preview of what will be saved.
8. They can revise the preview or save it as-is.
9. They save it. It becomes a Source.
10. The Source appears in a secondary surface (library, sidebar, or similar).

**Key:** The user never needed onboarding. The chat felt familiar. The selection felt optional. The preview felt transparent. The save felt intentional.

### Repeated Use

1. User opens Threadline.
2. They see their chat history (conversations list).
3. They start a new conversation or continue an existing one.
4. They chat normally.
5. When a conversation contains material worth preserving, they select and save it as a Source.
6. When starting a new conversation that should build on past Sources, they attach those Sources.
7. The conversation proceeds with Source context visible but not intrusive.

**Key:** The loop is Chat → Select → Think with → Repeat. Each step is explicit. Nothing happens automatically.

### Creating a Source

1. User is in a conversation.
2. They select conversations (one or more) from their history.
3. They optionally provide a prompt describing what they want from the selection.
4. They see a preview: a synthesized document showing key points, decisions, and context from the selected conversations.
5. They can revise the preview by describing changes.
6. They can revert to a previous preview version.
7. When satisfied, they save it as a Source.
8. The Source appears in their library with a title and preview snippet.

**Key:** Selection is lightweight. Preview is transparent. Revision is optional. Save is explicit.

### Thinking with Sources

1. User starts a new conversation.
2. They see an "Attach Sources" affordance (prominent but not intrusive).
3. They select one or more Sources from their library.
4. The Sources are attached to the conversation.
5. The conversation proceeds normally, but the assistant has access to Source content.
6. Source content is visible to the user (subtle indicator, expandable if needed).
7. The user chats, and responses are grounded in both the conversation and the attached Sources.

**Key:** Attachment is explicit. Source content is visible but not intrusive. The conversation feels natural.

### Reusing Sources in New Chats

1. User has multiple Sources saved.
2. They start a new conversation.
3. They attach relevant Sources.
4. They chat, building on the Source material.
5. They may create a new Source from this conversation, which references the attached Sources.
6. The new Source becomes available for future conversations.

**Key:** Sources compound. Each new Source can reference previous Sources. The layering emerges through use.

## V5 Surfaces

### Chat Surface (Primary)

**Intent:** Feel identical to ChatGPT. No explanation needed.

**Elements:**
- Message list (user right, assistant left)
- Composer (bottom, always visible)
- Conversation title (editable, auto-generated)
- Attached Sources indicator (subtle, expandable)
- Selection affordance (always visible, lightweight)

**What is Hidden:**
- Background jobs
- Summarization status
- Embedding generation
- System suggestions (if any, feel like helpful prompts)

**What is Visible:**
- Messages
- Composer
- Attached Sources (when attached)
- Selection action

### Selection Surface

**Intent:** Lightweight, always available, feels like a natural extension of chat.

**Elements:**
- Conversation selector (checkboxes, multi-select)
- Optional prompt input (pre-filled if from suggestion, editable)
- Preview button (generates preview)
- Preview display (shows what will be saved)
- Revision input (when preview exists)
- Save button (when preview exists)

**What is Hidden:**
- Token limits (handled automatically)
- Synthesis complexity (happens behind preview)
- Source format details (user sees preview, not structure)

**What is Visible:**
- Selected conversations
- Preview content
- Revision controls
- Save action

**Key:** This surface feels like a modal or overlay, not a separate app. It appears when needed, disappears when done.

### Source Preview / Commit Moment

**Intent:** Transparent, user-controlled, feels like reviewing before saving.

**Elements:**
- Preview document (rendered, readable)
- Revision input (below preview)
- Revise button (updates preview)
- Revert button (restores previous preview)
- Save button (commits to library)
- Cancel button (dismisses without saving)

**What is Hidden:**
- Source structure (user sees rendered preview)
- Citation details (available but not prominent)
- Format options (single format, no choice)

**What is Visible:**
- Preview content (what will be saved)
- Revision controls
- Save action

**Key:** The preview is the Source. The user sees exactly what they're saving. Revision is optional but available.

### Library Surface (Secondary)

**Intent:** Show saved Sources, enable attachment to new conversations.

**Elements:**
- Sources list (titles, preview snippets, dates)
- Search (optional, MVP may defer)
- Attach action (per-Source, or bulk)
- View action (shows full Source)
- Delete action (optional, MVP may defer)

**What is Hidden:**
- Source format details
- Citation structure
- Synthesis metadata

**What is Visible:**
- Source titles
- Preview snippets
- Dates
- Attach/View actions

**Key:** This surface is secondary. Users spend most time in chat. The library is for finding and attaching Sources.

### Intentionally De-Emphasized in MVP

- Suggestions (if present, feel like helpful prompts, not primary driver)
- Analytics or insights
- Sharing or collaboration
- Search (may defer)
- Source editing after save (may defer)
- Source versioning (may defer)

## V5 Naming & Language

### User-Facing Terms

**Source:** The primary durable object. A Source is created by selecting conversations and saving a preview. Users "create Sources," "attach Sources," "think with Sources."

**Conversation:** A chat thread. Users "have conversations," "select conversations," "save conversations as Sources."

**Select:** The action of choosing conversations to create a Source. Users "select conversations," "select chats to think with."

**Attach:** The action of adding Sources to a conversation. Users "attach Sources," "use Sources in a conversation."

**Preview:** The synthesized document shown before saving. Users "preview the Source," "revise the preview," "save the preview."

**Library:** The collection of saved Sources. Users "view their library," "find Sources in their library."

### Terms Not Exposed

**Page:** Internal implementation term. Users never see "Page."

**Artifact:** Internal implementation term. Users never see "Artifact."

**Synthesis:** Internal concept. Users see "preview" or "Source," not "synthesis."

**Layered Thinking:** Not mentioned. The concept emerges through use.

**Thread:** Technical term. Users see "conversation."

**Bundle:** Internal term for suggestions. Users see suggestions as prompts, not bundles.

### Language Principles

- **Agency:** Users "select," "save," "attach." The system never "suggests saving" or "automatically reuses."
- **Simplicity:** Short, familiar words. "Source" not "Synthesized Document." "Attach" not "Ground Conversation With."
- **Clarity:** Actions are verbs. "Save as Source" not "Create Persistent Artifact."
- **Calm:** No urgency language. "You can save this" not "Save this now before you lose it."

## Explicit Non-Goals

### V5 Does Not Include

- **Automatic memory:** The system does not automatically reuse past conversations.
- **Proactive saving:** The system does not prompt "Save this conversation?" as a primary driver.
- **Silent context reuse:** Sources are only used when explicitly attached.
- **Onboarding:** No tutorial, no explanation of "layered thinking," no guided tour.
- **Search:** Source search may be deferred beyond MVP.
- **Sharing:** Sources are private. No sharing or collaboration in MVP.
- **Source editing:** Once saved, Sources are immutable. Users create new Sources instead.
- **Versioning:** No version history for Sources in MVP.
- **Analytics:** No insights, no usage stats, no recommendations.
- **Multi-user:** Single-user mode only.
- **Authentication:** Not required for MVP (may be deferred).

### What is Deferred

- Advanced Source management (folders, tags, organization)
- Source templates or formats
- Batch operations (select multiple Sources, bulk attach)
- Source export or import
- Integration with external tools
- Mobile app (web-first MVP)

## How V5 Achieves "Self-Explanatory"

### Why No Onboarding is Needed

The chat interface is identical to ChatGPT. Users know how to chat. The selection affordance is always visible but subtle. Users discover it naturally. The preview is transparent: users see exactly what they're saving. The library is discoverable: Sources appear there after saving.

The product teaches through affordances, not explanation. Each action is discoverable. Each state is clear. Each transition is obvious.

### How the Loop Teaches Itself

1. **Chat feels familiar:** Users start chatting immediately.
2. **Selection is discoverable:** The affordance is visible, users try it.
3. **Preview is transparent:** Users see what they're creating.
4. **Save is explicit:** Users commit intentionally.
5. **Library is visible:** Saved Sources appear, users notice them.
6. **Attachment is obvious:** When starting a new conversation, attaching Sources feels natural.

Each step builds on the previous. Users learn by doing, not by reading.

### How Layered Thinking is Discovered

Layered thinking is not taught. It emerges:

1. User chats about topic A, saves as Source A.
2. User starts new conversation, attaches Source A.
3. User chats about topic B, building on Source A.
4. User saves this conversation as Source B.
5. User realizes Source B references Source A.
6. User starts another conversation, attaches both Sources.
7. User creates Source C, which builds on A and B.

The layering becomes apparent through use. The product does not explain it. The affordances enable it.

### Design Principles for Self-Explanation

- **Familiarity:** Chat interface matches ChatGPT. No learning curve.
- **Discoverability:** Selection is visible, attachment is obvious, library is accessible.
- **Transparency:** Preview shows exactly what will be saved. No surprises.
- **Explicitness:** Every action is user-initiated. Nothing happens automatically.
- **Clarity:** Each surface has one purpose. No confusion about what to do.
- **Calm:** No urgency, no pressure, no complexity. The product feels inevitable.

## Success Criteria

A user reading this spec should be able to say:

"Ah. I immediately understand what this product is and why it feels simple — even though it's doing something new."

A user using V5 should be able to:

1. Start chatting immediately without onboarding.
2. Discover selection naturally through use.
3. Understand what they're saving through preview.
4. Use Sources in new conversations without explanation.
5. Realize the layering potential through repeated use.

The product should feel obvious, calm, and inevitable — not clever or academic.

## Open Questions

1. **Suggestions placement:** Should suggestions appear in chat, selection surface, or library? Current thinking: Subtle prompts in chat, not primary driver.

2. **Source organization:** How should Sources be organized in library? Current thinking: Chronological list, search deferred.

3. **Preview revision:** How many revision iterations before save? Current thinking: Unlimited, but UI may limit for simplicity.

4. **Attached Sources visibility:** How prominent should attached Sources be in chat? Current thinking: Subtle indicator, expandable if needed.

5. **Conversation selection:** Can users select partial conversations or only full conversations? Current thinking: Full conversations only for MVP, partial selection deferred.

## Appendix: V5 vs V4 Changes

### What Changed

- **Naming:** "Pages/Artifacts" → "Sources" (user-facing)
- **Language:** "Create Page" → "Save as Source"
- **Emphasis:** Selection and attachment become primary actions
- **De-emphasis:** Suggestions become secondary, not primary driver
- **Surfaces:** Selection surface becomes lightweight overlay, not separate app

### What Stayed the Same

- Chat interface (unchanged)
- Preview-before-save (unchanged)
- Revision capability (unchanged)
- Explicit attachment (unchanged)
- No automatic reuse (unchanged)

### What Was Removed

- Academic language ("synthesis," "layered thinking")
- Complex explanations
- Proactive system decisions
- Suggestions as primary driver

### What Was Added

- Clear mental model (chat → select → think with → repeat)
- Self-explanatory design principles
- Explicit non-goals
- Language guidelines
