# Threadline V6.1 MVP Product Specification

Version 6.1 introduces a binding UI & Interaction Constitution. All prior guarantees remain unchanged.

**Version:** 6.1  
**Date:** 2026-01-30  
**Status:** FROZEN for Build  
**Audience:** Product, Design, Engineering

> **⚠️ FROZEN SPECIFICATION**  
> This specification is frozen for build. Changes are permitted only in Appendix A unless explicitly authorized. The UI & Interaction Constitution (V6.1) is frozen and normative.

## V6 Product Definition

Threadline is a chat interface where conversations become reusable Sources. Users chat normally. When a conversation contains material worth preserving, they select it and save it as a Source. Saved Sources can be explicitly attached to new conversations to ground future thinking.

Threadline is not ChatGPT with memory. It does not automatically reuse past conversations. It does not decide what becomes durable. Users explicitly select and save what matters to them.

Threadline is not NotebookLM. Users do not upload documents. Instead, they create Sources through conversation, then use those Sources to ground new conversations. The Sources are synthesized from selected conversations, not raw uploads.

The difference: In NotebookLM, you upload sources and chat about them. In Threadline, you chat first, then create sources from those chats, then chat with those sources.

## Primary Object & Primary Action

**Primary Object: Source**

A Source is the only durable object users create. A Source is created by selecting conversations and saving a preview. Once saved, a Source can be attached to new conversations. Sources compound: a new Source can reference previous Sources.

Users never see "Pages" or "Artifacts." They see Sources.

**Primary Action: Select to Think With**

The primary action is selecting conversations to think with. This action is always available, lightweight, and user-initiated. Selection leads to preview, which leads to saving a Source, which leads to attaching that Source to new conversations.

The system never selects for the user. The system never saves without preview. The system never attaches without explicit user action.

## Core User Loop (Collapsed)

**Chat → Select → Think with → Repeat**

- **Chat:** Normal conversation, identical to ChatGPT. No explanation needed.
- **Select:** User selects conversations worth preserving. Selection is always available, always optional.
- **Think with:** User previews what will be saved, revises if needed, saves as Source. Source can then be attached to new conversations.
- **Repeat:** New conversations can build on Sources. Those conversations can become new Sources. Layering emerges through use.

Each step is explicit. Nothing happens automatically. The loop teaches itself through affordances.

## System Guarantees (V6)

These guarantees ensure user agency, prevent false authority, and maintain system integrity. They are non-negotiable.

### Agency Guarantees

1. **AI proposes; user commits.** The AI generates previews and assists with synthesis. The user decides what becomes durable. Nothing is saved without explicit user action.

2. **Preview is the commitment boundary.** Before any Source is saved, the user sees exactly what will be saved. The preview is transparent, revisable, and user-controlled.

3. **No auto-commit or hidden persistence.** The system never automatically saves conversations or drafts. Nothing becomes durable without explicit user action. Background processing (e.g., recall aids) is internal infrastructure and is never exposed as Source-like content.

### Isolation Guarantees

4. **No implicit cross-thread synthesis.** Conversations remain isolated unless the user explicitly selects and combines them into a Source. The system never merges threads automatically.

5. **No invisible context leakage.** When chatting, the assistant only uses the current conversation and explicitly attached Sources. It never draws from other conversations or Sources unless attached.

6. **All reuse is explicit and visible.** When a Source is attached to a conversation, the user sees it. The Source content is visible (subtle indicator, expandable). The user knows what context the assistant is using.

### Provenance Guarantees

7. **Provenance is preserved and visible.** Every Source records and displays which conversations it came from. Users can trace Sources back to their origin conversations via links. This is visible but not intrusive.

### Authority Guarantees

8. **No false authority.** The system never claims knowledge it doesn't have. Previews are grounded in selected conversations. The AI never invents connections or facts.

9. **No overclaiming.** The system does not assert hidden relationships or insights beyond what the user has discussed.

10. **User-provided content is authoritative.** When a Source is attached to a conversation, the assistant treats it as authoritative context provided by the user. It does not override or contradict Source content.

### Control Guarantees

11. **Selection is always optional.** Users can chat indefinitely without creating Sources. Selection is available but never required.

12. **Revision is always available.** Before saving, users can revise previews. After saving, Sources are immutable, but users can create new Sources from revised selections.

13. **Attachment is per-conversation.** Sources are attached to specific conversations, not globally. Each new conversation starts without attached Sources unless the user explicitly adds them.

## UI & Interaction Constitution (V6.1)

### Purpose

This constitution binds the V6 product theory to its visible expression. It defines what surfaces may exist, how they must behave, and what patterns are forbidden. Any UI that violates this constitution is non-compliant with V6.

### 1. Primary Surface (Non-Negotiable)

**The primary surface is Chat.**

**On first load:**
- User lands directly in a conversation.
- If no conversation exists, user lands on an empty conversation (ready to type).
- The composer is immediately visible and focused.
- The user can begin typing with no intermediate steps.

**What is immediately visible:**
- Composer (message input)
- Message list (empty or populated)
- Thread switcher (minimal, sidebar or equivalent)
- Subtle indication that Sources exist (if any) — not prominent

**What is NOT immediately visible:**
- Source creation controls
- Suggestion cards
- "Create Page" or "Create Source" buttons
- Dashboards, grids, or multi-action surfaces
- Analytics, stats, or insights

**Default state is conversation.** The product must feel like a chat app on first use.

### 2. Secondary Surfaces (Strictly Scoped)

**Allowed secondary surfaces:**

**A. Thread Switcher**
- Purpose: Navigate between existing conversations.
- Access: Always visible as a compact list or collapsible rail.
- Behavior: Clicking a thread loads that conversation in the primary surface.
- Must never: Become a feature-rich dashboard, show suggestions, or promote Source creation.

**B. Source Library**
- Purpose: View and manage saved Sources.
- Access: Via explicit navigation (link, tab, or menu). Not visible by default.
- Behavior: Lists Sources. Clicking a Source opens it for reading or attachment.
- Must never: Become the landing page, show suggestions, or drive primary navigation.

**C. Selection Surface**
- Purpose: Select conversations to preview as a Source.
- Access: Via explicit "Select chats" or equivalent action from within a conversation.
- Behavior: Appears as an overlay, modal, or panel. Shows conversation list with selection controls.
- Must never: Appear without user initiation, auto-populate, or suggest what to select.

**D. Preview Surface**
- Purpose: Show what will be saved before user commits.
- Access: Appears only after user generates a preview from selected conversations.
- Behavior: Shows synthesized content. Allows revision, revert, save, or discard.
- Must never: Appear without explicit user action, save automatically, or persist without user consent.

**No other surfaces are permitted in MVP.**

### 3. Forbidden UI Patterns

The following patterns are explicitly forbidden in V6:

**3.1 Dashboard-as-Home**
- The product must not land on a dashboard, summary, or multi-card surface.
- The home state is a conversation.

**3.2 Suggestion Grids as Primary Content**
- Suggestions (if present) must not occupy primary visual space.
- Suggestions must not appear above or instead of the chat interface.
- Suggestions must not be presented as recommended actions.

**3.3 "Create Source" or "Create Page" as Global CTA**
- No global button, floating action button, or persistent prompt to create Sources.
- Source creation is downstream of selection. It must never be a primary call-to-action.

**3.4 Multi-Action Choice Paralysis on Load**
- The user must not be presented with multiple competing actions on first load.
- The only available action on first load is: start typing (or select an existing thread).

**3.5 Proactive Save Prompts**
- The system must not prompt "Save this conversation?" or "Would you like to create a Source?"
- Save intent originates from user action, not system suggestion.

**3.6 Attached Sources as Hidden Context**
- If Sources are attached to a conversation, they must be visibly indicated.
- No invisible context injection.

**3.7 System-Curated Source Recommendations**
- The system must not recommend which Sources to attach or create.
- All selection is user-driven.

**3.8 Feature Discovery as Primary UX**
- The product must not use the primary surface to teach features.
- No onboarding overlays, tooltips, or "try this" prompts on the primary surface.

### 4. Interaction Posture Rules

These rules define how the product must behave during interaction:

**4.1 Selection Precedes Synthesis**
- The user must explicitly select conversations before any preview is generated.
- The system never pre-selects, auto-selects, or suggests selections.

**4.2 Preview Precedes Commitment**
- The user must see exactly what will be saved before saving.
- No save action is available until a preview exists.

**4.3 The System Never Decides What to Save**
- The system does not flag conversations as "worth saving."
- The system does not score, rank, or highlight conversations for Source creation.

**4.4 The System Never Attaches Automatically**
- Sources are attached to conversations only via explicit user action.
- New conversations start with zero attached Sources.

**4.5 Visibility Equals Accountability**
- If the assistant uses a Source, the Source is visible to the user.
- If context is active, context is displayed.

**4.6 Creation is Always Downstream**
- The user must chat before selecting.
- The user must select before previewing.
- The user must preview before saving.
- No shortcuts. No inversion.

**4.7 No Urgency, No Pressure**
- The UI must not create urgency ("Save now before you lose this").
- The UI must not imply consequences for not saving.
- Conversations persist. Sources are optional.

**4.8 Single Primary Action Per Surface**
- Each surface has one primary action.
- Chat surface: Send message.
- Selection surface: Generate preview.
- Preview surface: Save or discard.

### 5. Allowed Minimal UI Elements

The following elements are the ONLY elements permitted in V6 MVP:

**Primary Surface (Chat):**
- Message input (composer)
- Message list (conversation history)
- Thread switcher (compact list of conversations)
- Attached Sources indicator (when Sources are attached)
- "Select chats" affordance (subtle, always available, not prominent)

**Secondary Surface (Selection):**
- Conversation list with selection controls (checkboxes or equivalent)
- Optional prompt input (user describes intent)
- "Generate Preview" action

**Secondary Surface (Preview):**
- Rendered preview content
- Revision input
- "Revise" action
- "Revert" action (when revision exists)
- "Save" action
- "Discard" action

**Secondary Surface (Library):**
- Source list (titles, dates)
- "Attach" action per Source
- "View" action per Source

**No other elements are permitted unless explicitly justified against the core invariants.**

### 6. Mapping Theory → UI

| Core Invariant | UI Expression |
|----------------|---------------|
| Chat is primary | Default landing surface is a conversation. Composer is immediately visible and focused. |
| No silent reuse | Attached Sources are always visibly labeled in the chat interface. |
| No auto-commit | Save button is only available after preview. No background saving. |
| Selection precedes synthesis | "Generate Preview" is disabled until conversations are selected. |
| Preview is the commitment boundary | User sees exactly what will be saved. No hidden content. |
| AI proposes; user commits | Preview content is labeled as proposed. Save requires explicit action. |
| All reuse is explicit | Attachment is per-conversation, initiated by user, and visible. |
| Provenance is visible | Source view displays origin conversation titles. |
| No system-decided importance | No ranking, scoring, or recommendation of conversations for Source creation. |
| Selection is always optional | User can chat indefinitely without ever seeing selection surface. |
| Attachment is per-conversation | New conversations show no attached Sources until user adds them. |
| No false authority | No language like "recommended," "suggested," or "we noticed." |
| No overclaiming | No assertions about relationships between conversations. |

### 7. Compliance Verification

A UI is compliant with V6 if and only if:

1. The default landing surface is a conversation with an immediately usable composer.
2. No dashboard, suggestion grid, or multi-action surface appears on load.
3. Source creation is only reachable through explicit selection and preview.
4. Attached Sources are visibly indicated when present.
5. The system never prompts, recommends, or auto-selects.
6. Every save is preceded by a user-visible preview.
7. No forbidden UI patterns (Section 3) are present.

### 8. Non-Compliance Examples

The following are examples of non-compliant UI:

- Landing on a dashboard with suggestion cards and a "Create Page" button.
- Showing a grid of "recommended Sources" on home.
- Pre-selecting conversations when the selection surface opens.
- Allowing save without preview.
- Attaching Sources automatically based on conversation content.
- Hiding attached Sources from the user.
- Prompting "Would you like to save this conversation?" after N messages.
- Displaying a "Create Source" FAB on every surface.

**After this section is adopted, any UI violating it is non-compliant with V6.**

## State Transitions (High-Level)

**Raw Chat:** A conversation with messages. Ephemeral until selected. May have background summaries for recall, but these are not Sources.

**Selected Material:** User selects one or more conversations. Selection is transient. User can adjust selection before preview.

**Preview (Proposed):** AI generates a preview from selected conversations. Preview is not yet saved. User can revise preview (which regenerates and returns to Preview state), discard it, or proceed to save. Preview shows exactly what will be saved.

**Saved Source (Durable):** User saves preview as Source. Source is now durable and can be attached to conversations. Source includes provenance (which conversations it came from).

**Explicit Reuse:** User attaches Source to new conversation. Source content is visible to user. Assistant uses Source content as context. User can create new Source from this conversation, which may reference the attached Source.

**No Automatic Transitions:** Nothing moves between states without explicit user action. No automatic saving, no automatic attachment, no automatic synthesis.

## Visibility & Legibility Rules

### What Must Always Be Visible

- **Current conversation:** Messages are always visible. No hidden context.
- **Attached Sources:** When Sources are attached, they are visible (subtle indicator, expandable). User knows what context is active.
- **Selection state:** When selecting conversations, selected items are clearly marked.
- **Preview content:** Preview shows exactly what will be saved. No surprises.
- **Source provenance:** Sources show which conversations they came from (available but not intrusive).

### What is Intentionally Hidden

- **Background jobs:** Summarization and embedding happen silently. Users don't see these processes.
- **Internal structure:** Sources are stored with structure, but users see rendered previews, not structure.
- **Suggestion mechanics:** How suggestions are generated is hidden. Suggestions feel like helpful prompts, not system decisions.
- **Token limits:** Truncation and token management happen automatically. Users don't see these constraints.

### Why This Prevents Confusion

- **False confidence:** By showing previews, users know exactly what they're saving. No surprises.
- **Hidden context:** By showing attached Sources, users know what context is active. No invisible influence.
- **System decisions:** By hiding mechanics, users focus on their actions, not system complexity.
- **Authority confusion:** By showing provenance, users understand Sources are synthesized from their conversations, not external knowledge.

## Non-Goals & Prohibited Behaviors

### V6 Does Not Include

- **Automatic memory:** The system does not automatically reuse past conversations.
- **Proactive saving:** The system does not prompt "Save this conversation?" as a primary driver.
- **Silent context reuse:** Sources are only used when explicitly attached.
- **Auto-synthesis:** The system does not automatically combine conversations into Sources.
- **Global context:** Sources are not attached globally. Each conversation starts fresh.
- **Onboarding:** No tutorial, no explanation of "layered thinking," no guided tour.
- **Search:** Source search may be deferred beyond MVP.
- **Sharing:** Sources are private. No sharing or collaboration in MVP.
- **Source editing:** Once saved, Sources are immutable. Users create new Sources instead.
- **Versioning:** No version history for Sources in MVP.
- **Analytics:** No insights, no usage stats, no recommendations.
- **Suggestions:** System-generated suggestions are not in MVP scope. Selection is fully user-initiated.
- **Multi-user:** Single-user mode only.

### Prohibited Behaviors

- **Never save without preview:** Every Source must be previewed before saving.
- **Never attach without explicit action:** Sources are never automatically attached to conversations.
- **Never synthesize without selection:** Conversations are never combined without user selection.
- **Never claim hidden knowledge:** The system never asserts relationships or insights beyond what the user has discussed.
- **Never override user content:** When Sources are attached, the assistant treats them as authoritative user-provided context.
- **Never hide context:** When Sources are attached, they are visible to the user.
- **Never auto-commit:** Nothing becomes durable without explicit user action.

## Failure Modes This Design Prevents

### False Authority

**Problem:** System claims knowledge it doesn't have or asserts hidden relationships.

**Prevention:** Suggestions are conservative. Summaries are factual. Previews are grounded in selected conversations. The system never invents connections or facts. Provenance is visible.

### Accidental Persistence

**Problem:** User accidentally saves something they didn't intend to save.

**Prevention:** Preview-before-save ensures users see exactly what will be saved. Save is explicit. No auto-commit. Users can revise or discard previews.

### Invisible Layering

**Problem:** User doesn't understand how Sources relate to conversations or how Sources compound.

**Prevention:** Provenance is visible. Sources show which conversations they came from. When Sources are attached, they are visible. Layering emerges through use, not explanation.

### System-Decided Importance

**Problem:** System decides what conversations are important or should be saved.

**Prevention:** Selection is always user-initiated. Suggestions are optional prompts, not requirements. The system never saves without user action.

### Context Confusion

**Problem:** User doesn't know what context the assistant is using.

**Prevention:** Attached Sources are visible. Source content is accessible (expandable indicator). No hidden context. Each conversation starts fresh unless Sources are explicitly attached.

### Overclaiming Relationships

**Problem:** System suggests connections between conversations that don't exist.

**Prevention:** Suggestions are conservative. They feel relevant but don't claim meaning. Users can ignore suggestions. Selection is always user-controlled.

## Why V6 Is Self-Explanatory

### No Onboarding Needed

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

The layering becomes apparent through use. The product does not explain it. The affordances enable it. The guarantees ensure it remains transparent.

### Design Principles for Self-Explanation

- **Familiarity:** Chat interface matches ChatGPT. No learning curve.
- **Discoverability:** Selection is visible, attachment is obvious, library is accessible.
- **Transparency:** Preview shows exactly what will be saved. Attached Sources are visible. Provenance is available.
- **Explicitness:** Every action is user-initiated. Nothing happens automatically.
- **Clarity:** Each surface has one purpose. No confusion about what to do.
- **Calm:** No urgency, no pressure, no complexity. The product feels inevitable.
- **Guarantees:** System guarantees ensure users can trust the product. They know what will and won't happen.

## Success Criteria

A user reading this spec should be able to say:

"I immediately understand what this product is, how it stays simple, and exactly what it refuses to do — without knowing how it's built."

A user using V6 should be able to:

1. Start chatting immediately without onboarding.
2. Discover selection naturally through use.
3. Understand what they're saving through preview.
4. Trust that nothing is saved without their action.
5. See what context is active when Sources are attached.
6. Use Sources in new conversations without explanation.
7. Realize the layering potential through repeated use.
8. Trust the system guarantees without understanding implementation.

The product should feel obvious, calm, and inevitable — not clever or academic. The guarantees should be invisible in use but provide confidence.

## Ambiguities & Open Questions

1. **Suggestions placement:** Should suggestions appear in chat, selection surface, or library? Current thinking: Subtle prompts in chat, not primary driver.

2. **Source organization:** How should Sources be organized in library? Current thinking: Chronological list, search deferred.

3. **Preview revision:** How many revision iterations before save? Current thinking: Unlimited, but UI may limit for simplicity.

4. **Attached Sources visibility:** How prominent should attached Sources be in chat? Current thinking: Subtle indicator, expandable if needed.

5. **Conversation selection:** Can users select partial conversations or only full conversations? Current thinking: Full conversations only for MVP, partial selection deferred.

6. **Provenance detail:** How detailed should provenance be? Current thinking: Show source conversation titles, links available but not prominent.

These ambiguities do not affect the core guarantees. They are UI/UX decisions that can be resolved during implementation while maintaining system integrity.

---

# Appendix A: Construction Theory & Cursor Execution Plan

## Purpose

This appendix exists to make V6 buildable under real constraints: repeated build failures, Cursor/Composer drift, and "vibe-coding loops." It defines execution rails and copy-paste prompts so we can ship the MVP end-to-end with minimal troubleshooting.

## Constraints (Explicit)

- Development will be driven primarily by copy/pasted prompts into Cursor Composer agents.
- We must avoid architecture refactors, new abstractions, or "cleanup" unless explicitly authorized.
- We prioritize end-to-end completion of the V6 loop over elegance.
- Every change must be validated against a fixed checklist before moving on.

## Non-Negotiable Build Order (Phases)

### Phase 1 — Chat Spine Works

**Objective:** User can chat normally. Messages are sent, received, and displayed. Conversation persists across page refreshes.

**Allowed Changes:**
- Chat UI components (message list, composer, thread view)
- Message storage and retrieval
- API routes for creating threads and adding messages
- Basic thread list display

**Forbidden Changes:**
- Source creation, preview, or saving logic
- Attachment logic
- Provenance display
- Naming changes (keep existing "Page" or "Artifact" terminology for now)

**Verification Checklist:**
- [ ] User can create a new conversation
- [ ] User can send messages and receive responses
- [ ] Messages persist after page refresh
- [ ] User can view conversation history
- [ ] Multiple conversations can exist simultaneously
- [ ] No errors in browser console
- [ ] No errors in server logs

### Phase 2 — Select → Preview Works

**Objective:** User can select conversations and generate a preview. Preview is displayed but not yet saved.

**Allowed Changes:**
- Selection UI (conversation picker, checkboxes)
- Preview generation API and UI
- Preview display component
- Thread selection state management

**Forbidden Changes:**
- Saving logic (preview only, no persistence)
- Attachment logic
- Provenance display
- Naming changes (keep existing terminology)

**Verification Checklist:**
- [ ] User can select one or more conversations
- [ ] User can optionally provide a prompt for preview
- [ ] User can generate preview from selected conversations
- [ ] Preview displays synthesized content
- [ ] Preview shows exactly what would be saved
- [ ] User can discard preview without saving
- [ ] Preview does not persist after discard
- [ ] User can revise preview (enter revision prompt, see updated preview)
- [ ] Revised preview reflects revision request
- [ ] No errors during preview generation or revision

### Phase 3 — Save Source Works

**Objective:** User can save preview as Source. Source persists and appears in library.

**Allowed Changes:**
- Save action and API
- Source storage
- Library/list display
- Source view page

**Forbidden Changes:**
- Attachment logic (defer to Phase 4)
- Provenance display beyond basic storage
- Naming changes (keep existing terminology)

**Verification Checklist:**
- [ ] User can save preview as Source
- [ ] Saved Source appears in library/list
- [ ] User can view saved Source
- [ ] Source content matches preview exactly
- [ ] Source persists after page refresh
- [ ] Multiple Sources can exist
- [ ] Source includes provenance data (stored, not yet displayed)

### Phase 4 — Attach Source Works

**Objective:** User can attach Source to conversation. Assistant uses Source content as context.

**Allowed Changes:**
- Attachment UI (attach button, Source picker)
- Attachment state management
- Context injection into chat API
- Attached Source indicator in chat UI

**Forbidden Changes:**
- Provenance display (defer to Phase 5)
- Naming changes (keep existing terminology)

**Verification Checklist:**
- [ ] User can attach Source to conversation
- [ ] Attached Source is visible in chat UI
- [ ] Assistant responses use Source content
- [ ] Assistant does not use unattached Sources
- [ ] Multiple Sources can be attached to one conversation
- [ ] Attachment persists during conversation
- [ ] New conversation starts without attached Sources
- [ ] Source content is visible to user (expandable indicator)
- [ ] Assistant does not use context from other conversations (isolation test)

### Phase 5 — Visibility & Provenance Works (Minimal UI)

**Objective:** User can see what Sources are attached and trace Sources back to origin conversations.

**Allowed Changes:**
- Provenance display in Source view
- Attached Source visibility improvements
- Source-to-conversation links

**Forbidden Changes:**
- Naming changes (defer to Phase 6)
- Major UI redesigns

**Verification Checklist:**
- [ ] Source view shows which conversations it came from
- [ ] User can click to view source conversations
- [ ] Attached Sources are clearly visible in chat
- [ ] User can expand attached Source content
- [ ] Provenance links work correctly
- [ ] No hidden context (all attached Sources visible)

### Phase 6 — Naming & Copy Cleanup (Sources Language)

**Objective:** All user-facing text uses "Source" terminology. "Page" and "Artifact" are removed from UI.

**Allowed Changes:**
- User-facing text and labels
- Component names only if user-visible text is embedded in component name
- API response field names (if user-visible)

**Forbidden Changes:**
- Internal data model (keep "Artifact" in storage)
- API route paths (keep existing paths)
- Database schema

**Verification Checklist:**
- [ ] All UI text uses "Source" not "Page" or "Artifact"
- [ ] User never sees "Page" or "Artifact" in interface
- [ ] Button labels say "Save Source" not "Save Page"
- [ ] Library shows "Sources" not "Pages"
- [ ] No regression in functionality
- [ ] Internal storage still works (can use "Artifact" internally)

## Phase Gate Condition

A phase is complete ONLY when:
- All checklist items pass
- Regression Guard Prompt confirms previous phases still work
- No open bugs blocking the checklist

Do not start the next phase until the current phase is gated.

## Definition of Done (Global)

The minimum end-to-end flows that must work before claiming MVP:

- [ ] User can chat normally (create conversation, send messages, receive responses)
- [ ] User can select conversations
- [ ] User can generate preview from selected conversations
- [ ] User can revise preview
- [ ] User can save Source from preview
- [ ] User can see Source in library
- [ ] User can attach Source to a new conversation
- [ ] User can confirm attached Source is visible in chat UI
- [ ] User can confirm assistant uses only attached Sources + current conversation (no leakage)
- [ ] User can trace Source back to origin conversations (provenance works)
- [ ] All user-facing text uses "Source" terminology

## Composer Guardrails (Tool Discipline)

**Composer is not allowed to:**
- Refactor storage, routing, or state management architecture
- "Improve" architecture unless explicitly requested
- Add new abstractions or patterns
- Clean up code outside the current phase scope

**Composer must always:**
- Prefer minimal diffs
- Stay within current phase scope
- Report when a change requires a refactor (stop, don't proceed)

**If a requested change requires a refactor:**
- Composer must stop
- Composer must report why the change requires a refactor
- Composer must not proceed without explicit authorization

## Copy/Paste Prompt Set (Canonical)

### 1) Phase Kickoff Prompt

**When to use:** At the start of each phase, before making any changes.

**Exact text:**
```
You are implementing Phase [N] of the V6 MVP build.

Phase [N] Objective: [paste objective from phase definition]

Before making any changes:
1. Restate the phase objective in your own words
2. List all files/surfaces that will be touched
3. Propose the smallest change set that achieves the objective
4. Confirm no changes outside the phase scope

Only proceed after confirming scope.
```

### 2) Surgical Implementation Prompt

**When to use:** When implementing a specific feature within a phase.

**Exact text:**
```
Implement [specific feature] for Phase [N].

Requirements:
- Only implement what Phase [N] requires
- Use minimal diffs
- Do not refactor unrelated code
- Do not add features outside phase scope
- Verify against Phase [N] checklist after implementation

If this requires changes outside Phase [N], stop and report why.
```

### 3) Verification Prompt

**When to use:** After implementing a feature, before moving to next feature.

**Exact text:**
```
Generate a step-by-step manual test plan for [feature].

Include:
- Exact steps to test the feature
- Expected behavior at each step
- Edge cases to verify
- How to confirm Phase [N] checklist items

Do not proceed to next feature until this test plan is executed and passes.
```

### 4) Regression Guard Prompt

**When to use:** Before moving to next phase, or when making changes that might affect previous phases.

**Exact text:**
```
Before proceeding, verify invariants remain true:

1. List what could break from recent changes
2. For each potential breakage, describe how to verify it still works
3. Confirm all previous phase checklists still pass
4. If any checklist fails, stop and fix before proceeding

Do not proceed if previous phases are broken.
```

## Stop Conditions (Anti-Vibe-Coding)

**If Composer proposes changes outside current phase:**
- STOP
- Do not implement
- Report why the change is outside scope
- Request explicit authorization if change is needed

**If Composer proposes refactors:**
- STOP
- Do not implement
- Report why refactor is needed
- Request explicit authorization

**If tests fail twice in a row without narrowing:**
- STOP
- Switch to "Diagnosis Mode"
- Do not continue implementing new features
- Focus on reproducing and fixing the bug

**If a single checklist item cannot be verified within 2 hours:**
- STOP
- Escalate to human review
- Do not proceed to next item
- Document what was attempted

### Diagnosis Mode Prompt

**When to use:** When a bug appears and standard fixes aren't working.

**Exact text:**
```
DIAGNOSIS MODE: We have a bug that needs fixing.

Bug description: [describe the bug]

Your task:
1. Reproduce the bug (describe exact steps)
2. Identify the smallest failing surface (which component/API/file)
3. Propose 1-2 minimal fixes (smallest possible changes)
4. Add a verification step (how to confirm fix works)

Do not:
- Refactor unrelated code
- Add new features
- Change architecture

Focus only on fixing this specific bug with minimal changes.
```

## Style Requirements

- Write like an internal Google execution appendix: crisp, checklist-driven, minimal
- Do not mention "we'll figure it out later" — every decision is explicit
- No code examples
- No file paths
- No implementation details beyond "touched surfaces"
- Keep it tight and practical: goal is to ship V6 with Composer prompts that close loops quickly

---

# Appendix B — Product Perception & Marketability Audit (Non-Normative)

**Purpose:** This appendix records an external design and marketability audit of Threadline V6.1. It is informative, not binding. It does not modify product guarantees or UI constraints. It exists to guide visual design, language, and positioning decisions.

## 1. First-Impression Audit

**First 30 seconds:**

The user opens Threadline. They see a chat interface. Composer is focused. They can type immediately.

**What feels good:**

- Instant recognition. "I know what this is."
- No cognitive load. No decisions required.
- The product respects their time. It doesn't ask them to learn anything before using it.
- There's a quiet confidence in showing less.

**What feels unfamiliar:**

- No onboarding, no explanation. This is intentional but may cause a fleeting "is this it?" moment.
- The absence of a dashboard or feature showcase may feel like something is missing (until they realize nothing is missing).
- The "Select chats" affordance is subtle. Users familiar with ChatGPT may not notice it because ChatGPT has no equivalent.

**What might cause hesitation:**

- "What makes this different from ChatGPT?" There's no immediate answer visible in the UI.
- First-time users cannot see the value proposition. They must use it first.
- The thread switcher shows past chats, but nothing indicates these can become "Sources." The latent power is invisible.

**Net first impression:**

Clean, fast, familiar. But the differentiation is hidden. Users must trust that something will emerge.

## 2. Marketability Check

**Can this be explained in one sentence?**

Yes: "Chat with AI, then save conversations as Sources to ground future thinking."

Alternative: "Your chats become your research."

The sentence works, but it requires the user to imagine the second step before they've experienced the first.

**Does it have a clear "why would I use this again tomorrow?"**

Partially. The return trigger is:

- "I want to continue a conversation" (same as ChatGPT)
- "I want to build on something I saved" (unique to Threadline)

The second trigger only activates *after* the user creates their first Source. Before that, Threadline is functionally indistinguishable from ChatGPT in daily use.

**Risk:** The value proposition is back-loaded. Users must discover it through behavior, not explanation.

**Does the absence of dashboards/suggestions feel intentional or empty?**

Intentional, but only to users who have already experienced dashboard fatigue elsewhere. To users encountering Threadline as their first AI chat tool, it may feel "unfinished" rather than "focused."

The absence is a feature for power users. It may be a liability for first-time evaluators who are deciding in 60 seconds whether to stay.

## 3. Taste & Visual Posture

**Does the interaction posture feel modern?**

Yes. The chat-first, zero-chrome approach is aligned with the current moment in software design. It echoes:

- Arc browser (invisible until needed)
- Linear (dense but calm)
- iA Writer (confident simplicity)

It does *not* feel like:

- Notion (feature-rich, exploration-driven)
- Obsidian (power-user, graph-first)
- Evernote (legacy, cluttered)

**Does it feel heavy or light?**

Light. Almost too light. The product has gravitas in theory, but the visible surface is minimal. This is a deliberate trade-off: the weight should emerge through use, not through UI.

**Does it feel like a thinking tool or a workflow tool?**

Thinking tool. The absence of automation, templates, or workflows reinforces this. There's no "pipeline" feeling. It's more like a notebook than a project management tool.

**Does anything feel like "enterprise software"?**

No. The product explicitly avoids:

- Settings overload
- Admin panels
- "Organization" features
- Export/import wizards
- Permission dialogs

It feels personal. It feels like it belongs to the user.

## 4. Constraint Tension Analysis

**Tension 1: Discoverability vs. Minimalism**

The constitution forbids onboarding, feature discovery prompts, and suggestions. This means the "Select chats" affordance must be noticed organically. Users who never notice it will never experience Threadline's core differentiator.

**Risk:** A significant portion of users may churn before discovering Sources.

**Mitigation (within constitution):** The affordance could be made more visually present without becoming a CTA. But this is a design execution question, not a constitutional one.

**Tension 2: Empty State vs. Value Signal**

When a user has no conversations and no Sources, the product shows an empty chat. This is correct per the constitution. But it offers no signal of what's possible.

**Risk:** Users may perceive Threadline as "ChatGPT clone" rather than "ChatGPT + knowledge layer."

**Mitigation (within constitution):** The thread switcher and Source library, even when empty, could carry subtle labels that signal their purpose ("Your Sources will appear here"). This is allowed — it's not a suggestion, just a label.

**Tension 3: Delayed Gratification**

The product's value compounds over time. The first session feels like ChatGPT. The second session (if they create a Source) feels different. The fifth session (if they attach and layer Sources) feels transformative.

**Risk:** Users who don't reach session 5 will never experience the product's true value.

**This is not a bug. It's a deliberate design choice.** But it does mean Threadline requires trust and patience from users. This is a high bar in a market conditioned by instant gratification.

**Tension 4: "Select chats" feels like a dead end (at first)**

The affordance says "Select chats" but there's no visible payoff until the user follows through. If they click it, see the selection surface, and abandon without previewing, they may not understand what they missed.

**Risk:** Partial exploration leaves users confused about the product's purpose.

## 5. Language & Naming Audit

| Term | Evaluation |
|------|------------|
| **Chat** | Natural. Universally understood. No change needed. |
| **Select chats** | Functional but slightly clinical. "Select conversations" is longer but warmer. "Pick chats to save" is clearer but longer. Acceptable as-is. |
| **Source** | Strong but abstract. Users will not immediately know what a Source is. This is acceptable — the term gains meaning through use. The risk is that "Source" sounds like a data term (source file, data source). Alternative: "Note" (too generic), "Synthesis" (too academic), "Artifact" (too technical). **Recommendation: Keep "Source."** It's distinctive and earnable. |
| **Preview** | Perfect. Universally understood. Implies "not yet saved." No change needed. |
| **Attach** | Slightly technical. "Use this Source" or "Include" might feel warmer. However, "Attach" is precise and avoids ambiguity. Acceptable as-is. |

**Overall:** The language is functional and honest. It's not poetic, but it's clear. The product does not over-promise.

## 6. Google Bar Test

**Would a Google product ship something with this interaction posture?**

Yes, but it would be debated.

**What would reviewers debate internally:**

1. "Is the value proposition visible enough? Or are we relying too much on user discovery?"
2. "Will first-time users understand what makes this different from ChatGPT?"
3. "The 'Select chats' affordance is subtle. Should it be more prominent without becoming a CTA?"
4. "Are we under-indexing on delight in favor of purity?"
5. "Should the empty state do more to signal the product's potential?"

**What would they NOT debate:**

1. The interaction posture is sound. Chat-first is correct.
2. The guarantees are correct. No silent reuse, no auto-save, explicit preview.
3. The product is honest. It doesn't over-promise.
4. The minimalism is defensible. It's not accidental — it's principled.
5. The product respects user agency. This is a Google value.

## Summary

### A) Strengths (What Clearly Works)

- **Instant familiarity.** Users can start immediately.
- **Honest interaction posture.** No manipulation, no dark patterns.
- **Respects user agency.** The user is always in control.
- **Calm and focused.** No feature overload.
- **Earnable depth.** The product rewards repeated use.
- **Clear guarantees.** Users can trust what the system will and won't do.

### B) Risks (What Could Hurt Adoption)

- **Invisible differentiation.** First-time users may not see what makes Threadline unique.
- **Delayed value.** The "aha" moment requires multiple sessions.
- **Subtle affordance.** "Select chats" may be missed entirely.
- **Trust required.** Users must believe something will emerge before they experience it.
- **Comparison risk.** Users evaluating quickly may dismiss it as "just another ChatGPT."

### C) Tensions (Where Theory vs. Delight Pull Apart)

| Theory | Delight |
|--------|---------|
| No onboarding | Users may not discover core features |
| No suggestions | New users may feel unsupported |
| No dashboard | First impression may feel empty |
| Subtle affordances | Users may miss available actions |
| Minimalism | May feel barren rather than focused |

These tensions are real but not fatal. They are the cost of principled design. The question is whether the long-term trust and clarity are worth the short-term adoption friction.

### D) Naming Feedback

- **"Source"** is the only term that carries risk. It's abstract, but it's distinctive. Keep it.
- **"Attach"** is functional. Could be warmer ("Include"), but precision wins.
- **All other terms are natural and require no change.**

### E) One-Paragraph Verdict

This product would ship. It is principled, honest, and respectful of users. The interaction posture is clean and modern. The guarantees are sound. The minimalism is defensible. However, reviewers would flag the discoverability gap: the product's core value (Sources) is invisible until users cross a behavioral threshold. This is not a flaw in the design — it's a trade-off the team has accepted. The product bets on trust over spectacle, depth over breadth, and earned understanding over forced onboarding. This is a defensible bet, but it requires confidence in the target audience's patience and intelligence. If the team believes in that audience, this ships. If the team is chasing mass adoption on day one, this needs a compromise the constitution does not currently allow.

---

**This audit does not propose constitutional changes. All V6.1 guarantees and constraints remain in force.**
