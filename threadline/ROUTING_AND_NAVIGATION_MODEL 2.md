# ROUTING_AND_NAVIGATION_MODEL.md

How movement through the app works. App Router structure, navigation patterns, and deep linking.

## App Router Structure

### File-Based Routing

**Convention**: Files in `app/` directory map to routes.

**Routes**:
- `app/page.tsx` → `/` (homepage)
- `app/app/page.tsx` → `/app` (redirects to `/`)
- `app/threads/[threadId]/page.tsx` → `/threads/{threadId}` (dynamic thread route)
- `app/artifacts/[artifactId]/page.tsx` → `/artifacts/{artifactId}` (dynamic artifact route)
- `app/artifacts/new/page.tsx` → `/artifacts/new` (page creation flow)

### Layout Hierarchy

**Root Layout**: `app/layout.tsx` (wraps all routes)

**Nested Layouts**:
- `app/threads/layout.tsx` → Wraps `/threads/*` routes (provides sidebar)
- `app/artifacts/layout.tsx` → Wraps `/artifacts/*` routes (provides sidebar)

**Layout behavior**: Layouts persist across route changes within their scope. Sidebar stays mounted when navigating between threads.

## Navigation Patterns

### Client-Side Navigation

**Hook**: `useRouter` from `next/navigation`

**Methods used**:
- `router.push(path)`: Navigate to new route (adds to history)
- `router.replace(path)`: Navigate without adding to history (used for redirects)
- `router.refresh()`: Revalidate current route (triggers server-side data refetch)

**Where used**:
- `app/page.tsx`: `router.push('/threads/${threadId}')` after creating thread
- `app/app/page.tsx`: `router.replace('/')` for redirect
- `app/threads/layout.tsx`: `router.refresh()` after mutations (create, rename, archive)
- `app/artifacts/new/page.tsx`: `router.push('/artifacts/${artifactId}')` after commit

### Link Components

**Component**: `<Link href="...">` from `next/link`

**Where used**:
- `app/threads/layout.tsx`: Links to threads and pages in sidebar
- `app/page.tsx`: Links to page cards on homepage
- `app/artifacts/[artifactId]/page.tsx`: Links to source threads

**Behavior**: Prefetches linked routes on hover (Next.js default).

## Redirect Logic

### `/app` → `/` Redirect

**File**: `app/app/page.tsx`

**Implementation**:
```typescript
useEffect(() => {
  router.replace('/');
}, [router]);
```

**Why**: Legacy route. Previously was dashboard, now redirects to homepage.

**Risk of loops**: Low. Uses `replace` not `push`, and `/` doesn't redirect back.

### Query Parameter Redirects

**Pattern**: Some routes use query params for initial state.

**Examples**:
- `/artifacts/new?threads=id1,id2` → Pre-selects threads
- `/artifacts/new?prompt=...&threads=...&autoGenerate=true` → Auto-generates preview
- `/threads/{threadId}?initialMessage=...` → Auto-sends message after load
- `/threads/{threadId}?message={messageId}` → Scrolls to specific message

**Handling**: Components read `useSearchParams()` to extract query params and act on them.

## Deep Linking

### Thread Deep Links

**Route**: `/threads/{threadId}`

**Query params**:
- `?initialMessage={text}`: Auto-sends message after component mounts
- `?message={messageId}`: Scrolls to and highlights specific message

**Implementation** (`app/threads/[threadId]/page.tsx`):
```typescript
const searchParams = useSearchParams();
const initialMessage = searchParams.get('initialMessage');
const messageId = searchParams.get('message');

// Auto-send initial message
useEffect(() => {
  if (initialMessage && messages.length === 0 && !sending && !loading) {
    setTimeout(() => handleSendMessage(initialMessage, []), 300);
  }
}, [initialMessage, messages.length, sending, loading]);

// Scroll to message
useEffect(() => {
  if (messageId && messages) {
    const element = document.getElementById(`msg-${messageId}`);
    if (element) element.scrollIntoView({ behavior: 'smooth' });
  }
}, [messageId, messages]);
```

### Page Deep Links

**Route**: `/artifacts/{artifactId}`

**Query params**: None currently used.

**Future potential**: `?section={index}` to scroll to specific section.

### Page Creation Deep Links

**Route**: `/artifacts/new`

**Query params**:
- `?threads={id1,id2,id3}`: Pre-selects threads (comma-separated)
- `?prompt={text}`: Sets intent prompt
- `?autoGenerate=true`: Auto-generates preview after thread selection

**Implementation** (`app/artifacts/new/page.tsx`):
```typescript
const searchParams = useSearchParams();
const threadsParam = searchParams.get('threads');
if (threadsParam) {
  const threadIds = threadsParam.split(',').filter(id => id.trim());
  setSelectedThreadIds(new Set(threadIds));
}
```

## Route Parameters

### Dynamic Segments

**Pattern**: `[paramName]` in directory name creates dynamic segment.

**Examples**:
- `app/threads/[threadId]/page.tsx` → `threadId` available via `useParams()`
- `app/artifacts/[artifactId]/page.tsx` → `artifactId` available via `useParams()`

**Access**: `const params = useParams(); const threadId = params.threadId as string;`

**Validation**: None. Invalid IDs return 404 from API (not route-level validation).

## Navigation Triggers

### User Actions That Navigate

1. **Click "New Chat"** → `POST /api/threads` → `router.push('/threads/${threadId}')`
2. **Click "Create Page"** → `router.push('/artifacts/new')`
3. **Click thread in sidebar** → `<Link href="/threads/${threadId}">`
4. **Click page in sidebar** → `<Link href="/artifacts/${artifactId}">`
5. **Click page card on homepage** → `<Link href="/artifacts/${page.id}">`
6. **Commit page** → `POST /api/artifacts` → `router.push('/artifacts/${artifactId}')`
7. **Click "New Chat" on page view** → `POST /api/threads` with `attachedPageIds` → `router.push('/threads/${threadId}')`

### Programmatic Navigation

**After mutations**: `router.refresh()` called to revalidate data.

**Where**:
- `app/threads/layout.tsx`: After `handleNewChat`, `handleArchiveThread`, `handleUnarchiveThread`, `handleSaveRename`
- `app/artifacts/layout.tsx`: After mutations (if any)

**Why**: Ensures sidebar reflects latest data without full page reload.

## Route Guards

### None Currently

**No authentication**: All routes are public.

**No route-level guards**: Invalid IDs handled by API (returns 404), not route level.

**Future potential**: Add `middleware.ts` for auth if multi-user support added.

## Route Canonical Forms

### Preferred Routes

- `/` → Homepage (canonical)
- `/threads/{threadId}` → Thread view (canonical)
- `/artifacts/{artifactId}` → Page view (canonical)
- `/artifacts/new` → Page creation (canonical)

### Redirected Routes

- `/app` → Redirects to `/` (legacy)

### Query Parameter Usage

**Stateful**: Query params used for initial state (thread selection, auto-send message).

**Not used for**: Filtering, pagination, or persistent state (state lives in React, not URL).

## Navigation Risks

### Redirect Loops

**Risk**: Low. Only one redirect (`/app` → `/`), uses `replace` not `push`.

**If loops occur**: Check `app/page.tsx` doesn't redirect to `/app`.

### Stale Data

**Risk**: Medium. Sidebar data loaded on mount, not refreshed automatically.

**Mitigation**: `router.refresh()` called after mutations to revalidate.

**If stale data**: Verify `router.refresh()` called after all mutations.

### Deep Link Failures

**Risk**: Low. Query params handled gracefully (missing params ignored).

**If deep links fail**: Check `useSearchParams()` is called correctly, verify message/thread IDs exist.
