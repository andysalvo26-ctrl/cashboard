# Patch Summary: Thread Summary Trigger Alignment

## Changes Made

### 1. Trigger Condition Fix (app/api/threads/[threadId]/messages/route.ts)

**Before:**
```typescript
const userMessageCount = allMessages.filter(m => m.role === 'user').length;
if (userMessageCount >= 3) {
  debouncedSummarizeThread(threadId);
}
```

**After:**
```typescript
if (allMessages.length >= 3) {
  debouncedSummarizeThread(threadId);
}
```

**Rationale:** Changed from 3+ user messages to 3+ total messages (user + assistant) to match implementation spec requirement.

### 2. Summarize Job Guard Fix (lib/jobs/summarize-thread.ts)

**Before:**
```typescript
const messages = await getThreadMessages(threadId);
const userMessages = messages.filter(m => m.role === 'user');

if (userMessages.length < 3) {
  console.log(`[JOB] Thread ${threadId} has ${userMessages.length} user messages, skipping summary`);
  return null;
}
```

**After:**
```typescript
const messages = await getThreadMessages(threadId);

if (messages.length < 3) {
  console.log(`[JOB] Thread ${threadId} has ${messages.length} total messages, skipping summary`);
  return null;
}

const userMessages = messages.filter(m => m.role === 'user');
```

**Rationale:** Changed guard to check total message count instead of user-only count. User message filtering moved after guard (still used for logging).

### 3. Revision Endpoint Hardening (app/api/artifacts/[artifactId]/revise/route.ts)

**Added:**
```typescript
// Explicit guard: temp artifactId requires draft in body
if (artifactId === 'temp' && !draft) {
  return NextResponse.json(
    { ok: false, error: 'draft required for temp revise' },
    { status: 400 }
  );
}
```

**Rationale:** Removes ambiguity around "temp" artifactId usage. Explicitly requires `draft` in body when `artifactId === 'temp'`, preventing 404 errors and clarifying API contract.

## Verification Steps

### Test Case: Thread Summary Triggers on 3 Total Messages

**Steps:**
1. Create a new thread (POST `/api/threads`)
2. Send first user message (POST `/api/threads/{threadId}/messages`)
   - Assistant reply is auto-generated
   - Total messages: 2 (1 user + 1 assistant)
   - **Expected:** No summary job triggered
3. Send second user message
   - Assistant reply is auto-generated
   - Total messages: 4 (2 user + 2 assistant)
   - **Expected:** Summary job triggered (debounced 5 seconds)
4. Wait 6+ seconds
5. Check `threads.json`:
   - Thread should have `summary` field populated
   - If `OPENAI_API_KEY` set: Thread should have `embedding` field populated

**Alternative Test Case (2 user + 1 assistant = 3 total):**
1. Create new thread
2. Send first user message → assistant replies (2 messages total)
3. Send second user message → **before assistant replies**, check if summary job triggers
   - **Note:** Summary job triggers after assistant message is added (total = 3)
   - Wait 6+ seconds after assistant reply
   - Verify summary appears in `threads.json`

### Test Case: Revision Endpoint "temp" Guard

**Steps:**
1. Generate a page preview (creates `pageDraft` in UI state)
2. Call `POST /api/artifacts/temp/revise` **without** `draft` in body:
   ```json
   {
     "revisionPrompt": "test"
   }
   ```
   - **Expected:** 400 error: "draft required for temp revise"
3. Call `POST /api/artifacts/temp/revise` **with** `draft` in body:
   ```json
   {
     "revisionPrompt": "test",
     "draft": { ...pageDraft object... }
   }
   ```
   - **Expected:** 200 OK with revised draft
   - **Verify:** No artifact created in `artifacts.json` (endpoint does not persist)

## Files Modified

1. `app/api/threads/[threadId]/messages/route.ts` - Changed trigger condition
2. `lib/jobs/summarize-thread.ts` - Changed guard condition
3. `app/api/artifacts/[artifactId]/revise/route.ts` - Added temp guard
4. `IMPLEMENTATION_VERIFICATION.md` - Updated documentation

## Impact

- **Breaking Change:** None (backward compatible)
- **Behavior Change:** Summaries now trigger earlier (after 3 total messages instead of 3 user messages)
- **API Change:** Revision endpoint now explicitly rejects `temp` without `draft` (was ambiguous before)
