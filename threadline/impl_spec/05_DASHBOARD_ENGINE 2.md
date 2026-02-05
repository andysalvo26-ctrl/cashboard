# Dashboard Engine Implementation

## Inputs to the Suggestion Engine

### Current Implementation
**File:** `lib/thread-bundles.ts`

**What Exists:**
- `getAllThreads()`: Fetches all threads (sorted by `lastActivityAt` desc)
- Thread fields available: `id`, `title`, `createdAt`, `updatedAt`, `lastActivityAt`
- `getThreadMessages(threadId)`: Fetches messages for a thread
- Uses recent threads (last 20) for performance

**Missing from MVP Spec:**
- ❌ Thread summaries (no `summary` field on Thread)
- ❌ Thread-level embeddings (no `embedding` field on Thread)
- ✅ Last modified timestamps (`updatedAt`, `lastActivityAt`)
- ✅ Recency of use (`lastActivityAt` used for sorting)
- ⚠️ Light frequency scoring (keyword extraction exists, but no frequency tracking)

**Required Changes:**
- Add `summary?: string` to `Thread` interface in `lib/threads.ts`
- Add `embedding?: number[]` to `Thread` interface
- Implement background job to generate summaries (see `08_BACKGROUND_JOBS.md`)
- Implement background job to compute embeddings (see `08_BACKGROUND_JOBS.md`)
- Use summaries in bundle generation (when available)
- Use embeddings for semantic similarity (when available)

## Suggestion Output Format

### Current Implementation
**File:** `lib/thread-bundles.ts`

**Current `ThreadBundle` Interface:**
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
  id: string;           // ❌ Missing
  label: string;        // ✅ Exists
  description: string;  // ❌ Missing
  defaultPrompt: string; // ❌ Missing
  preselectedThreadIds: string[]; // ✅ Exists as threads[]
  topicChip?: string;   // ❌ Missing
}
```

**Required Changes:**
- Add `id` field (generate unique ID per bundle)
- Add `description` field (generate from shared keywords and thread titles)
- Add `defaultPrompt` field (generate suggested prompt for Page creation)
- Add `topicChip` field (optional, extract from shared keywords)
- Keep `score` and `sharedKeywords` for internal use (not exposed to UI)

## Suggestion Generation Rules

### Always 3–5 Suggestions
**Status:** ⚠️ Partially implemented

**Current:**
- `generateThreadBundles(maxBundles: 3)` returns up to 3 bundles
- `app/api/thread-bundles/route.ts` calls with `maxBundles: 3`

**Required Changes:**
- Change `maxBundles` default to 5
- Update API route to request 5 bundles
- Ensure algorithm can generate up to 5 diverse bundles

### Rotate Over Time
**Status:** ❌ Not implemented

**Current:**
- Bundles generated deterministically (same threads → same bundles)
- No rotation or shuffling

**Required Changes:**
- Add timestamp-based seed or rotation logic
- Shuffle bundle order on each generation
- Ensure bundles don't repeat exactly (avoid showing same bundles every time)

### Mix of Topical Proximity, Recency, Diversity
**Status:** ⚠️ Partially implemented

**Current Algorithm (`lib/thread-bundles.ts`):**
- **Topical proximity:** ✅ Keyword overlap in titles and messages (40 points)
- **Recency:** ✅ `lastActivityAt` weighting (35 points)
- **Diversity:** ⚠️ Uses `usedThreadIds` to avoid duplicates, but doesn't ensure diversity of thread types

**Gaps:**
- No embeddings for semantic similarity (relies on keyword overlap only)
- No explicit diversity scoring (ensures threads aren't reused, but doesn't ensure variety)

**Required Changes:**
- When embeddings available, use cosine similarity for semantic proximity
- Add diversity scoring: prefer bundles with different thread ages, different keyword sets
- Ensure bundles don't all come from same time period

### Never Assert What Threads "Mean"
**Status:** ✅ Implemented

**Current:**
- Labels are conservative: "Recent: keyword1 & keyword2" or "Same topic: keyword1 & keyword2"
- No AI-generated interpretations
- Labels based on shared keywords only

**Gap:** None

### Never Claim Connections That Aren't Explicit
**Status:** ✅ Implemented

**Current:**
- Bundles only created when threads share keywords (explicit overlap)
- No LLM-generated connections
- Score threshold (10 points minimum) ensures real similarity

**Gap:** None

## Topic Labels (Chips)

### Current Implementation
**Status:** ❌ Not implemented

**Required:**
- Optional `topicChip` field on bundles
- Only shown when helpful (e.g., "Homework", "Misc")
- Never shown globally
- Never fixed per thread

**Required Changes:**
- Extract topic from shared keywords (prefer longer, more specific keywords)
- Generate `topicChip` only when keyword is clear and helpful
- Display as optional badge/chip on bundle cards in UI
- Don't store topic per thread (ephemeral, per bundle)

## Freshness + Rotation

### Recompute Suggestions On:
**Status:** ⚠️ Partially implemented

**Current:**
- ✅ On dashboard visit: `app/page.tsx` fetches bundles on `useEffect`
- ❌ After new thread added: No automatic refresh
- ❌ After threads updated: No automatic refresh
- ❌ After summaries/embeddings change: Not applicable (summaries/embeddings don't exist yet)

**Required Changes:**
- Add `router.refresh()` after thread creation (already exists in some places)
- Ensure dashboard refetches bundles when returning from thread creation
- Consider debouncing bundle generation (don't regenerate on every keystroke)

### Shuffle Display Order
**Status:** ❌ Not implemented

**Current:**
- Bundles sorted by score (highest first)
- Same order every time

**Required Changes:**
- Shuffle bundle order on each generation
- Keep score-based sorting but add randomness
- Ensure near-identical bundles don't appear together

## Implementation Details

### Bundle Generation Algorithm
**File:** `lib/thread-bundles.ts`

**Current Steps:**
1. Get recent threads (last 20)
2. Load messages for recent threads
3. Extract keywords (with stopword filtering and stemming)
4. Calculate similarity between thread pairs (title overlap, recency, message similarity)
5. Create bundles starting with most recent threads
6. Return top N bundles sorted by score

**Gaps:**
- No use of thread summaries (when available)
- No use of embeddings (when available)
- No rotation or shuffling
- Missing `description` and `defaultPrompt` generation

**Required Changes:**
- When thread has `summary`, use summary text for keyword extraction (in addition to title/messages)
- When threads have `embedding`, use cosine similarity for semantic proximity
- Generate `description`: "You've explored [keyword1] and [keyword2] — want to link them?"
- Generate `defaultPrompt`: "How can I [action] related to [keywords]?"
- Extract `topicChip` from top shared keywords (only if clear and helpful)
- Add rotation: shuffle bundle order, vary seed threads

### API Route
**File:** `app/api/thread-bundles/route.ts`

**Current:**
```typescript
export async function GET() {
  const bundles = await generateThreadBundles(3);
  return NextResponse.json({ ok: true, bundles });
}
```

**Required Changes:**
- Change to `generateThreadBundles(5)` for 3–5 suggestions
- Add caching (optional): cache bundles for 30 seconds to avoid excessive computation
- Ensure error handling returns empty array (current ✓)

### Dashboard Display
**File:** `app/page.tsx`

**Current:**
- Displays bundles as cards with thread titles
- "Create Page" button on each bundle

**Required Changes:**
- Display `description` text below thread titles
- Display `defaultPrompt` as editable input or pre-filled prompt
- Display `topicChip` as optional badge/chip
- Ensure bundles feel equal to prompt input (not secondary)

## Implementation Checklist

- [x] Thread data available (id, title, timestamps)
- [x] Keyword extraction and similarity scoring
- [x] Bundle generation algorithm
- [x] Dashboard displays bundles
- [ ] Thread summaries field and generation
- [ ] Thread embeddings field and computation
- [ ] Bundle `id` field
- [ ] Bundle `description` field
- [ ] Bundle `defaultPrompt` field
- [ ] Bundle `topicChip` field
- [ ] Generate 3–5 bundles (currently 3)
- [ ] Rotate/shuffle bundles over time
- [ ] Use embeddings for semantic similarity
- [ ] Ensure diversity of thread types
- [ ] Recompute after thread creation/update
- [ ] Shuffle display order
