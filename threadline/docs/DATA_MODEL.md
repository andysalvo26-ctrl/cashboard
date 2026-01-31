# Data Model

**Last Updated:** 2026-01-30

## Thread

### Type Definition
```typescript
interface Thread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number; // Kept for backward compatibility, not used for sorting
  lastActivityAt: number; // Last time a message was added (used for sorting)
  attachedPageIds?: string[]; // Array of artifact/page IDs for Flow B
  archived?: boolean; // Soft delete flag (defaults to false)
  modelPreset?: 'fast' | 'balanced' | 'deep'; // Model preset for this thread
  model?: string; // DEPRECATED: Legacy field, kept for migration only
}
```

**Verified in code:** `lib/threads.ts` (lines 7-17)

### Storage
- **File:** `threads.json` (process working directory)
- **Structure:** `{ [threadId]: Thread }` (object keyed by thread ID)
- **Verified in code:** `lib/threads.ts` (lines 4, 27-29, 35-45)

### ID Format
- **Pattern:** `thread_${Date.now()}_${randomString}`
- **Example:** `thread_1704067200000_abc123xyz`
- **Verified in code:** `lib/threads.ts` (line 73)

### Required Fields
- `id`, `title`, `createdAt`, `updatedAt`, `lastActivityAt`
- **Verified in code:** `lib/threads.ts` (lines 76-86)

### Optional Fields
- `attachedPageIds`, `archived` (defaults to `false`), `modelPreset` (defaults to `'balanced'`), `model` (deprecated)
- **Verified in code:** `lib/threads.ts` (lines 13-16, 82-85)

### Invariants
1. **Sorting:** Threads sorted by `lastActivityAt` desc (not `updatedAt`)
2. **Renaming:** Updating `title` does NOT update `lastActivityAt` (preserves position)
3. **Archiving:** Archived threads excluded from default list (unless `includeArchived=true`)
4. **Migration:** Legacy `model` field migrated to `modelPreset` on read
- **Verified in code:** `lib/threads.ts` (lines 105-155, 237-248)

### Operations
- **Create:** `createThread(title?, attachedPageIds?, modelPreset?)` → writes to `threads.json`
- **Read:** `getThread(threadId)` → reads from `threads.json`
- **List:** `getAllThreads(includeArchived?)` → reads all, filters archived, sorts by `lastActivityAt`
- **Update Title:** `updateThreadTitle(threadId, newTitle)` → updates `title` and `updatedAt` (NOT `lastActivityAt`)
- **Update Preset:** `updateThreadPreset(threadId, preset)` → updates `modelPreset`
- **Archive:** `archiveThread(threadId)` → sets `archived = true`
- **Unarchive:** `unarchiveThread(threadId)` → sets `archived = false`
- **Verified in code:** `lib/threads.ts` (lines 72-98, 100-103, 105-155, 237-300)

## Message

### Type Definition
```typescript
interface Message {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}
```

**Verified in code:** `lib/threads.ts` (lines 19-25)

### Storage
- **File:** `messages.json` (process working directory)
- **Structure:** `{ [messageId]: Message }` (object keyed by message ID)
- **Verified in code:** `lib/threads.ts` (lines 5, 51-61, 63-66)

### ID Format
- **Pattern:** `msg_${Date.now()}_${randomString}`
- **Example:** `msg_1704067200000_def456uvw`
- **Verified in code:** `lib/threads.ts` (line 162)

### Required Fields
- `id`, `threadId`, `role`, `content`, `createdAt`
- **Verified in code:** `lib/threads.ts` (lines 164-170)

### Invariants
1. **Thread Activity:** Adding a message updates thread's `lastActivityAt`
2. **Ordering:** Messages sorted by `createdAt` ascending within thread
- **Verified in code:** `lib/threads.ts` (lines 178-185, 190-195)

### Operations
- **Create:** `addMessage(threadId, role, content)` → writes to `messages.json`, updates thread `lastActivityAt`
- **Read:** `getThreadMessages(threadId)` → filters by `threadId`, sorts by `createdAt`
- **List All:** `getAllMessages()` → returns all messages sorted by `createdAt`
- **Clear:** `clearThreadMessages(threadId)` → deletes all messages for thread
- **Verified in code:** `lib/threads.ts` (lines 157-188, 190-195, 200-207)

## Artifact (Page)

### Type Definition
```typescript
interface Artifact {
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

**Verified in code:** `lib/artifacts.ts` (lines 7-16)

### Storage
- **File:** `artifacts.json` (process working directory)
- **Structure:** `{ [artifactId]: Artifact }` (object keyed by artifact ID)
- **Verified in code:** `lib/artifacts.ts` (lines 4, 62-64, 70-84)

### ID Format
- **Pattern:** `artifact_${Date.now()}_${randomString}`
- **Example:** `artifact_1704067200000_ghi789rst`
- **Verified in code:** `lib/artifacts.ts` (line 137)

### Required Fields
- `id`, `title`, `createdAt`, `updatedAt`
- **Verified in code:** `lib/artifacts.ts` (lines 142-148)

### Optional Fields
- `pageDraft` (newest format), `blocks` (legacy), `markdown` + `citations` (legacy)
- **Format Priority:** `pageDraft` > `blocks` > `markdown`
- **Verified in code:** `lib/artifacts.ts` (lines 10-13, 141-210)

### PageDraft Structure
```typescript
interface PageDraft {
  title: string;
  one_liner: string;
  sections: PageSection[];
  highlights: string[]; // 3-7 short callouts
  sources: Array<{
    threadId: string;
    messageIds: string[];
  }>;
  suggested_followups: string[]; // 3-5 prompts
}

interface PageSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}
```

**Verified in code:** `lib/ai/openai.ts` (lines 299-315)

### Block Structure (Legacy)
```typescript
interface Block {
  id: string;
  type: 'heading' | 'paragraph' | 'bullets' | 'quote';
  content: string | string[];
  citations: BlockCitation[];
}

interface BlockCitation {
  threadId: string;
  messageId: string; // Required
  excerpt?: string;
}
```

**Verified in code:** `lib/artifacts.ts` (lines 31-36, 25-29)

### Invariants
1. **Preview ≠ Create:** Preview generation does NOT persist (strictly enforced)
2. **Citations Required:** All blocks must have at least one citation (except headings)
3. **Format Priority:** Newest format (`pageDraft`) takes precedence over legacy formats
- **Verified in code:** `app/api/artifacts/preview/route.ts` (no persistence), `lib/artifacts.ts` (lines 141-210)

### Operations
- **Create:** `createArtifact({ title, pageDraft?, blocks?, markdown?, citations? })` → writes to `artifacts.json`
- **Read:** `getArtifact(artifactId)` → reads from `artifacts.json`
- **List:** `listArtifacts()` → returns all artifacts sorted by `updatedAt` desc
- **Verified in code:** `lib/artifacts.ts` (lines 102-110, 107-110, 136-210)

## ArtifactItem (Legacy)

### Type Definition
```typescript
type ArtifactItem = ExcerptItem | NoteItem;

interface ExcerptItem {
  id: string;
  artifactId: string;
  type: 'excerpt';
  content: string;
  sourceThreadId: string;
  sourceMessageId: string; // Can be empty string for thread-level excerpts
  excerptStart: number;
  excerptEnd: number;
  createdAt: number;
}

interface NoteItem {
  id: string;
  artifactId: string;
  type: 'note';
  content: string;
  sourceThreadId: null;
  sourceMessageId: null;
  createdAt: number;
}
```

**Verified in code:** `lib/artifacts.ts` (lines 38-60)

### Storage
- **File:** `artifact_items.json` (process working directory)
- **Structure:** `{ [itemId]: ArtifactItem }` (object keyed by item ID)
- **Verified in code:** `lib/artifacts.ts` (lines 5, 66-68, 86-100)

### ID Format
- **Pattern:** Generated by caller (no standard pattern)
- **Verified in code:** `lib/artifacts.ts` (lines 38-60) - no ID generation logic

### Required Fields
- `id`, `artifactId`, `type`, `content`, `createdAt`
- **Verified in code:** `lib/artifacts.ts` (lines 38-60)

### Invariants
1. **Excerpts:** Must have `sourceThreadId` and `sourceMessageId` (can be empty string)
2. **Notes:** Must have `sourceThreadId: null` and `sourceMessageId: null`
- **Verified in code:** `lib/artifacts.ts` (lines 38-60)

### Operations
- **List:** `listArtifactItems(artifactId)` → filters by `artifactId`, sorts by `createdAt`
- **Verified in code:** `lib/artifacts.ts` (lines 112-117)

## EntitlementRecord

### Type Definition
```typescript
interface EntitlementRecord {
  stripeSessionId: string;
  subscriptionId: string;
  customerId?: string;
  timestamp: number;
}
```

**Verified in code:** `lib/entitlement.ts` (lines 6-11)

### Storage
- **File:** `sessions.json` (process working directory)
- **Structure:** `{ [browserSessionId]: EntitlementRecord }` (object keyed by session ID)
- **Verified in code:** `lib/entitlement.ts` (lines 4, 13-15, 17-27)

### Key Format
- **Pattern:** Browser session ID (UUID from cookie)
- **Example:** `550e8400-e29b-41d4-a716-446655440000`
- **Verified in code:** `lib/session.ts` (lines 15-16)

### Required Fields
- `stripeSessionId`, `subscriptionId`, `timestamp`
- **Verified in code:** `lib/entitlement.ts` (lines 6-11, 39-44)

### Optional Fields
- `customerId` (required for billing portal access)
- **Verified in code:** `lib/entitlement.ts` (line 10, 72)

### Invariants
1. **Session Isolation:** Each browser session has separate entitlement record
2. **Stripe Verification:** Subscription status verified via Stripe API (unless dev subscription)
- **Verified in code:** `lib/entitlement.ts` (lines 33-84), `app/api/entitlement/route.ts` (lines 24-32)

### Operations
- **Create:** `persistEntitlement(sessionId, stripeSessionId, subscriptionId, customerId?)` → writes to `sessions.json`
- **Read:** `getEntitlement(sessionId)` → reads from `sessions.json`
- **Verified in code:** `lib/entitlement.ts` (lines 33-59, 61-84)

## Migration Strategy

### Thread Migrations
- **Runtime migrations:** Performed on `getAllThreads()` read
- **Fields migrated:**
  - `lastActivityAt`: Set from `updatedAt` or `createdAt` if missing
  - `archived`: Set to `false` if missing
  - `modelPreset`: Migrated from legacy `model` field using `mapLegacyModelToPreset()`
- **Persistence:** Migrated fields written back to `threads.json` if changes detected
- **Verified in code:** `lib/threads.ts` (lines 105-142), `lib/ai/model-presets.ts` (lines 72-84)

### Artifact Format Evolution
- **Three formats supported:** `pageDraft` (newest), `blocks` (legacy), `markdown` (legacy)
- **No migration:** Legacy formats preserved; new artifacts use `pageDraft`
- **Reading:** Priority-based reading (checks `pageDraft` first, then `blocks`, then `markdown`)
- **Verified in code:** `lib/artifacts.ts` (lines 141-210), `app/artifacts/[artifactId]/page.tsx` (rendering logic)

## Data Relationships

### Thread → Messages
- **Relationship:** One-to-many (thread has many messages)
- **Foreign Key:** `Message.threadId` → `Thread.id`
- **Verified in code:** `lib/threads.ts` (lines 190-195)

### Thread → Pages (Flow B)
- **Relationship:** Many-to-many (thread can attach multiple pages, page can be attached to multiple threads)
- **Storage:** `Thread.attachedPageIds: string[]` (array of artifact IDs)
- **Verified in code:** `lib/threads.ts` (line 13)

### Page → Sources
- **Relationship:** One-to-many (page has many source threads/messages)
- **Storage:** `PageDraft.sources: Array<{ threadId, messageIds }>` (new format)
- **Legacy:** `Block.citations: BlockCitation[]` (legacy format)
- **Verified in code:** `lib/ai/openai.ts` (lines 310-313), `lib/artifacts.ts` (lines 25-29, 31-36)

## Storage Schema Summary

```
threads.json
  { [threadId]: Thread }

messages.json
  { [messageId]: Message }

artifacts.json
  { [artifactId]: Artifact }

artifact_items.json (legacy)
  { [itemId]: ArtifactItem }

sessions.json
  { [sessionId]: EntitlementRecord }
```

**Verified in code:** All storage files referenced in `lib/threads.ts`, `lib/artifacts.ts`, `lib/entitlement.ts`

## ID Generation

All IDs use timestamp + random string pattern:
- Thread: `thread_${Date.now()}_${randomString}`
- Message: `msg_${Date.now()}_${randomString}`
- Artifact: `artifact_${Date.now()}_${randomString}`

**Verified in code:** `lib/threads.ts` (lines 73, 162), `lib/artifacts.ts` (line 137)

## Data Integrity Risks

1. **No Foreign Key Validation:** Creating message with invalid `threadId` succeeds silently
2. **No Referential Integrity:** Deleting thread doesn't delete associated messages
3. **No Transaction Support:** Partial failures can leave data inconsistent
4. **No Schema Validation:** Malformed JSON can crash app
5. **Concurrent Writes:** No locking; concurrent writes can corrupt JSON files

**Verified in code:** All write operations use `fs.writeFile` without locking (`lib/threads.ts` lines 47-49, `lib/artifacts.ts` lines 82-84)
