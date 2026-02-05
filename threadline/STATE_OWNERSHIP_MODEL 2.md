# STATE_OWNERSHIP_MODEL.md

Where state lives and who owns it. Client vs server state, derived vs authoritative, persisted vs ephemeral.

## Server State (Authoritative)

### Threads State

**Storage**: `threads.json` file (read/write via `lib/threads.ts`)

**Functions**:
- `readThreads()`: Reads entire file, returns `ThreadsData` (object mapping `threadId -> Thread`)
- `writeThreads(threads)`: Writes entire file atomically
- `createThread()`: Reads, adds thread, writes
- `getThread(threadId)`: Reads, returns single thread
- `getAllThreads()`: Reads, returns array of threads (with migration logic)

**Ownership**: Server owns threads. Client reads via API, writes via API.

**Mutations**: All mutations go through API routes (`POST /api/threads`, `PATCH /api/threads/[threadId]`).

### Messages State

**Storage**: `messages.json` file (read/write via `lib/threads.ts`)

**Functions**:
- `readMessages()`: Reads entire file, returns `MessagesData` (object mapping `messageId -> Message`)
- `writeMessages(messages)`: Writes entire file atomically
- `addMessage(threadId, role, content)`: Reads, adds message, writes, updates thread `lastActivityAt`
- `getThreadMessages(threadId)`: Reads, filters by `threadId`, sorts by `createdAt`

**Ownership**: Server owns messages. Client reads via API, writes via API.

**Mutations**: All mutations go through API routes (`POST /api/threads/[threadId]/messages`).

**Invariant**: Messages are immutable after creation (only appended, never modified).

### Artifacts State

**Storage**: `artifacts.json` file (read/write via `lib/artifacts.ts`)

**Functions**:
- `readArtifacts()`: Reads entire file, returns `ArtifactsData` (object mapping `artifactId -> Artifact`)
- `writeArtifacts(artifacts)`: Writes entire file atomically
- `createArtifact(input)`: Reads, adds artifact, writes
- `getArtifact(artifactId)`: Reads, returns single artifact
- `listArtifacts()`: Reads, returns array of artifacts (sorted by `updatedAt` desc)

**Ownership**: Server owns artifacts. Client reads via API, writes via API.

**Mutations**: All mutations go through API routes (`POST /api/artifacts`).

**Legacy**: `artifact_items.json` used for legacy format (read/write via `lib/artifacts.ts`).

## Client State (Ephemeral)

### UI State

**Location**: React `useState` hooks in client components.

**Examples**:
- `app/page.tsx`: `loading`, `bundles`, `pages`, `showPagesList`
- `app/threads/[threadId]/page.tsx`: `thread`, `messages`, `attachedPages`, `sending`, `streaming`, `isRenaming`, `renameValue`
- `app/artifacts/new/page.tsx`: `threads`, `selectedThreadIds`, `pageDraft`, `selectedSections`, `title`, `loading`

**Ownership**: Component owns its UI state. Not shared across components (except via props).

**Lifecycle**: Created on mount, destroyed on unmount. Not persisted.

### Form State

**Location**: Controlled inputs (React `value` + `onChange`).

**Examples**:
- `app/artifacts/new/page.tsx`: `title` (controlled input), `noteInput` (controlled textarea)
- `app/threads/[threadId]/page.tsx`: `renameValue` (controlled input)

**Ownership**: Component owns form state. Submitted via API, then cleared/reset.

**Lifecycle**: Created on mount, cleared on submit or cancel.

### Selection State

**Location**: React `useState` with `Set<string>` or `Set<number>`.

**Examples**:
- `app/artifacts/new/page.tsx`: `selectedThreadIds: Set<string>`, `selectedSections: Set<number>`
- `app/threads/[threadId]/page.tsx`: Selected pages for attachment (in `PromptInput` component)

**Ownership**: Component owns selection state. Used to filter what gets committed.

**Lifecycle**: Created on mount, updated on user interaction, used on commit.

## Derived State

### Sorted Lists

**Where**: Client-side sorting after fetching from API.

**Examples**:
- `app/threads/layout.tsx`: Sorts threads by `lastActivityAt` desc (client-side)
- `app/page.tsx`: Pages already sorted by API (`listArtifacts()` sorts by `updatedAt` desc)

**Ownership**: Derived from server state. Recalculated on every render or data fetch.

**Why client-side**: Allows different sort orders without API changes (not currently used, but possible).

### Filtered Lists

**Where**: Client-side filtering based on search/selection.

**Examples**:
- `app/threads/layout.tsx`: Filters threads by `threadSearch` (client-side)
- `app/artifacts/new/page.tsx`: Filters threads by selection (client-side)

**Ownership**: Derived from server state + filter criteria. Recalculated on every render.

**Why client-side**: Fast for small datasets. No API round-trip needed.

### Search Results

**Where**: Server-side search via API, then stored in client state.

**Example**: `app/threads/layout.tsx`: `searchResults` state updated from `/api/search` response.

**Ownership**: Server computes, client displays. Not persisted.

**Lifecycle**: Fetched on search input change (debounced), cleared when search cleared.

## Optimistic Updates

### Where They Occur

**Thread creation** (`app/page.tsx`):
- User clicks "New Chat" → `handleNewChat()` called
- No optimistic update (waits for API response)
- Navigates to thread after creation

**Message sending** (`app/threads/[threadId]/page.tsx`):
- User sends message → `handleSendMessage()` called
- Optimistic update: Adds user message to `messages` state immediately
- API call happens → Assistant reply added when received
- If API fails: User message remains (no rollback)

**Thread rename** (`app/threads/layout.tsx`):
- User renames thread → `handleSaveRename()` called
- Optimistic update: Updates `threads` state immediately
- API call happens → `router.refresh()` called to sync
- If API fails: State may be stale (no rollback)

**Archive/unarchive** (`app/threads/layout.tsx`):
- User archives thread → `handleArchiveThread()` called
- Optimistic update: Updates `threads` state immediately
- API call happens → `router.refresh()` called to sync
- If API fails: State may be stale (no rollback)

### Reconciliation

**Pattern**: Optimistic update → API call → `router.refresh()` to sync.

**Why**: `router.refresh()` revalidates server state and updates client.

**Risk**: If API fails, optimistic update remains (no rollback). User may see inconsistent state until refresh.

**Mitigation**: None currently. Could add error handling to rollback optimistic updates.

## State Synchronization

### Server → Client

**Mechanism**: API calls (`fetch('/api/...')`) → Update React state.

**When**:
- Component mount (`useEffect` with empty deps)
- After mutations (`router.refresh()` or manual refetch)
- User actions (search, filter)

**Pattern**:
```typescript
useEffect(() => {
  fetch('/api/threads').then(res => res.json()).then(data => {
    if (data.ok) setThreads(data.threads);
  });
}, []);
```

### Client → Server

**Mechanism**: API calls (`fetch('/api/...', { method: 'POST' })`) → Server updates files.

**When**:
- User actions (create thread, send message, commit page)
- Mutations (rename, archive, attach page)

**Pattern**:
```typescript
const response = await fetch('/api/threads', { method: 'POST' });
const data = await response.json();
if (data.ok) {
  // Update client state or navigate
}
```

### Cross-Component Sync

**Mechanism**: `router.refresh()` triggers revalidation, all components re-fetch.

**When**: After mutations that affect multiple components (e.g., thread rename affects sidebar and thread view).

**Pattern**:
```typescript
await fetch('/api/threads/${threadId}', { method: 'PATCH', ... });
router.refresh(); // Triggers revalidation
```

## State Persistence

### Persisted (Server)

- Threads (`threads.json`)
- Messages (`messages.json`)
- Artifacts (`artifacts.json`)
- Legacy items (`artifact_items.json`)

**Persistence mechanism**: File-based JSON storage with atomic writes.

**Lifecycle**: Persisted immediately on write. Survives server restarts.

### Ephemeral (Client)

- UI state (loading, selections, form inputs)
- Search results
- Preview state (`pageDraft`, `blocks`, `proposals`)

**Persistence mechanism**: React state (in-memory).

**Lifecycle**: Lost on page refresh or navigation away.

**Exception**: Preview state can be regenerated (not lost permanently, just needs regeneration).

## State Ownership Summary

| State | Location | Owner | Mutations | Persistence |
|-------|----------|-------|-----------|-------------|
| Threads | `threads.json` | Server | API routes | Persistent |
| Messages | `messages.json` | Server | API routes | Persistent |
| Artifacts | `artifacts.json` | Server | API routes | Persistent |
| UI state | React `useState` | Component | Component | Ephemeral |
| Form state | Controlled inputs | Component | Component | Ephemeral |
| Selection state | React `useState` | Component | Component | Ephemeral |
| Preview state | React `useState` | Component | Component | Ephemeral |

**Key insight**: Server state is authoritative. Client state is derived or ephemeral. Mutations always go through API routes.
