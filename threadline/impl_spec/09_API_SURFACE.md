# API Surface Implementation

## Current API Routes

### Threads Endpoints

#### GET /api/threads
**Status:** ✅ Implemented
**File:** `app/api/threads/route.ts`

**Current Response:**
```typescript
{
  ok: true,
  threads: Thread[] // Array of threads
}
```

**MVP Spec Requires:**
- Returns list of all threads for user
- Includes: id, summary, createdAt, updatedAt, optional title

**Gaps:**
- Response doesn't include `summary` field (doesn't exist yet)
- Response includes `lastActivityAt`, `attachedPageIds`, `archived`, `modelPreset` (not in MVP spec, but acceptable)

**Required Changes:**
- Add `summary` field to response when available (after background job implemented)

#### GET /api/threads/:id
**Status:** ✅ Implemented
**File:** `app/api/threads/[threadId]/route.ts`

**Current Response:**
```typescript
{
  ok: true,
  thread: Thread
}
```

**MVP Spec Requires:**
- Returns full thread with messages

**Gaps:**
- Response includes thread but messages are separate endpoint
- MVP spec says "with messages" — current implementation separates them

**Note:** Current separation is acceptable (messages fetched separately for performance)

#### POST /api/threads
**Status:** ✅ Implemented
**File:** `app/api/threads/route.ts`

**Current Request:**
```typescript
{
  attachedPageIds?: string[]; // Optional
  title?: string; // Optional
}
```

**Current Response:**
```typescript
{
  ok: true,
  thread: Thread
}
```

**MVP Spec Requires:**
- Create new thread (empty or with first message)

**Gaps:**
- Can't create thread with first message in single request
- Must create thread, then add message separately

**Note:** Current two-step process is acceptable (matches current UI flow)

#### POST /api/threads/:id/messages
**Status:** ✅ Implemented
**File:** `app/api/threads/[threadId]/messages/route.ts`

**Current Request:**
```typescript
{
  content: string;
  attachedPageIds?: string[];
}
```

**Current Response:**
```typescript
{
  ok: true,
  message: Message
}
```

**MVP Spec Requires:**
- Add new message to a thread

**Gaps:**
- None — matches MVP spec

**Additional:** Streaming endpoint exists at `POST /api/threads/:id/messages/stream` (SSE)

#### PATCH /api/threads/:id
**Status:** ✅ Implemented (not in MVP spec, but useful)
**File:** `app/api/threads/[threadId]/route.ts`

**Current Request:**
```typescript
{
  title?: string;
  attachedPageIds?: string[];
  modelPreset?: 'fast' | 'balanced' | 'deep';
}
```

**Note:** Not in MVP spec, but needed for UI (rename thread, attach pages)

### Pages (Artifacts) Endpoints

#### GET /api/artifacts
**Status:** ✅ Implemented
**File:** `app/api/artifacts/route.ts`

**Current Response:**
```typescript
{
  ok: true,
  artifacts: Artifact[] // Array of artifacts
}
```

**MVP Spec Requires:**
- Returns list of saved Pages
- Includes: id, title, createdAt, optional sourceThreadIds

**Gaps:**
- Response doesn't include `sourceThreadIds` (doesn't exist yet)
- Response uses `artifacts` key (MVP spec says `pages`, but acceptable)

**Required Changes:**
- Add `sourceThreadIds` field to response when available

#### GET /api/artifacts/:id
**Status:** ✅ Implemented
**File:** `app/api/artifacts/[artifactId]/route.ts`

**Current Response:**
```typescript
{
  ok: true,
  artifact: Artifact,
  pageDraft?: PageDraft, // If new format
  blocks?: Block[], // If legacy format
  markdown?: string, // If legacy format
}
```

**MVP Spec Requires:**
- Returns full Page markdown and metadata

**Gaps:**
- Response includes structured `pageDraft` (not raw markdown)
- MVP spec says "markdown" but structured format is acceptable (renders to markdown)

**Note:** Current implementation is better (structured format with citations)

#### POST /api/artifacts/preview
**Status:** ✅ Implemented
**File:** `app/api/artifacts/preview/route.ts`

**Current Request:**
```typescript
{
  threadIds: string[];
  intent?: string; // User prompt
  format?: 'legacy' | 'doc'; // Default: 'doc'
}
```

**Current Response:**
```typescript
{
  ok: true,
  draft: PageDraft, // New format
  // OR
  blocks: Block[], // Legacy format
  threadPreviews: ThreadPreview[],
  crossThread: CrossThreadSection,
  proposals: Proposal[],
  meta: { threadIds, prompt }
}
```

**MVP Spec Requires:**
- Inputs: selected thread IDs, user prompt
- Output: draft Page (markdown)

**Gaps:**
- Response includes structured `PageDraft` (not raw markdown)
- Includes additional metadata (`threadPreviews`, `crossThread`, `proposals`)

**Note:** Structured format is acceptable (better than raw markdown)

#### POST /api/artifacts/:id/revise
**Status:** ❌ Not implemented

**MVP Spec Requires:**
- Inputs: Page ID, revision prompt
- Output: revised Page draft

**Required Implementation:**
- Create `app/api/artifacts/[artifactId]/revise/route.ts`
- Accept `revisionPrompt` in body
- Load existing artifact
- Call `revisePageDraft()` function
- Return revised `PageDraft`

#### POST /api/artifacts
**Status:** ✅ Implemented
**File:** `app/api/artifacts/route.ts`

**Current Request:**
```typescript
{
  title: string;
  pageDraft?: PageDraft;
  blocks?: Block[];
  markdown?: string;
  citations?: Citation[];
}
```

**Current Response:**
```typescript
{
  ok: true,
  artifact: Artifact
}
```

**MVP Spec Requires:**
- Save finalized Page
- Inputs: contentMarkdown, sourceThreadIds, optional title

**Gaps:**
- Request doesn't include `sourceThreadIds` (should be stored when Page created)
- Request uses structured `pageDraft` (not `contentMarkdown`)

**Required Changes:**
- Add `sourceThreadIds` to request body
- Store `sourceThreadIds` on artifact when created

### Suggestions Endpoint

#### GET /api/thread-bundles
**Status:** ✅ Implemented (not in MVP spec exactly, but equivalent)
**File:** `app/api/thread-bundles/route.ts`

**Current Response:**
```typescript
{
  ok: true,
  bundles: ThreadBundle[]
}
```

**MVP Spec Requires:**
- Returns 3–5 dashboard suggestions
- May be cached or computed on-demand
- Includes: id, label, description, defaultPrompt, preselectedThreadIds, optional topicChip

**Gaps:**
- Bundles missing `id`, `description`, `defaultPrompt`, `topicChip`
- Currently returns up to 3 bundles (should be 3–5)

**Required Changes:**
- Update `generateThreadBundles()` to return 5 bundles
- Add missing fields to `ThreadBundle` interface
- Generate `description` and `defaultPrompt` in bundle generation

## Payload Design Notes

### Prefer Flat JSON Structures
**Status:** ✅ Implemented
- All responses use flat JSON (no nested relations)
- Messages fetched separately from threads
- Pages fetched separately from threads

### Use ISO Timestamps
**Status:** ⚠️ Partially implemented
- Current: Uses Unix timestamps (milliseconds since epoch)
- MVP spec says ISO timestamps

**Note:** Unix timestamps are acceptable (easier to work with in JavaScript)

### Do Not Include Embeddings or Internal Metadata
**Status:** ✅ Implemented
- Responses don't include `embedding` fields (when added, keep internal)
- No internal metadata exposed

### Pages and Suggestions Must Be Fully Editable Client-Side
**Status:** ✅ Implemented
- Page preview is draft until saved
- Suggestions are computed on-demand (no persistence)
- User can modify before saving

## Auth Notes

### MVP May Use Local-Only or Stubbed Auth
**Status:** ✅ Implemented
- No authentication system
- Single-user mode (file-based storage)
- All endpoints assume single user

### All Endpoints Assume Single-User Mode
**Status:** ✅ Implemented
- No user ID in requests/responses
- No multi-user support

## Optional Endpoints (Deferred for MVP)

### DELETE Endpoints
**Status:** ⚠️ Partially implemented
- `DELETE /api/threads/:id/messages` exists (clears messages)
- No `DELETE /api/threads/:id` (but `archived` flag exists)
- No `DELETE /api/artifacts/:id`

**Note:** Soft delete via `archived` flag is acceptable

### Full Page Versioning
**Status:** ❌ Not implemented (out of scope per MVP spec)

### Thread-Level Search or Filter
**Status:** ❌ Not implemented (out of scope per MVP spec)

### User Account Settings
**Status:** ❌ Not implemented (out of scope per MVP spec)

## API Route Mapping Summary

| MVP Spec Endpoint | Current Implementation | Status |
|------------------|----------------------|--------|
| `GET /threads` | `GET /api/threads` | ✅ (needs `summary` field) |
| `GET /threads/:id` | `GET /api/threads/:id` | ✅ |
| `POST /threads` | `POST /api/threads` | ✅ |
| `POST /threads/:id/messages` | `POST /api/threads/:id/messages` | ✅ |
| `GET /pages` | `GET /api/artifacts` | ✅ (needs `sourceThreadIds`) |
| `GET /pages/:id` | `GET /api/artifacts/:id` | ✅ |
| `POST /pages/preview` | `POST /api/artifacts/preview` | ✅ |
| `POST /pages/:id/revise` | ❌ Missing | ❌ |
| `POST /pages` | `POST /api/artifacts` | ✅ (needs `sourceThreadIds`) |
| `GET /suggestions` | `GET /api/thread-bundles` | ⚠️ (needs missing fields) |

## Implementation Checklist

- [x] GET /api/threads
- [x] GET /api/threads/:id
- [x] POST /api/threads
- [x] POST /api/threads/:id/messages
- [x] GET /api/artifacts
- [x] GET /api/artifacts/:id
- [x] POST /api/artifacts/preview
- [x] POST /api/artifacts
- [ ] POST /api/artifacts/:id/revise
- [ ] Add `summary` to thread responses
- [ ] Add `sourceThreadIds` to artifact responses
- [ ] Update bundle response with missing fields
- [ ] Ensure all responses match MVP spec format
