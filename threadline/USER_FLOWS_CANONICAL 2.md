# USER_FLOWS_CANONICAL.md

The real, end-to-end user flows that work today. No hypotheticals. Only flows that exist.

## Flow A: Start New Chat (Standalone)

**Entry point**: Homepage (`/`) → "New Chat" button

**Steps**:
1. User clicks "New Chat" button
2. System creates new Thread via `POST /api/threads`
3. System navigates to `/threads/{threadId}`
4. User types message in input
5. User presses Enter or clicks Send
6. System calls `POST /api/threads/{threadId}/messages` with user message
7. System builds messages array: `[{ role: 'system', content: 'You are a helpful assistant.' }, ...history, { role: 'user', content }]`
8. System calls OpenAI API (or fails gracefully if `OPENAI_API_KEY` not set)
9. System saves user message and assistant reply to `messages.json`
10. System updates Thread `lastActivityAt`
11. System auto-generates Thread title from first user message if still "New chat"
12. UI displays both messages
13. Chat continues in same Thread

**Failure states**:
- `OPENAI_API_KEY` not set: Returns 500 error, user sees error message
- OpenAI API fails: Returns 500 error, user sees error message
- Network error: Returns 500 error, user sees error message

**Invariants**:
- No Pages attached → no context sent to LLM
- Thread created immediately on first message
- Messages persist across page refresh

## Flow C: Chat → Page Creation

**Entry point**: Homepage (`/`) → "Create Page" button, or Thread page → "Create Page" button

**Steps**:
1. User clicks "Create Page" button
2. System navigates to `/artifacts/new`
3. System loads all Threads via `GET /api/threads`
4. User selects 1+ threads from list (or threads pre-selected via `?threads=id1,id2` query param)
5. User optionally provides intent prompt (e.g., "Synthesis summary")
6. User clicks "Generate Preview" (or auto-generates if `autoGenerate=true` query param)
7. System calls `POST /api/artifacts/preview` with `{ threadIds, intent, format: 'doc' }`
8. System generates `pageDraft` via `generatePageDraftFromThreads()` (calls OpenAI)
9. System displays preview with sections, paragraphs, bullets, highlights
10. User reviews preview, selects/deselects sections via checkboxes
11. System auto-generates title via `POST /api/title-suggestion`
12. User can edit title (max 42 chars)
13. User clicks "Create Page" button (opens commit drawer)
14. User reviews selected sections in commit drawer
15. User clicks "Create Page" in commit drawer
16. System calls `POST /api/artifacts` with `{ title, pageDraft, selectedSections }`
17. System creates Artifact with only selected sections
18. System preserves provenance links in `pageDraft.sources`
19. System navigates to `/artifacts/{artifactId}`

**Failure states**:
- `OPENAI_API_KEY` not set: Preview generation fails, returns 503 error
- OpenAI API fails: Falls back to simple doc blocks (legacy format only)
- No sections selected: Commit button disabled
- Empty title: Commit button disabled

**Invariants**:
- Preview is not persisted until commit
- Only selected sections are persisted
- Unselected sections are discarded
- Provenance links preserved for all committed content

## Flow B: Page → Chat Reuse (Attach Page to Thread)

**Entry point**: Thread page → "Attach Page" button, or Homepage → drag Page card to input

**Steps**:
1. User is on Thread page (`/threads/{threadId}`)
2. User clicks "Attach Page" button (or drags Page card to input)
3. System shows list of available Pages
4. User selects Page(s)
5. System updates Thread `attachedPageIds` via `PATCH /api/threads/{threadId}`
6. System displays attached Pages as chips above input
7. User types message and sends
8. System calls `POST /api/threads/{threadId}/messages`
9. System builds context from attached Pages via `buildPageContext()`
10. System includes Page content in system prompt: `"You are a helpful assistant. The user has attached {N} Page(s) as trusted context: {titles}. ... Attached Page content: {context}"`
11. System sends messages to OpenAI with context
12. System saves messages
13. UI displays messages with context visible (Pages shown as chips)

**Alternative entry**: Create Thread with Page attached
1. User is on Page view (`/artifacts/{artifactId}`)
2. User clicks "New Chat" button
3. System creates Thread with `attachedPageIds: [artifactId]` via `POST /api/threads`
4. System navigates to `/threads/{threadId}`
5. Chat proceeds with Page context

**Failure states**:
- Page not found: Skipped in context building, warning logged
- `OPENAI_API_KEY` not set: Returns 500 error
- OpenAI API fails: Returns 500 error

**Invariants**:
- Only attached Pages included in context
- Context is visible to user (Pages shown as chips)
- No hidden context from other threads or Pages

## Attach/Detach Behavior

**Attach**:
- User selects Page(s) from list
- System updates Thread `attachedPageIds` array
- Pages displayed as chips
- Context included in next message

**Detach**:
- User clicks × on Page chip
- System removes Page ID from `attachedPageIds` array
- System updates Thread via `PATCH /api/threads/{threadId}`
- Context not included in next message

**Invariants**:
- Attach/detach is explicit user action
- Changes persist immediately
- Context updates on next message (not retroactive)

## Failure States

### LLM Missing (`OPENAI_API_KEY` not set)

**Chat (Flow A/B)**:
- `POST /api/threads/{threadId}/messages` returns 500 error
- Error message: "LLM disabled: set OPENAI_API_KEY in .env.local" (dev) or "LLM service unavailable" (prod)
- User sees error toast

**Page Creation (Flow C)**:
- `POST /api/artifacts/preview` returns 503 error
- Error message: "LLM unavailable: OPENAI_API_KEY not set"
- User cannot generate preview
- System does not fall back (new doc format requires LLM)

**Legacy format fallback**:
- If `format: 'legacy'` requested, system falls back to `generateSimpleDocBlocks()` (no LLM)
- Fallback creates basic structure from thread titles and first messages

### Preview Errors

**OpenAI API failure**:
- Preview generation fails
- Error logged, user sees error toast
- User can retry or cancel

**No threads selected**:
- Preview button disabled
- User must select at least one thread

**Empty preview**:
- System validates at least one section exists
- If validation fails, commit button disabled

### Storage Errors

**File corruption**:
- `safeRead()` detects corrupted JSON
- System moves corrupted file to `.corrupt.{timestamp}`
- System returns empty fallback (`{}` or `[]`)
- User sees empty state (no threads/pages)

**Write failure**:
- `safeWrite()` uses atomic write (temp file + rename)
- Mutex prevents concurrent writes
- If write fails, error logged, user sees error toast

**Disk full**:
- Write fails with `ENOSPC` error
- Error logged, user sees error toast
- No data loss (atomic write ensures all-or-nothing)
