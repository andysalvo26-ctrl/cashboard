# CODE_REBUILD_TRANSLATION_GUIDE.md

Bridge document mapping product invariants to code mechanisms, user actions to function calls, and system boundaries to file/module boundaries.

## Product Invariant → Code Mechanism

### Preview ≠ Commit

**Invariant**: Previews are ephemeral. Commits are persistent.

**Code mechanism**:
- **Preview generation**: `app/api/artifacts/preview/route.ts` → `POST` handler returns `draft` (does not persist)
- **Preview state**: `app/artifacts/new/page.tsx` → `pageDraft` state (React `useState`, ephemeral)
- **Commit**: `app/api/artifacts/route.ts` → `POST` handler calls `createArtifact()` (persists to `artifacts.json`)

**To preserve**: Separate preview endpoint from commit endpoint. Preview state must be React state (not persisted). Commit must require explicit `POST` with selected sections.

### Explicit Context Only

**Invariant**: Context sent to LLM must be explicitly visible to user.

**Code mechanism**:
- **Context building**: `app/api/threads/[threadId]/messages/route.ts` → `buildPageContext(attachedPageIds)` (only includes `attachedPageIds`)
- **Context display**: `app/threads/[threadId]/page.tsx` → Attached Pages shown as chips
- **System prompt**: Includes Page titles: `"The user has attached {N} Page(s) as trusted context: {titles}"`

**To preserve**: `buildPageContext()` must only include `attachedPageIds`. No hidden context from other threads or Pages. System prompt must include Page titles.

### Thread ↔ Page Boundaries

**Invariant**: Threads are raw evidence. Pages are committed thinking.

**Code mechanism**:
- **Thread storage**: `lib/threads.ts` → `threads.json` (never modifies Page content)
- **Page storage**: `lib/artifacts.ts` → `artifacts.json` (never modifies Thread messages)
- **Attachment**: Threads store `attachedPageIds` array (reference only, not content)

**To preserve**: Thread operations (`lib/threads.ts`) must not modify `artifacts.json`. Page operations (`lib/artifacts.ts`) must not modify `threads.json` or `messages.json`. Attachment is reference-only.

### All Content Must Be Cited

**Invariant**: Every committed item must link back to source thread/message.

**Code mechanism**:
- **Legacy format**: `app/api/artifacts/route.ts` → Validates all blocks have `citations` array
- **New format**: `PageDraft.sources` array preserves `threadId` and `messageId`
- **Validation**: `app/api/artifacts/route.ts` → Rejects uncited content (legacy format)

**To preserve**: Legacy format must validate citations. New format must preserve `sources` array. No uncited content allowed (legacy format).

## User Action → Function Calls

### Start New Chat (Flow A)

**User action**: Click "New Chat" button

**Function calls**:
1. `app/page.tsx` → `handleNewChat()` callback
2. `fetch('/api/threads', { method: 'POST' })` → API call
3. `app/api/threads/route.ts` → `POST` handler
4. `lib/threads.ts` → `createThread()` function
5. `lib/safe-fs.ts` → `readThreads()`, `writeThreads()` (file operations)
6. `app/page.tsx` → `router.push('/threads/${threadId}')` (navigation)

**Code path**: Component → API route → Business logic → Storage → Navigation

### Send Message (Flow A)

**User action**: Type message and press Enter

**Function calls**:
1. `app/threads/[threadId]/page.tsx` → `handleSendMessage()` callback
2. `fetch('/api/threads/${threadId}/messages', { method: 'POST' })` → API call
3. `app/api/threads/[threadId]/messages/route.ts` → `POST` handler
4. `lib/threads.ts` → `addMessage(threadId, 'user', content)` (save user message)
5. `lib/threads.ts` → `getThreadMessages(threadId)` (load history)
6. `lib/ai/openai.ts` → `generateChatReply({ messages, model })` (LLM call)
7. `lib/threads.ts` → `addMessage(threadId, 'assistant', content)` (save assistant reply)
8. UI updates with new messages

**Code path**: Component → API route → Save user message → Load history → LLM call → Save assistant reply → UI update

### Create Page (Flow C)

**User action**: Select threads → Generate preview → Select sections → Commit

**Function calls**:
1. `app/artifacts/new/page.tsx` → User selects threads (updates `selectedThreadIds` state)
2. `fetch('/api/artifacts/preview', { method: 'POST' })` → Preview API call
3. `app/api/artifacts/preview/route.ts` → `POST` handler
4. `lib/page-draft.ts` → `generatePageDraftFromThreads()` (loads threads and messages)
5. `lib/ai/openai.ts` → `generatePageDraft()` (LLM call)
6. UI updates with preview (`pageDraft` state)
7. User selects sections (updates `selectedSections` state)
8. `fetch('/api/artifacts', { method: 'POST' })` → Commit API call
9. `app/api/artifacts/route.ts` → `POST` handler
10. `lib/artifacts.ts` → `createArtifact({ title, pageDraft, selectedSections })` (filters sections)
11. `lib/safe-fs.ts` → `writeArtifacts()` (persists)
12. `router.push('/artifacts/${artifactId}')` (navigation)

**Code path**: Component → Preview API → Load data → LLM call → Preview state → Component → Commit API → Filter sections → Persist → Navigation

### Attach Page to Thread (Flow B)

**User action**: Click "Attach Page" → Select Page → Send message

**Function calls**:
1. `app/threads/[threadId]/page.tsx` → User selects Page (updates `attachedPageIds` state)
2. `fetch('/api/threads/${threadId}', { method: 'PATCH' })` → Update thread API call
3. `app/api/threads/[threadId]/route.ts` → `PATCH` handler
4. `lib/threads.ts` → `updateThread()` (updates `attachedPageIds` array)
5. UI updates with attached Page chip
6. User sends message → `fetch('/api/threads/${threadId}/messages', { method: 'POST' })`
7. `app/api/threads/[threadId]/messages/route.ts` → `POST` handler
8. `buildPageContext(thread.attachedPageIds)` → Loads Page content
9. `lib/ai/openai.ts` → `generateChatReply()` with context (LLM call)
10. UI updates with messages

**Code path**: Component → Update thread API → Save attachment → Component → Send message API → Build context → LLM call → UI update

## System Boundary → File/Module Boundary

### Storage Boundary

**Boundary**: File system operations isolated to `lib/safe-fs.ts` and `lib/threads.ts` / `lib/artifacts.ts`.

**Files**:
- `lib/safe-fs.ts`: Low-level file operations (atomic write, mutex, safe read)
- `lib/threads.ts`: Thread/message operations (uses `safe-fs.ts`)
- `lib/artifacts.ts`: Artifact operations (uses `safe-fs.ts`)

**To preserve**: All file operations go through `safe-fs.ts`. Business logic (`threads.ts`, `artifacts.ts`) uses `safe-fs.ts`, not direct `fs` calls.

### LLM Boundary

**Boundary**: LLM operations isolated to `lib/ai/openai.ts`.

**Files**:
- `lib/ai/openai.ts`: LLM client wrapper (OpenAI SDK)
- `lib/ai/model-presets.ts`: Model preset resolution
- `lib/page-draft.ts`: Page draft generation (uses `lib/ai/openai.ts`)

**To preserve**: All LLM calls go through `lib/ai/openai.ts`. No direct OpenAI SDK usage elsewhere.

### API Boundary

**Boundary**: API routes isolated to `app/api/` directory.

**Files**:
- `app/api/threads/route.ts`: Thread CRUD
- `app/api/threads/[threadId]/route.ts`: Thread operations
- `app/api/threads/[threadId]/messages/route.ts`: Message operations
- `app/api/artifacts/route.ts`: Artifact CRUD
- `app/api/artifacts/preview/route.ts`: Preview generation

**To preserve**: All server-side logic in API routes. Components call API routes, not business logic directly.

### UI Boundary

**Boundary**: UI components isolated to `app/` directory (except layouts).

**Files**:
- `app/page.tsx`: Homepage
- `app/threads/[threadId]/page.tsx`: Thread view
- `app/artifacts/[artifactId]/page.tsx`: Page view
- `app/artifacts/new/page.tsx`: Page creation
- `app/components/*.tsx`: Reusable components

**To preserve**: Components call API routes, not business logic directly. Business logic in `lib/` directory.

## Translation Examples

### Example 1: Preserve "Preview ≠ Commit"

**Product requirement**: Previews must not be persisted. Only user-selected content committed.

**Code implementation**:
- Create `POST /api/artifacts/preview` endpoint (does not persist)
- Store preview in React state (`pageDraft` state)
- Create `POST /api/artifacts` endpoint (requires selected sections, persists)
- Filter `pageDraft.sections` to only selected sections before persisting

**Files to modify**:
- `app/api/artifacts/preview/route.ts`: Ensure no persistence
- `app/artifacts/new/page.tsx`: Ensure preview state is React state
- `app/api/artifacts/route.ts`: Ensure only selected sections persisted

### Example 2: Preserve "Explicit Context Only"

**Product requirement**: Context sent to LLM must be explicitly visible to user.

**Code implementation**:
- `buildPageContext()` only includes `attachedPageIds` (no other context)
- Attached Pages displayed as chips before sending message
- System prompt includes Page titles: `"The user has attached {N} Page(s) as trusted context: {titles}"`

**Files to modify**:
- `app/api/threads/[threadId]/messages/route.ts`: Ensure `buildPageContext()` only uses `attachedPageIds`
- `app/threads/[threadId]/page.tsx`: Ensure attached Pages displayed as chips
- System prompt construction: Ensure Page titles included

### Example 3: Implement New Feature (Hypothetical)

**Product requirement**: Add "Export Page as Markdown" feature.

**Translation**:
1. **User action**: Click "Export" button → `handleExport()` callback
2. **API route**: `GET /api/artifacts/[artifactId]/export` → Returns markdown string
3. **Business logic**: `lib/artifacts.ts` → `exportArtifactAsMarkdown(artifactId)` function
4. **Storage**: Reads `artifacts.json` → Converts `pageDraft` to markdown
5. **UI**: Downloads markdown file

**Files to create/modify**:
- `app/api/artifacts/[artifactId]/export/route.ts`: New API route
- `lib/artifacts.ts`: Add `exportArtifactAsMarkdown()` function
- `app/artifacts/[artifactId]/page.tsx`: Add "Export" button

## Summary Table

| Product Concept | Code Mechanism | Files Involved |
|----------------|----------------|---------------|
| Preview ≠ Commit | Separate endpoints + React state | `app/api/artifacts/preview/route.ts`, `app/api/artifacts/route.ts`, `app/artifacts/new/page.tsx` |
| Explicit Context Only | `buildPageContext()` + UI display | `app/api/threads/.../messages/route.ts`, `app/threads/[threadId]/page.tsx` |
| Thread ↔ Page Boundaries | Separate storage files | `lib/threads.ts`, `lib/artifacts.ts` |
| Provenance Preservation | `sources` array in `PageDraft` | `lib/ai/openai.ts`, `lib/artifacts.ts` |
| Atomic Writes | Temp file + rename | `lib/safe-fs.ts` |
| Mutex Serialization | Promise-based mutex | `lib/safe-fs.ts` |
| Safe Reads | Validation + fallback | `lib/safe-fs.ts` |

**Key insight**: Product invariants map to specific code mechanisms. To preserve invariants, preserve the mechanisms. To add features, follow the patterns.
