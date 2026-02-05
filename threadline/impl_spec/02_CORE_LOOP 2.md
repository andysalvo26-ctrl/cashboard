# Core Loop Implementation

## Current Implementation Status

### Step 1: User Has Multiple Chats (Threads)
**Status:** ✅ Fully implemented

**Implementation:**
- `lib/threads.ts`: `createThread()`, `getAllThreads()`, `getThread()`
- `app/api/threads/route.ts`: `POST /api/threads` creates new thread
- `app/page.tsx`: "New Chat" button calls `handleNewChat()` → creates thread → navigates to `/threads/[threadId]`
- `app/threads/[threadId]/page.tsx`: Chat interface displays messages per thread
- Threads stored in `threads.json` with fields: `id`, `title`, `createdAt`, `updatedAt`, `lastActivityAt`, `attachedPageIds`, `archived`, `modelPreset`

**Gap:** None

### Step 2: Dashboard Surfaces 3–5 Suggestions
**Status:** ⚠️ Partially implemented

**Implementation:**
- `lib/thread-bundles.ts`: `generateThreadBundles(maxBundles: 3)` returns up to 3 bundles
- `app/api/thread-bundles/route.ts`: `GET /api/thread-bundles` calls `generateThreadBundles(3)`
- `app/page.tsx`: Fetches bundles on load, displays in UI
- Bundles use heuristic algorithm (keyword overlap, recency, message similarity)
- No LLM summaries or embeddings used (pure heuristic)

**Gaps:**
- MVP spec requires 3–5 suggestions, current returns up to 3
- Missing `description` and `defaultPrompt` fields on bundles
- Missing `topicChip` field
- No thread summaries used (should use `summary` field when available)
- No embeddings used for semantic similarity

**Required Changes:**
- Update `ThreadBundle` interface in `lib/thread-bundles.ts`:
  ```typescript
  export interface ThreadBundle {
    threads: Thread[];
    score: number;
    label: string;
    description: string; // NEW
    defaultPrompt: string; // NEW
    topicChip?: string; // NEW (optional)
    sharedKeywords: string[];
  }
  ```
- Update `generateThreadBundles()` to generate `description` and `defaultPrompt` from shared keywords and thread titles
- Use thread `summary` field (when available) instead of just titles/messages
- Increase `maxBundles` to 5 in `app/api/thread-bundles/route.ts`

### Step 3: User Clicks Suggestion or Creates Page Manually
**Status:** ✅ Fully implemented

**Implementation:**
- `app/page.tsx`: `handleUseBundle(threadIds)` navigates to `/artifacts/new?threads=${threadIds.join(',')}`
- `app/page.tsx`: "Create Page" button calls `handleCreatePage()` → navigates to `/artifacts/new`
- `app/artifacts/new/page.tsx`: Reads `threads` query param, preselects threads

**Gap:** None

### Step 4: Threads Auto-Selected, User Can Add/Remove
**Status:** ✅ Fully implemented

**Implementation:**
- `app/artifacts/new/page.tsx`: `selectedThreadIds` state (Set<string>)
- Query param `threads` preselects threads on load
- `ThreadSelectorModal` component allows adding/removing threads
- Thread cards show title, message count, last message snippet

**Gap:** None

### Step 5: User Adds Optional Prompt
**Status:** ✅ Fully implemented

**Implementation:**
- `app/artifacts/new/page.tsx`: `intent` state for user prompt
- Query param `prompt` pre-fills intent on load
- Prompt input field always visible and editable
- Prompt is optional (can generate preview without it)

**Gap:** None

### Step 6: System Generates Page Preview
**Status:** ✅ Fully implemented

**Implementation:**
- `app/artifacts/new/page.tsx`: "Generate Preview" button calls `/api/artifacts/preview`
- `app/api/artifacts/preview/route.ts`: `POST /api/artifacts/preview` accepts `threadIds`, `intent`, `format`
- Uses `generatePageDraftFromThreads()` from `lib/page-draft.ts`
- Calls `generatePageDraft()` from `lib/ai/openai.ts`
- Returns `PageDraft` structure: `title`, `one_liner`, `sections[]`, `highlights[]`, `sources[]`, `suggested_followups[]`
- Preview displayed using `PageDraftRenderer` component

**Gap:** None

### Step 7: User Can Revise Page via Follow-Up Prompt
**Status:** ⚠️ Partially implemented

**Implementation:**
- `app/artifacts/new/page.tsx`: Prompt input remains visible after preview generation
- User can change `intent` and click "Generate Preview" again
- This regenerates entire preview (not incremental revision)

**Gaps:**
- No dedicated "Revise" button or API endpoint
- MVP spec requires `POST /pages/:id/revise` endpoint (doesn't exist)
- Current revision regenerates from scratch (doesn't use existing Page as input)

**Required Changes:**
- Create `POST /api/artifacts/[artifactId]/revise` route
- Accept `revisionPrompt` in body
- Load existing artifact, pass to revision function
- Create `revisePageDraft()` function in `lib/page-draft.ts` that takes existing `PageDraft` + prompt
- Update `app/artifacts/new/page.tsx` to use revision endpoint when preview already exists

### Step 8: User Explicitly Saves Page
**Status:** ✅ Fully implemented

**Implementation:**
- `app/artifacts/new/page.tsx`: "Save Page" button in `CommitDrawer`
- Calls `POST /api/artifacts` with `title`, `pageDraft`
- `app/api/artifacts/route.ts`: `POST /api/artifacts` calls `createArtifact()` from `lib/artifacts.ts`
- Saves to `artifacts.json`
- User must explicitly click "Save Page" — no auto-save

**Gap:** None

### Step 9: Saved Page Becomes Reusable Object
**Status:** ✅ Fully implemented

**Implementation:**
- `lib/artifacts.ts`: `createArtifact()` stores artifact with `pageDraft` structure
- `app/api/artifacts/route.ts`: `GET /api/artifacts` lists all artifacts
- `app/threads/[threadId]/page.tsx`: `PromptInput` component accepts `pages` prop
- Pages can be attached via drag-and-drop or attach menu
- Attached pages stored in thread `attachedPageIds` array
- `app/api/threads/[threadId]/messages/route.ts`: `buildPageContext()` includes attached pages in chat context

**Gap:** None

## Entry Points

### Starting New Chat from Scratch
**Status:** ✅ Implemented
- `app/page.tsx`: "New Chat" button → `handleNewChat()` → `POST /api/threads` → navigate to `/threads/[threadId]`
- Dashboard prompt input → `handleSendPrompt()` → creates thread with optional `attachedPageIds` → navigates to thread

### Clicking Dashboard Suggestion
**Status:** ✅ Implemented
- `app/page.tsx`: `handleUseBundle()` → navigate to `/artifacts/new?threads=${threadIds.join(',')}`
- Bundles displayed as cards with "Create Page" button

### Manually Selecting Threads and Prompting "Create Page"
**Status:** ✅ Implemented
- `app/page.tsx`: "Create Page" button → navigate to `/artifacts/new`
- `app/threads/[threadId]/page.tsx`: "Create Page" button → navigate to `/artifacts/new?threads=${threadId}`

## Exit Points

### User Cancels Page Creation
**Status:** ✅ Implemented
- `app/artifacts/new/page.tsx`: Back button or navigation away cancels
- No explicit "Cancel" button (user navigates away)

### User Chooses Not to Save Page After Preview
**Status:** ✅ Implemented
- User can navigate away without clicking "Save Page"
- No auto-save — explicit save required

### User Skips Suggestions and Continues Chatting
**Status:** ✅ Implemented
- Dashboard suggestions are optional
- User can ignore suggestions and use "New Chat" or prompt input

## Failure States

### Preview Generation Fails (LLM Timeout)
**Status:** ✅ Implemented
- `app/api/artifacts/preview/route.ts`: Catches errors, returns `{ ok: false, error: ... }`
- `app/artifacts/new/page.tsx`: Displays error toast, retains user input and thread selection
- User can retry by clicking "Generate Preview" again

### Threads Have No Meaningful Content
**Status:** ⚠️ Partially implemented
- Preview generation will succeed but produce empty/generic content
- No explicit check for "meaningful content" before generating

**Required Changes:**
- Add validation in `generatePageDraftFromThreads()`: check if threads have messages
- Return user-friendly error if all selected threads are empty

### User Prompt Too Vague
**Status:** ⚠️ Not implemented
- No validation or guidance for vague prompts

**Required Changes:**
- Add optional prompt validation in preview endpoint
- Return editable error message with example prompts if prompt is too short/vague

## Implementation Checklist

- [x] Step 1: Multiple chats (threads)
- [x] Step 3: Click suggestion or create manually
- [x] Step 4: Auto-select threads, allow add/remove
- [x] Step 5: Optional prompt input
- [x] Step 6: Generate preview
- [x] Step 8: Explicit save
- [x] Step 9: Reusable Pages
- [ ] Step 2: Dashboard suggestions (needs `description`, `defaultPrompt`, `topicChip`, use summaries/embeddings)
- [ ] Step 7: Page revision (needs dedicated revision endpoint)
- [ ] Failure state: Validate meaningful content
- [ ] Failure state: Validate prompt quality
