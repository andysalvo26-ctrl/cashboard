# IMPLEMENTATION_PATTERNS_USED.md

Extract recurring code patterns. Name the patterns and show where they appear.

## Atomic Write Pattern

**Pattern**: Write to temp file, then atomic rename.

**Where**: `lib/safe-fs.ts` → `atomicWrite()`

**Implementation**:
```typescript
const tempPath = `${filePath}.tmp.${Date.now()}.${Math.random().toString(36).substr(2, 9)}`;
await fs.writeFile(tempPath, content, 'utf-8');
await fs.rename(tempPath, filePath); // Atomic on most filesystems
```

**Why**: Prevents corruption from partial writes (e.g., process crash during write).

**Used for**: All file writes (`threads.json`, `messages.json`, `artifacts.json`).

## Mutex Pattern

**Pattern**: In-process mutex per file to serialize writes.

**Where**: `lib/safe-fs.ts` → `getMutex()`, `setMutex()`, `safeWrite()`

**Implementation**:
```typescript
const mutexes = new Map<string, Promise<void>>();

function getMutex(filePath: string): Promise<void> {
  let mutex = mutexes.get(filePath);
  if (!mutex) {
    mutex = Promise.resolve();
    mutexes.set(filePath, mutex);
  }
  return mutex;
}

async function safeWrite(filePath: string, content: string): Promise<void> {
  const currentMutex = getMutex(filePath);
  await currentMutex; // Wait for pending writes
  const writePromise = atomicWrite(filePath, content);
  setMutex(filePath, writePromise); // Chain new write
  await writePromise;
}
```

**Why**: Prevents concurrent writes from corrupting data.

**Limitation**: Only works within same process. Doesn't prevent multi-process races.

**Used for**: All file writes.

## Safe Read Pattern

**Pattern**: Read with validation and fallback on corruption.

**Where**: `lib/safe-fs.ts` → `safeRead()`

**Implementation**:
```typescript
export async function safeRead<T>(
  filePath: string,
  schema: z.ZodSchema<T>,
  fallback: T
): Promise<T> {
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(data);
    const validated = schema.parse(parsed);
    return validated;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return fallback; // File missing
    }
    if (error instanceof SyntaxError || error instanceof z.ZodError) {
      // Corrupted: backup and return fallback
      const backupPath = `${filePath}.corrupt.${Date.now()}`;
      await fs.rename(filePath, backupPath);
      return fallback;
    }
    throw error;
  }
}
```

**Why**: Prevents crashes from corrupted JSON. Graceful degradation.

**Used for**: All file reads (`threads.json`, `messages.json`, `artifacts.json`).

## Preview/Commit Separation Pattern

**Pattern**: Preview state is ephemeral, commit state is persistent.

**Where**: `app/artifacts/new/page.tsx`, `app/api/artifacts/preview/route.ts`, `app/api/artifacts/route.ts`

**Implementation**:
- Preview: `pageDraft` state (React `useState`), generated via `POST /api/artifacts/preview` (does not persist)
- Commit: `POST /api/artifacts` with selected sections, persisted to `artifacts.json`

**Why**: Enforces "Preview ≠ Commit" invariant. User must explicitly authorize commit.

**Used for**: Page creation flow.

## Optimistic Update Pattern

**Pattern**: Update UI immediately, sync with server later.

**Where**: `app/threads/layout.tsx` → `handleArchiveThread()`, `handleUnarchiveThread()`, `handleSaveRename()`

**Implementation**:
```typescript
// Optimistic update
setThreads(threads.map(t => t.id === threadId ? { ...t, archived: true } : t));

// API call
await fetch(`/api/threads/${threadId}`, { method: 'PATCH', ... });

// Sync with server
router.refresh(); // Revalidates and updates
```

**Why**: Better perceived performance. UI updates immediately.

**Risk**: If API fails, optimistic update remains (no rollback).

**Used for**: Thread rename, archive/unarchive.

## Guard Clause Pattern

**Pattern**: Early return if dependency missing.

**Where**: `lib/ai/openai.ts` → `requireClient()`

**Implementation**:
```typescript
function requireClient(): OpenAI {
  if (!openaiClient) {
    throw new Error('LLM disabled: set OPENAI_API_KEY in .env.local');
  }
  return openaiClient;
}
```

**Why**: Fails fast if LLM unavailable. Clear error message.

**Used for**: All LLM calls (`generateChatReply()`, `generatePageDraft()`).

## Context Building Pattern

**Pattern**: Build context string from attached Pages only.

**Where**: `app/api/threads/[threadId]/messages/route.ts` → `buildPageContext()`

**Implementation**:
```typescript
async function buildPageContext(attachedPageIds: string[]): Promise<string> {
  const contextParts: string[] = [];
  for (const pageId of attachedPageIds) {
    const page = await getArtifact(pageId);
    if (!page) continue; // Skip missing pages
    // Extract content from pageDraft or legacy format
    contextParts.push(`--- Page: ${page.title} ---\n${content}`);
  }
  return contextParts.join('\n\n');
}
```

**Why**: Enforces "Explicit Context Only" invariant. No hidden context.

**Used for**: Chat with attached Pages (Flow B).

## Selection State Pattern

**Pattern**: Use `Set<string>` or `Set<number>` for multi-select state.

**Where**: `app/artifacts/new/page.tsx` → `selectedThreadIds: Set<string>`, `selectedSections: Set<number>`

**Implementation**:
```typescript
const [selectedThreadIds, setSelectedThreadIds] = useState<Set<string>>(new Set());

// Toggle selection
const toggleThread = (threadId: string) => {
  setSelectedThreadIds(prev => {
    const next = new Set(prev);
    if (next.has(threadId)) {
      next.delete(threadId);
    } else {
      next.add(threadId);
    }
    return next;
  });
};
```

**Why**: Efficient membership testing (`O(1)`), easy to filter.

**Used for**: Thread selection, section selection.

## Debounced Search Pattern

**Pattern**: Delay API call until user stops typing.

**Where**: `app/threads/layout.tsx` → Global search

**Implementation**:
```typescript
useEffect(() => {
  if (!globalSearch.trim()) {
    setSearchResults(null);
    return;
  }
  const timeoutId = setTimeout(() => {
    fetch(`/api/search?q=${encodeURIComponent(globalSearch.trim())}`)
      .then(res => res.json())
      .then(data => setSearchResults(data));
  }, 300); // 300ms debounce
  return () => clearTimeout(timeoutId);
}, [globalSearch]);
```

**Why**: Reduces API calls. Only searches after user pauses.

**Used for**: Global search input.

## Auto-Scroll Pattern

**Pattern**: Scroll to bottom after new messages.

**Where**: `app/threads/[threadId]/page.tsx` → `messagesEndRef`

**Implementation**:
```typescript
const messagesEndRef = useRef<HTMLDivElement>(null);
const shouldAutoScrollRef = useRef<boolean>(true);

useEffect(() => {
  if (shouldAutoScrollRef.current && messagesEndRef.current) {
    messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }
}, [messages]);
```

**Why**: Keeps latest messages visible. Better UX.

**Used for**: Message list rendering.

## Error Toast Pattern

**Pattern**: Show temporary error message, auto-dismiss.

**Where**: `app/components/toast.tsx`, various components

**Implementation**:
```typescript
const [toast, setToast] = useState<{ message: string; visible: boolean }>({ message: '', visible: false });

// Show error
setToast({ message: 'Error: ...', visible: true });

// Auto-dismiss
useEffect(() => {
  if (toast.visible) {
    const timer = setTimeout(() => setToast({ ...toast, visible: false }), 3000);
    return () => clearTimeout(timer);
  }
}, [toast]);
```

**Why**: Non-blocking error display. User can continue working.

**Used for**: API errors, validation errors.

## Skeleton Loading Pattern

**Pattern**: Show placeholder UI while data loads.

**Where**: `app/page.tsx` → Loading state

**Implementation**:
```typescript
if (loading) {
  return (
    <div className="animate-pulse">
      {/* Skeleton placeholders */}
    </div>
  );
}
```

**Why**: Better perceived performance. User sees UI structure immediately.

**Used for**: Initial data load (homepage, thread list).

## Query Parameter Initialization Pattern

**Pattern**: Read query params on mount, set initial state.

**Where**: `app/artifacts/new/page.tsx` → Thread pre-selection

**Implementation**:
```typescript
const searchParams = useSearchParams();
const threadsParam = searchParams.get('threads');

useEffect(() => {
  if (threadsParam) {
    const threadIds = threadsParam.split(',').filter(id => id.trim());
    setSelectedThreadIds(new Set(threadIds));
  }
}, [threadsParam]);
```

**Why**: Enables deep linking. Pre-populates state from URL.

**Used for**: Thread selection, auto-generate preview.

## Pattern Summary

| Pattern | Where | Purpose | Invariant Protected |
|---------|-------|---------|---------------------|
| Atomic Write | `lib/safe-fs.ts` | Prevent corruption | Data integrity |
| Mutex | `lib/safe-fs.ts` | Serialize writes | Data integrity |
| Safe Read | `lib/safe-fs.ts` | Handle corruption | Data integrity |
| Preview/Commit Separation | `app/artifacts/new/` | User authorization | Preview ≠ Commit |
| Optimistic Update | `app/threads/layout.tsx` | Perceived performance | None (risk) |
| Guard Clause | `lib/ai/openai.ts` | Fail fast | None |
| Context Building | `app/api/threads/.../messages/` | Explicit context | Explicit Context Only |
| Selection State | `app/artifacts/new/page.tsx` | Multi-select | None |
| Debounced Search | `app/threads/layout.tsx` | Reduce API calls | None |
| Auto-Scroll | `app/threads/[threadId]/page.tsx` | UX | None |
| Error Toast | Various components | Error display | None |
| Skeleton Loading | `app/page.tsx` | Perceived performance | None |
| Query Param Init | `app/artifacts/new/page.tsx` | Deep linking | None |

**Key insight**: Patterns enforce invariants (atomic write, mutex, safe read, preview/commit separation, context building). Other patterns improve UX (optimistic update, skeleton loading, auto-scroll).
