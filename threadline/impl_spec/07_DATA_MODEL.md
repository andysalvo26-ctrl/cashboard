# Data Model Implementation

## Current Storage System

### File-Based JSON Storage
**Files:**
- `threads.json`: Thread records
- `messages.json`: Message records
- `artifacts.json`: Artifact (Page) records
- `artifact_items.json`: Legacy artifact items (excerpts, notes)

**Storage Layer:**
- `lib/safe-fs.ts`: Atomic writes, in-process mutex, Zod validation
- `safeRead()`: Reads file with Zod schema validation, returns fallback on error
- `safeWrite()`: Atomic write (temp file + rename), mutex-protected

**Gaps:**
- No database (MVP spec doesn't require it, file-based is acceptable)
- No migrations system (add fields incrementally, Zod handles backward compatibility)

## Thread Model

### Current Implementation
**File:** `lib/threads.ts`

**Interface:**
```typescript
export interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number; // Kept for backward compatibility
  lastActivityAt: number; // Used for sorting
  attachedPageIds?: string[]; // Array of artifact/page IDs
  archived?: boolean; // Soft delete flag
  modelPreset?: 'fast' | 'balanced' | 'deep';
  model?: string; // DEPRECATED: Legacy field
}
```

**MVP Spec Requires:**
```typescript
{
  id: string;              // ✅ Exists
  title: string;           // ✅ Exists (optional per spec)
  summary: string;         // ❌ Missing
  messages: relation;     // ✅ Exists (stored separately)
  createdAt: number;      // ✅ Exists
  updatedAt: number;      // ✅ Exists
  embedding: number[];    // ❌ Missing (optional per spec)
}
```

**Additional Fields (Not in MVP Spec):**
- `lastActivityAt`: Used for sorting (more accurate than `updatedAt`)
- `attachedPageIds`: For Flow B (Pages as context)
- `archived`: Soft delete (not in MVP spec, but useful)
- `modelPreset`: Model selection per thread (not in MVP spec)

**Required Changes:**
- Add `summary?: string` field
- Add `embedding?: number[]` field
- Keep existing fields (they don't conflict with MVP spec)

**Storage:**
- Stored in `threads.json` as `{ [threadId]: Thread }`
- Zod schema: `ThreadSchema` (needs update to include `summary`, `embedding`)

## Message Model

### Current Implementation
**File:** `lib/threads.ts`

**Interface:**
```typescript
export interface Message {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}
```

**MVP Spec Requires:**
```typescript
{
  id: string;              // ✅ Exists
  threadId: string;       // ✅ Exists (FK)
  role: 'user' | 'assistant'; // ✅ Exists
  content: string;        // ✅ Exists (markdown or plaintext per spec)
  createdAt: number;      // ✅ Exists
}
```

**Gaps:**
- None — Message model matches MVP spec exactly

**Storage:**
- Stored in `messages.json` as `{ [messageId]: Message }`
- Zod schema: `MessageSchema` (already correct)

## Page (Artifact) Model

### Current Implementation
**File:** `lib/artifacts.ts`

**Interface:**
```typescript
export interface Artifact {
  id: string;
  title: string;
  pageDraft?: PageDraft; // Newest format: doc-like structure
  blocks?: Block[]; // Legacy: structured blocks with citations
  markdown?: string; // Legacy: markdown content
  citations?: Citation[]; // Legacy: citation metadata
  createdAt: number;
  updatedAt: number;
}
```

**MVP Spec Requires:**
```typescript
{
  id: string;                    // ✅ Exists
  title: string;                 // ✅ Exists (optional per spec)
  contentMarkdown: string;      // ⚠️ Exists as pageDraft (structured, not raw markdown)
  sourceThreadIds: string[];    // ❌ Missing
  createdAt: number;            // ✅ Exists
  updatedAt: number;            // ✅ Exists
  embedding: number[];           // ❌ Missing (optional per spec)
}
```

**Content Format:**
- MVP spec says `contentMarkdown` (raw markdown string)
- Current implementation uses `pageDraft` (structured JSON that renders to markdown)
- This is acceptable — structured format is better for citations and revision
- `PageDraftRenderer` component renders `pageDraft` to markdown in UI

**Required Changes:**
- Add `sourceThreadIds?: string[]` field (track which threads were used to create Page)
- Add `embedding?: number[]` field (optional, for reuse and search)
- Store `sourceThreadIds` when Page is created (from `threadIds` in preview request)

**Storage:**
- Stored in `artifacts.json` as `{ [artifactId]: Artifact }`
- Zod schema: `ArtifactSchema` (needs update to include `sourceThreadIds`, `embedding`)

## Suggestion Model

### Current Implementation
**File:** `lib/thread-bundles.ts`

**Interface:**
```typescript
export interface ThreadBundle {
  threads: Thread[];
  score: number;
  label: string;
  sharedKeywords: string[];
}
```

**MVP Spec Requires:**
```typescript
{
  id: string;                    // ❌ Missing
  label: string;                 // ✅ Exists
  description: string;          // ❌ Missing
  defaultPrompt: string;        // ❌ Missing
  preselectedThreadIds: string[]; // ✅ Exists as threads[]
  topicChip?: string;           // ❌ Missing
}
```

**Note:** Suggestions are ephemeral (recomputed on each dashboard load)
- Not stored in database/file
- Generated on-demand
- MVP spec says "may be materialized for UI speed" (optional caching)

**Required Changes:**
- Add `id` field (generate unique ID per bundle)
- Add `description` field
- Add `defaultPrompt` field
- Add `topicChip?: string` field
- Keep `score` and `sharedKeywords` for internal use (not exposed)

## Relational Notes

### Messages Belong to Thread
**Status:** ✅ Implemented
- `Message.threadId` references `Thread.id`
- `getThreadMessages(threadId)` filters messages by `threadId`
- No foreign key constraints (file-based storage)

### Pages Link to Multiple Threads
**Status:** ⚠️ Partially implemented
- Pages can cite threads via `pageDraft.sources[]` (threadId + messageIds)
- Missing `sourceThreadIds` field on Artifact (should track which threads were used to create Page)
- No join table needed (array field is sufficient)

**Required Changes:**
- Add `sourceThreadIds` to Artifact interface
- Store when Page is created (from preview request `threadIds`)

### Embeddings Are Nullable
**Status:** ✅ Implemented (fields don't exist yet, but will be optional)
- `Thread.embedding?: number[]` (optional)
- `Artifact.embedding?: number[]` (optional)
- Used only when available (graceful degradation)

### Revisions, Authorship, Tags Out of Scope
**Status:** ✅ Correct
- No revision history (MVP spec says out of scope)
- No authorship metadata (single-user mode)
- No tags (MVP spec says out of scope)

## Data Model Alignment Summary

### Thread
- ✅ All required fields exist (except `summary`, `embedding`)
- ⚠️ Need to add `summary?: string`
- ⚠️ Need to add `embedding?: number[]`

### Message
- ✅ All required fields exist
- ✅ Matches MVP spec exactly

### Page (Artifact)
- ✅ All required fields exist (except `sourceThreadIds`, `embedding`)
- ⚠️ `contentMarkdown` exists as structured `pageDraft` (acceptable)
- ⚠️ Need to add `sourceThreadIds?: string[]`
- ⚠️ Need to add `embedding?: number[]`

### Suggestion (Bundle)
- ⚠️ Missing `id`, `description`, `defaultPrompt`, `topicChip`
- ✅ Ephemeral (not stored, recomputed)

## Storage Schema Updates Required

### Update `lib/threads.ts`
```typescript
export interface Thread {
  // ... existing fields ...
  summary?: string; // NEW
  embedding?: number[]; // NEW
}
```

### Update `lib/artifacts.ts`
```typescript
export interface Artifact {
  // ... existing fields ...
  sourceThreadIds?: string[]; // NEW
  embedding?: number[]; // NEW
}
```

### Update Zod Schemas
- `ThreadSchema` in `lib/threads.ts`: Add `summary`, `embedding` as optional
- `ArtifactSchema` in `lib/artifacts.ts`: Add `sourceThreadIds`, `embedding` as optional
- Schemas are lenient (`.optional()`) so old data remains valid

## Implementation Checklist

- [x] Thread model with id, title, timestamps
- [x] Message model with threadId FK
- [x] Page (Artifact) model with id, title, content, timestamps
- [x] File-based JSON storage
- [x] Atomic writes and mutex protection
- [x] Zod validation on read
- [ ] Add `summary` field to Thread
- [ ] Add `embedding` field to Thread
- [ ] Add `sourceThreadIds` field to Artifact
- [ ] Add `embedding` field to Artifact
- [ ] Update Thread Zod schema
- [ ] Update Artifact Zod schema
- [ ] Store `sourceThreadIds` when Page created
- [ ] Generate `summary` for threads (background job)
- [ ] Compute `embedding` for threads (background job)
