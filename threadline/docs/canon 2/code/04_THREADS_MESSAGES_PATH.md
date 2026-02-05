# Threads and Messages Code Path

The full lifecycle of a thread and its messages. From creation to rendering, including storage and ordering guarantees.

## Thread Creation

### Entry Point

**Component**: `app/page.tsx` → `handleNewChat()` callback

**Flow**:
1. User clicks "New Chat" button
2. `handleNewChat()` called
3. `fetch('/api/threads', { method: 'POST' })` called
4. API route handler (`app/api/threads/route.ts` → `POST`) called
5. `createThread()` from `lib/threads.ts` called
6. Thread created and persisted
7. Response returned with thread data
8. `router.push('/threads/${threadId}')` navigates to thread view

### Implementation (`lib/threads.ts`)

**Function**: `createThread(title?, attachedPageIds?, modelPreset?)`

**Steps**:
1. Generate thread ID: `thread_${Date.now()}_${random}`
2. Create thread object with metadata
3. Read `threads.json` via `readThreads()`
4. Add thread to object: `threads[threadId] = thread`
5. Write `threads.json` via `writeThreads(threads)` (atomic write)

**Storage format** (`threads.json`):
```json
{
  "thread_1234567890_abc": {
    "id": "thread_1234567890_abc",
    "title": "New chat",
    "createdAt": 1234567890000,
    "updatedAt": 1234567890000,
    "lastActivityAt": 1234567890000,
    "archived": false,
    "modelPreset": "balanced",
    "attachedPageIds": ["artifact_123"] // Optional
  }
}
```

### Thread Creation with Pages Attached

**Entry point**: `app/artifacts/[artifactId]/page.tsx` → "New Chat" button

**Flow**: Same as above, but `attachedPageIds` passed to `createThread()`.

**Implementation**: `createThread(undefined, [artifactId], undefined)` called.

## Message Creation

### Entry Point

**Component**: `app/threads/[threadId]/page.tsx` → `handleSendMessage()` callback

**Flow**:
1. User types message and presses Enter or clicks Send
2. `handleSendMessage(content, attachedPageIds)` called
3. `fetch('/api/threads/${threadId}/messages', { method: 'POST', body: JSON.stringify({ content, role: 'user' }) })` called
4. API route handler (`app/api/threads/[threadId]/messages/route.ts` → `POST`) called
5. User message saved via `addMessage(threadId, 'user', content)`
6. Thread title auto-generated if first user message
7. Assistant reply generated via `generateChatReply()`
8. Assistant message saved via `addMessage(threadId, 'assistant', content)`
9. Response returned with both messages
10. UI updates with new messages

### Implementation (`lib/threads.ts`)

**Function**: `addMessage(threadId, role, content)`

**Steps**:
1. Generate message ID: `msg_${Date.now()}_${random}`
2. Create message object
3. Read `messages.json` via `readMessages()`
4. Add message: `messages[messageId] = message`
5. Write `messages.json` via `writeMessages(messages)` (atomic write)
6. Update thread `lastActivityAt`: Read threads, update thread, write threads

**Storage format** (`messages.json`):
```json
{
  "msg_1234567890_xyz": {
    "id": "msg_1234567890_xyz",
    "threadId": "thread_1234567890_abc",
    "role": "user",
    "content": "Hello",
    "createdAt": 1234567890000
  }
}
```

**Invariant**: Messages are immutable after creation (only appended, never modified).

## Storage Format

### Threads File (`threads.json`)

**Structure**: Object mapping `threadId -> Thread`

**Thread interface**:
```typescript
{
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number; // Backward compatibility
  lastActivityAt: number; // Used for sorting
  archived?: boolean; // Defaults to false
  modelPreset?: 'fast' | 'balanced' | 'deep'; // Defaults to 'balanced'
  attachedPageIds?: string[]; // Optional, for Flow B
}
```

**Read**: `readThreads()` → Returns `ThreadsData` (object)

**Write**: `writeThreads(threads)` → Writes entire object atomically

### Messages File (`messages.json`)

**Structure**: Object mapping `messageId -> Message`

**Message interface**:
```typescript
{
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}
```

**Read**: `readMessages()` → Returns `MessagesData` (object)

**Write**: `writeMessages(messages)` → Writes entire object atomically

**Filtering**: `getThreadMessages(threadId)` filters by `threadId`, sorts by `createdAt` asc.

## Ordering Guarantees

### Thread Ordering

**Function**: `getAllThreads(includeArchived?)`

**Sort**: By `lastActivityAt` desc (most recent first), fallback to `createdAt`.

**Implementation**:
```typescript
return filtered.sort((a, b) => {
  const aTime = a.lastActivityAt || a.createdAt;
  const bTime = b.lastActivityAt || b.createdAt;
  return bTime - aTime;
});
```

**Updated when**: Message added (`addMessage()` updates `lastActivityAt`).

**Not updated when**: Thread renamed (`updateThreadTitle()` updates `updatedAt` but not `lastActivityAt`).

### Message Ordering

**Function**: `getThreadMessages(threadId)`

**Sort**: By `createdAt` asc (oldest first).

**Implementation**:
```typescript
return Object.values(messages)
  .filter(msg => msg.threadId === threadId)
  .sort((a, b) => a.createdAt - b.createdAt);
```

**Guarantee**: Messages always in chronological order (by creation time, not insertion order).

## Rendering Pipeline

### Thread List Rendering

**Component**: `app/threads/layout.tsx` (sidebar)

**Flow**:
1. Component mounts → `loadData()` called
2. `fetch('/api/threads?includeArchived=${showArchived}')` called
3. API returns sorted threads
4. Client-side sort applied (redundant but safe)
5. Threads rendered as list items
6. Click handler navigates to thread view

**Rendering**: `<Link href="/threads/${thread.id}">` for each thread.

### Message List Rendering

**Component**: `app/threads/[threadId]/page.tsx`

**Flow**:
1. Component mounts → `useEffect` runs
2. `fetch('/api/threads/${threadId}/messages')` called
3. API returns sorted messages
4. Messages rendered in order
5. Auto-scroll to bottom (if `shouldAutoScrollRef.current === true`)

**Rendering**: 
- User messages: Right-aligned, user styling
- Assistant messages: Left-aligned, assistant styling
- Each message has `data-testid="message-${role}-${id}"`

**Auto-scroll**: `messagesEndRef` used to scroll to bottom after new messages.

## Mutations

### Functions That Mutate Threads

**`createThread()`**: Adds new thread to `threads.json`.

**`updateThreadTitle()`**: Updates thread title, sets `updatedAt` (not `lastActivityAt`).

**`updateThreadPreset()`**: Updates `modelPreset`, sets `updatedAt` (not `lastActivityAt`).

**`archiveThread()`**: Sets `archived: true`, sets `updatedAt` (not `lastActivityAt`).

**`unarchiveThread()`**: Sets `archived: false`, sets `updatedAt` (not `lastActivityAt`).

**`addMessage()`**: Updates thread `lastActivityAt` (indirect mutation via thread update).

**Invariant**: `lastActivityAt` only updated when message added (not on rename/archive/preset change).

### Functions That Mutate Messages

**`addMessage()`**: Adds new message to `messages.json`.

**`clearThreadMessages()`**: Removes all messages for a thread (filters out by `threadId`).

**Invariant**: Messages are immutable after creation (no update function exists).

## Invariants Enforced

### In Code

**Thread ID uniqueness**: Enforced by object key (`threads[threadId] = thread`). Overwrites if duplicate.

**Message ID uniqueness**: Enforced by object key (`messages[messageId] = message`). Overwrites if duplicate.

**Thread existence**: `getThread()` returns `null` if thread not found. API returns 404.

**Message filtering**: `getThreadMessages()` filters by `threadId`. Returns empty array if no messages.

**Ordering**: Sorting applied in `getAllThreads()` and `getThreadMessages()`. Guaranteed order.

### Assumed (Not Enforced)

**Thread ID format**: Assumed to be `thread_${timestamp}_${random}`. No validation.

**Message ID format**: Assumed to be `msg_${timestamp}_${random}`. No validation.

**Thread ID in messages**: Assumed `message.threadId` exists and is valid. No foreign key check.

**Timestamp ordering**: Assumed `createdAt` and `lastActivityAt` are valid timestamps. No validation.

## Components That Render Threads/Messages

### Thread List

**Component**: `app/threads/layout.tsx` (sidebar)

**Renders**: Thread title, last activity time, archive indicator.

**Interactions**: Click to navigate, rename, archive/unarchive.

### Message List

**Component**: `app/threads/[threadId]/page.tsx`

**Renders**: Messages in chronological order, role-based styling.

**Interactions**: Scroll to message (via `?message={messageId}` query param).

### Thread Metadata

**Component**: `app/threads/[threadId]/page.tsx` (header)

**Renders**: Thread title, model preset selector, attached pages.

**Interactions**: Rename thread, change model preset, attach/detach pages.
