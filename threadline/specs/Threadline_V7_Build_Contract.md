# Threadline V7 Build Contract

**Version:** 7.0 (Final)  
**Status:** BINDING FOR IMPLEMENTATION  
**Date:** 2026-01-30

---

## 1. Product Surfaces

V7 has exactly four surfaces. No others are permitted.

| Surface | Route | Purpose | Primary Action | Secondary Actions |
|---------|-------|---------|----------------|-------------------|
| **Chat** | `/c/[threadId]` | Conversation with AI | Send message | Attach Source, Select content |
| **Selection** | Modal/overlay | Choose content for Source creation | Generate preview | Cancel |
| **Preview** | Modal/overlay | Review before saving Source | Save as Source | Revise, Discard |
| **Source View** | Drawer or inline | Read attached Source content | Close | Detach |

**Landing:** Authenticated users always land at `/c/[threadId]`. If no thread exists, one is created automatically. The composer is focused. There is no dashboard, no suggestion grid, no home page.

---

## 2. Core Loop Definition

**Chat → Select → Preview → Save → Attach → Think With → Repeat**

| Step | User Action | System Response | Persisted |
|------|-------------|-----------------|-----------|
| **Chat** | Types message, presses Send | Inserts user message, generates assistant reply, displays both | Messages in `messages` table |
| **Select** | Clicks "Select content", checks messages/threads | Shows selection UI with checkboxes | Nothing (transient) |
| **Preview** | Clicks "Generate Preview" | LLM synthesizes selected content into Source draft | Nothing (transient) |
| **Revise** | Enters revision prompt, clicks "Revise" | LLM regenerates draft with revision | Nothing (previous draft held in memory for Revert) |
| **Save** | Clicks "Save Source" | Inserts Source with provenance links | Source in `sources` table, links in `source_threads` |
| **Attach** | Opens Source picker, clicks "Attach" | Adds Source to thread's attached list | Link in `thread_sources` table |
| **Think With** | Sends message in thread with attached Source | Assistant reply uses Source content as context | Message in `messages` table |

Nothing is saved without explicit user action. Nothing is attached automatically.

---

## 3. Data Model

### Entities

**threads**
- `id` (uuid, PK)
- `user_id` (uuid, FK → auth.users, NOT NULL)
- `title` (text, default "New chat")
- `created_at`, `updated_at`, `last_activity_at` (timestamptz)
- `summary` (text, nullable — internal, for recall)
- `archived` (boolean, default false)

*Invariant:* A thread always belongs to exactly one user. RLS enforces `user_id = auth.uid()`.

**messages**
- `id` (uuid, PK)
- `user_id` (uuid, FK → auth.users, NOT NULL)
- `thread_id` (uuid, FK → threads, NOT NULL)
- `role` ('user' | 'assistant')
- `content` (text)
- `created_at` (timestamptz)

*Invariant:* Messages are immutable after creation. User can only access messages where `user_id = auth.uid()`.

**sources**
- `id` (uuid, PK)
- `user_id` (uuid, FK → auth.users, NOT NULL)
- `title` (text)
- `page_draft` (jsonb — structured content)
- `created_at`, `updated_at` (timestamptz)

*Invariant:* Sources are immutable after creation. To revise, user creates a new Source.

**source_threads** (Provenance)
- `id` (uuid, PK)
- `user_id` (uuid, FK)
- `source_id` (uuid, FK → sources)
- `thread_id` (uuid, FK → threads)
- UNIQUE(source_id, thread_id)

*Meaning:* "This Source was created FROM these threads." Provenance links. Created at Source save time. Read-only after creation.

**thread_sources** (Attachment)
- `id` (uuid, PK)
- `user_id` (uuid, FK)
- `thread_id` (uuid, FK → threads)
- `source_id` (uuid, FK → sources)
- UNIQUE(thread_id, source_id)

*Meaning:* "This Source is attached TO this thread." The assistant sees attached Sources when generating replies. User can attach/detach freely.

### Provenance Rules

- When a Source is saved, `source_threads` records which threads were selected.
- Provenance is visible: Source view shows origin thread titles as links.
- Provenance is immutable: cannot be edited after save.

### Attached Sources (Operational)

When generating a reply in thread T:
1. Query `thread_sources WHERE thread_id = T` → get source_ids
2. Fetch Source content for each
3. Include Source content in LLM context (after system prompt, before conversation)
4. Display attached Sources as chips in thread header

---

## 4. UI Constitution (V7)

### Chat-First Layout

- Full-height flex container: left rail (280px) + main pane (flex-1)
- Main pane: header (thread title, attached Sources) + message list (scroll) + composer (sticky bottom)
- Composer auto-focuses on thread load

### Left Rail Rules

**Must show:**
- App name ("Threadline")
- Thread list (sorted by `last_activity_at` desc)
- "New Chat" button
- "Sign Out" action

**Must NOT show:**
- Dashboard link
- Suggestion cards
- "Create Source" button
- Pages/Sources list (Sources are accessed from thread context)
- Analytics or stats

### Naming Rules

- **Thread title:** Auto-generated from first user message (≤50 chars). User-editable.
- **Source title:** LLM-generated from content (≤50 chars). User can edit before save.
- No long titles. Truncate with ellipsis if exceeded.

### Empty States

| State | Copy |
|-------|------|
| No messages in thread | "Start typing to begin the conversation" |
| No threads exist | Create one automatically, land in it |
| No attached Sources | Show nothing (not "No Sources attached") |
| Selection with nothing selected | "Select content to create a Source" |

### Error States

- Errors display inline, one sentence, with Retry button
- No modals for errors
- No toast notifications

---

## 5. Interaction Flows

### A) First-Time User After Login

1. **Entry:** User completes magic-link auth, lands at `/`
2. **System:** Calls `ensureFirstThread(userId)` → creates thread if none exist
3. **System:** Redirects to `/c/[threadId]`
4. **Exit:** User sees empty chat with focused composer

### B) Create New Chat Thread

1. **Entry:** User is in any `/c/[threadId]` view
2. **User:** Clicks "New Chat" in left rail
3. **System:** POST to create thread, redirect to `/c/[newThreadId]`
4. **Exit:** Empty chat with focused composer

### C) Send Message in Existing Thread

1. **Entry:** User is in `/c/[threadId]` with composer focused
2. **User:** Types message, presses Enter or clicks Send
3. **System:** Insert user message (optimistic), show "Thinking..." indicator
4. **System:** Generate assistant reply, insert, display
5. **System:** Update `thread.last_activity_at`
6. **Exit:** Both messages visible, composer cleared and focused

### D) Select Content to Create Source

1. **Entry:** User is in thread with messages
2. **User:** Clicks "Select content" affordance (subtle, in header or menu)
3. **System:** Opens Selection modal showing messages/threads with checkboxes
4. **User:** Checks desired content
5. **User:** Optionally enters intent prompt ("Summarize as project brief")
6. **User:** Clicks "Generate Preview"
7. **Exit:** Preview modal opens

### E) Preview and Edit Before Saving

1. **Entry:** Preview modal is open with generated Source draft
2. **User:** Reviews rendered content (title, sections, highlights)
3. **User (optional):** Enters revision prompt, clicks "Revise" → draft regenerates
4. **User (optional):** Clicks "Revert" → returns to previous draft
5. **User:** Clicks "Save Source"
6. **System:** Insert Source, insert `source_threads` links
7. **Exit:** Preview closes, success indicator, Source now available for attachment

### F) Attach/Detach Sources to Thread

1. **Entry:** User is in thread, clicks "Attach Source" (in header or menu)
2. **System:** Opens Source picker (list of user's Sources)
3. **User:** Clicks Source to attach (or checkboxes + confirm)
4. **System:** Insert `thread_sources` row
5. **Exit:** Source appears as chip in thread header
6. **Detach:** User clicks X on chip → delete `thread_sources` row → chip disappears

### G) Use Attached Sources in Reply Generation

1. **Entry:** Thread has one or more attached Sources (visible as chips)
2. **User:** Sends message
3. **System:** Build context: system prompt + Source content + recent messages
4. **System:** Generate reply with Source context
5. **Exit:** Reply visible, may reference Source content naturally

### H) Delete a Source

**Not in V7.** Sources are immutable. User can create new Sources but cannot delete existing ones. (Deletion may be added post-MVP if needed.)

### I) Delete a Thread

**Not in V7.** Threads can be archived (`archived = true`) but not deleted. Archived threads are hidden from default list but data persists.

---

## 6. Animation & Motion Rules

1. **Duration:** All transitions 150ms unless specified
2. **Easing:** `ease-out` for enters, `ease-in` for exits
3. **Left rail collapse/expand:** 200ms, width animates, content fades
4. **Modal enter:** Fade in (opacity 0→1) + scale up (0.95→1), 150ms
5. **Modal exit:** Fade out + scale down, 100ms
6. **Message appear:** Fade in, 100ms (no slide)
7. **Chip appear/remove:** Fade, 100ms
8. **Loading indicator:** Pulse opacity (0.5↔1), 1s loop
9. **Button press:** Scale down to 0.98, 50ms
10. **No parallax, no bounce, no spring physics**

---

## 7. Copy Deck

### Actions

| Element | Copy |
|---------|------|
| Send button | "Send" |
| New chat button | "New Chat" |
| Select content | "Select content" |
| Generate preview | "Generate Preview" |
| Save source | "Save Source" |
| Attach source | "Attach" |
| Detach source | (X icon, no text) |
| Revise draft | "Revise" |
| Revert draft | "Revert" |
| Discard draft | "Discard" |
| Sign out | "Sign Out" |

### Empty States

| State | Copy |
|-------|------|
| Empty thread | "Start typing to begin the conversation" |
| No Sources to attach | "No Sources yet. Create one by selecting content from a conversation." |
| Selection empty | "Select messages or threads to include" |

### Labels

| Element | Copy |
|---------|------|
| Left rail header | "Threadline" |
| Threads section | "Conversations" |
| Attached Sources | "Using:" (followed by chips) |
| Preview title | "Preview" |
| Source picker title | "Attach a Source" |

### Errors

| Error | Copy |
|-------|------|
| Send failed | "Failed to send. Retry?" |
| Load failed | "Failed to load. Retry?" |
| Save failed | "Failed to save. Retry?" |

---

## 8. Implementation Slices

### Slice 1: Auth + Chat-First Landing

**Done when:**
- Magic-link login works
- Authenticated user lands directly at `/c/[threadId]`
- Unauthenticated user redirects to `/login`
- No dashboard visible anywhere
- Composer is focused on load

**Files touched:**
- `middleware.ts`
- `app/page.tsx`
- `app/login/page.tsx`
- `app/auth/callback/route.ts`
- `lib/supabase/*`

**APIs needed:**
- `POST /api/db/ensure-thread`

**Manual tests:**
1. Visit `/` unauthenticated → redirects to `/login`
2. Complete login → lands at `/c/[threadId]` with focused composer
3. Refresh → still at thread, still authenticated

---

### Slice 2: Threads + Messages Persistence

**Done when:**
- User can send message, see assistant reply
- Messages persist on refresh
- Thread list updates in left rail
- Different users see different threads (RLS isolation)

**Files touched:**
- `lib/db.ts`
- `app/api/db/threads/route.ts`
- `app/api/db/threads/[threadId]/route.ts`
- `app/api/db/threads/[threadId]/messages/route.ts`
- `app/c/[threadId]/page.tsx`
- `components/chat/ChatLeftRail.tsx`

**APIs needed:**
- `GET /api/db/threads`
- `POST /api/db/threads`
- `GET /api/db/threads/[threadId]`
- `GET /api/db/threads/[threadId]/messages`
- `POST /api/db/threads/[threadId]/messages`

**Manual tests:**
1. Send message → appears with reply
2. Refresh → messages still there
3. Incognito with different user → sees empty state, not first user's threads

---

### Slice 3: Save as Source with Preview

**Done when:**
- User can select messages from current thread
- User can generate preview
- User can revise preview
- User can save as Source
- Source appears in Source picker
- Provenance stored (`source_threads`)

**Files touched:**
- `app/c/[threadId]/page.tsx` (add selection UI)
- `components/source/SelectionModal.tsx` (new)
- `components/source/PreviewModal.tsx` (new)
- `lib/db.ts` (add Source functions)
- `app/api/db/sources/route.ts`
- `app/api/db/sources/preview/route.ts`

**APIs needed:**
- `POST /api/db/sources/preview` (generate draft)
- `POST /api/db/sources` (save)
- `GET /api/db/sources` (list for picker)

**Manual tests:**
1. Select messages → generate preview → see rendered draft
2. Revise → draft updates
3. Save → modal closes, Source exists
4. Refresh → Source still exists

---

### Slice 4: Attach Sources + Context Injection

**Done when:**
- User can attach Source to thread
- Attached Sources visible as chips in header
- User can detach Source
- Assistant replies use attached Source content
- Provenance visible when viewing Source

**Files touched:**
- `app/c/[threadId]/page.tsx` (add attach UI, chips)
- `components/source/AttachModal.tsx` (new)
- `components/source/SourceChip.tsx` (new)
- `lib/db.ts` (add attach/detach, getAttachedSources)
- `app/api/db/threads/[threadId]/messages/route.ts` (inject context)
- `app/api/db/threads/[threadId]/sources/route.ts` (attach/detach)

**APIs needed:**
- `GET /api/db/threads/[threadId]/sources` (list attached)
- `POST /api/db/threads/[threadId]/sources` (attach)
- `DELETE /api/db/threads/[threadId]/sources/[sourceId]` (detach)

**Manual tests:**
1. Attach Source → chip appears in header
2. Send message → reply references Source content appropriately
3. Detach Source → chip disappears
4. Send message → reply no longer has Source context

---

## Appendix: What V7 Removes from V6.1

- **Suggestion system:** No suggestion cards, no LLM-generated suggestions, no heuristic bundles
- **Dashboard:** No `/v4` home, no multi-card surface
- **Source Library as surface:** Sources accessed only via attach picker, not standalone list
- **"Create Source" button:** No global CTA; Source creation is downstream of selection
- **Page terminology:** All user-facing text uses "Source", internal uses "Artifact" only in storage

---

**End of Contract**
