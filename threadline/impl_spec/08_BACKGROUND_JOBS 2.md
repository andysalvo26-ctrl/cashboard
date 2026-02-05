# Background Jobs Implementation

## Current Status

### Background Job System
**Status:** ❌ Not implemented

**What Exists:**
- No background job system
- No job queue or scheduler
- No async job execution framework

**MVP Spec Requires:**
- Thread summary generation (when thread reaches 3+ messages)
- Thread embedding calculation (after summary)
- Suggestion cache refresh (on dashboard open, after thread updates)

**Required Implementation:**
- Create lightweight job system (no external dependencies)
- Use Next.js API routes for job execution
- Jobs run async, non-blocking
- Debounce/queue to avoid excessive LLM calls

## Job 1: Thread Summary Generation

### MVP Spec Requirements
**Trigger:**
- When thread reaches minimum message count (e.g., 3)
- Or when thread is updated

**Task:**
- Run LLM summary
- Save to thread record

**Idempotency:**
- Overwrite existing summary if new one is more recent

**Failure:**
- Log failure, surface "No summary yet" in UI

### Implementation Plan

**Create:** `lib/jobs/summarize-thread.ts`
```typescript
import { getThread, getThreadMessages, updateThread } from '../threads';
import { generateChatReply } from '../ai/openai';

export async function summarizeThread(threadId: string): Promise<string | null> {
  try {
    const thread = await getThread(threadId);
    if (!thread) return null;

    const messages = await getThreadMessages(threadId);
    if (messages.length < 3) return null; // Minimum message count

    // Build system prompt
    const systemPrompt = `Summarize this conversation thread for the user's own future reuse.

Return a 3–5 sentence plain-text summary that:
- Uses only content from the conversation
- Hints at utility without guessing intent
- Is markdown-safe (no formatting)

Thread:`;

    const threadContent = messages
      .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n\n');

    // Call LLM (non-streaming)
    const result = await generateChatReply({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: threadContent },
      ],
      stream: false,
    });

    const summary = result.content.trim();

    // Update thread with summary
    // Note: Need to add updateThreadSummary() function
    await updateThreadSummary(threadId, summary);

    return summary;
  } catch (error: any) {
    console.error(`[JOB] Failed to summarize thread ${threadId}:`, error.message);
    return null; // Graceful failure
  }
}
```

**Add:** `lib/threads.ts` function
```typescript
export async function updateThreadSummary(threadId: string, summary: string): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) return null;
  
  threads[threadId].summary = summary;
  threads[threadId].updatedAt = Date.now();
  await writeThreads(threads);
  
  return threads[threadId];
}
```

**Trigger Points:**
1. After message added: `app/api/threads/[threadId]/messages/route.ts`
   - After `addMessage()` succeeds, check if thread has 3+ messages
   - If yes, trigger summary job (async, non-blocking)
2. On thread update: `app/api/threads/[threadId]/route.ts` (PATCH)
   - After thread updated, trigger summary job (if messages exist)

**Implementation:**
- Use `setTimeout` or `setImmediate` to run job async (non-blocking)
- Or create API route `/api/jobs/summarize/[threadId]` and call it with `fetch()` (fire-and-forget)

## Job 2: Thread Embedding Calculation

### MVP Spec Requirements
**Trigger:**
- After thread summary is created or updated

**Task:**
- Compute vector embedding (e.g., OpenAI or local)
- Save to thread record

**Idempotency:**
- Safe to re-run anytime

**Failure:**
- Fall back to freshness-only suggestion logic

### Implementation Plan

**Create:** `lib/jobs/embed-thread.ts`
```typescript
import { getThread, updateThreadEmbedding } from '../threads';
import { OPENAI_API_KEY } from '../env';
import OpenAI from 'openai';

export async function embedThread(threadId: string): Promise<number[] | null> {
  try {
    if (!OPENAI_API_KEY) {
      console.log(`[JOB] Skipping embedding for thread ${threadId} (no API key)`);
      return null;
    }

    const thread = await getThread(threadId);
    if (!thread || !thread.summary) {
      return null; // No summary to embed
    }

    const client = new OpenAI({ apiKey: OPENAI_API_KEY });
    
    // Use text-embedding-3-small or text-embedding-ada-002
    const response = await client.embeddings.create({
      model: 'text-embedding-3-small',
      input: thread.summary,
    });

    const embedding = response.data[0]?.embedding;
    if (!embedding) return null;

    // Update thread with embedding
    await updateThreadEmbedding(threadId, embedding);

    return embedding;
  } catch (error: any) {
    console.error(`[JOB] Failed to embed thread ${threadId}:`, error.message);
    return null; // Graceful failure
  }
}
```

**Add:** `lib/threads.ts` function
```typescript
export async function updateThreadEmbedding(threadId: string, embedding: number[]): Promise<Thread | null> {
  const threads = await readThreads();
  if (!threads[threadId]) return null;
  
  threads[threadId].embedding = embedding;
  threads[threadId].updatedAt = Date.now();
  await writeThreads(threads);
  
  return threads[threadId];
}
```

**Trigger Points:**
1. After summary generated: In `summarizeThread()` job, after summary saved
   - Call `embedThread(threadId)` (async, non-blocking)

**Note:** Embedding is optional — if API key missing or embedding fails, suggestions fall back to keyword-based heuristics.

## Job 3: Suggestion Cache Refresh

### MVP Spec Requirements
**Trigger:**
- When new thread is added
- When thread summaries or embeddings change
- On dashboard open

**Task:**
- Generate 3–5 new suggestions using summaries, recency, embeddings
- Cache for fast dashboard load

**Idempotency:**
- Entirely ephemeral — overwrite on each run

**Failure:**
- Show fallback dashboard with minimal UI ("Start a new Page")

### Implementation Plan

**Current Implementation:**
- `app/page.tsx`: Fetches bundles on `useEffect` (on dashboard open)
- `app/api/thread-bundles/route.ts`: Generates bundles on-demand (no caching)

**Required Changes:**
- Add in-memory cache for bundles (optional, for performance)
- Cache key: timestamp of last thread update
- Cache TTL: 30 seconds (or until thread updated)

**Create:** `lib/jobs/refresh-suggestions.ts` (optional)
```typescript
// In-memory cache
let cachedBundles: ThreadBundle[] | null = null;
let cacheTimestamp: number = 0;
const CACHE_TTL_MS = 30 * 1000; // 30 seconds

export async function getCachedBundles(forceRefresh = false): Promise<ThreadBundle[]> {
  const now = Date.now();
  
  if (!forceRefresh && cachedBundles && (now - cacheTimestamp) < CACHE_TTL_MS) {
    return cachedBundles;
  }

  const bundles = await generateThreadBundles(5);
  cachedBundles = bundles;
  cacheTimestamp = now;
  
  return bundles;
}

export function invalidateSuggestionsCache() {
  cachedBundles = null;
  cacheTimestamp = 0;
}
```

**Trigger Points:**
1. On dashboard open: Already implemented (`app/page.tsx` fetches bundles)
2. After thread created: Call `invalidateSuggestionsCache()` (next dashboard load will refresh)
3. After thread updated: Call `invalidateSuggestionsCache()`

**Note:** Caching is optional — on-demand generation is acceptable for MVP.

## Job Execution Strategy

### Non-Blocking Execution
**Options:**
1. **Fire-and-forget API calls:**
   ```typescript
   // After message added
   fetch(`/api/jobs/summarize/${threadId}`, { method: 'POST' }).catch(() => {});
   ```
2. **setTimeout/setImmediate:**
   ```typescript
   // After message added
   setImmediate(() => {
     summarizeThread(threadId).catch(() => {});
   });
   ```
3. **Next.js API route with async handler:**
   ```typescript
   // app/api/jobs/summarize/[threadId]/route.ts
   export async function POST() {
     // Run job async, return immediately
     summarizeThread(threadId).catch(() => {});
     return NextResponse.json({ ok: true });
   }
   ```

**Recommendation:** Use Option 1 (fire-and-forget API calls) for simplicity and observability.

### Debouncing
**For Summary Generation:**
- If multiple messages added quickly, only summarize once
- Use debounce: wait 5 seconds after last message before summarizing
- Or: Only summarize when thread reaches exact thresholds (3, 10, 20 messages)

**Implementation:**
```typescript
// In-memory debounce map
const summaryDebounceMap = new Map<string, NodeJS.Timeout>();

export function debouncedSummarizeThread(threadId: string) {
  // Clear existing timeout
  const existing = summaryDebounceMap.get(threadId);
  if (existing) clearTimeout(existing);

  // Set new timeout
  const timeout = setTimeout(() => {
    summarizeThread(threadId).catch(() => {});
    summaryDebounceMap.delete(threadId);
  }, 5000); // 5 second debounce

  summaryDebounceMap.set(threadId, timeout);
}
```

## Scheduling Notes

### All Jobs Run Async
**Status:** ✅ Will be implemented
- Jobs never block user-visible actions
- User actions return immediately
- Jobs run in background

### Debounce or Queue as Needed
**Status:** ⚠️ Needs implementation
- Summary generation: Debounce 5 seconds after last message
- Embedding: Run immediately after summary (no debounce needed)
- Suggestions: Cache for 30 seconds, invalidate on thread update

### Jobs Must Not Block User Actions
**Status:** ✅ Will be implemented
- All jobs run async (fire-and-forget)
- User actions return immediately
- No await on job completion

## Design Principles

### Jobs Must Support Layered Thinking, Not Automate It
**Status:** ✅ Implemented
- Summaries help user find threads (not auto-categorize)
- Embeddings help suggestions (not auto-group)
- No background Page generation (user must trigger)

### No Background Page Generation or Synthesis
**Status:** ✅ Correct
- Pages only created when user explicitly requests
- No auto-synthesis or auto-grouping

### All Outputs Are User-Facing Only After Explicit Trigger
**Status:** ✅ Correct
- Summaries stored but only shown when user views thread
- Embeddings used for suggestions but suggestions are optional
- No auto-actions or auto-updates

## Implementation Checklist

- [ ] Create `lib/jobs/summarize-thread.ts`
- [ ] Create `lib/jobs/embed-thread.ts`
- [ ] Add `updateThreadSummary()` to `lib/threads.ts`
- [ ] Add `updateThreadEmbedding()` to `lib/threads.ts`
- [ ] Trigger summary job after message added (3+ messages)
- [ ] Trigger embedding job after summary generated
- [ ] Add debouncing for summary generation
- [ ] Create API routes for jobs (optional, for observability)
- [ ] Add job error logging
- [ ] Ensure jobs don't block user actions
- [ ] Test graceful degradation (no API key)
