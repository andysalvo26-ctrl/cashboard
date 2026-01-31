# ERROR_HANDLING_AND_FAILURE_MODES.md

How the system fails today. Runtime crashes, silent failures, graceful degradations, and user-visible vs invisible failures.

## Runtime Crashes

### File System Errors

**Where**: `lib/safe-fs.ts` → `safeRead()`, `safeWrite()`

**Causes**:
- Disk full (`ENOSPC`)
- Permission denied (`EACCES`)
- File system errors

**Handling**:
- `safeRead()`: Returns fallback on `ENOENT` (file missing), throws on other errors
- `safeWrite()`: Throws error (logged, then propagated)

**User-visible**: API returns 500 error, user sees error toast.

**Recovery**: User can retry. No automatic recovery.

### JSON Parse Errors

**Where**: `lib/safe-fs.ts` → `safeRead()`

**Causes**:
- Corrupted JSON file
- Invalid JSON syntax

**Handling**:
- Detects `SyntaxError` or `ZodError`
- Moves corrupted file to `.corrupt.{timestamp}`
- Returns fallback (empty object/array)

**User-visible**: Data appears empty (no error shown). Corrupted file backed up.

**Recovery**: User can restore from backup or recreate data.

### Zod Validation Errors

**Where**: `lib/safe-fs.ts` → `safeRead()` (with schema)

**Causes**:
- Data structure doesn't match schema
- Missing required fields
- Invalid types

**Handling**:
- Detects `ZodError`
- Moves corrupted file to `.corrupt.{timestamp}`
- Returns fallback (empty object/array)

**User-visible**: Data appears empty (no error shown). Corrupted file backed up.

**Recovery**: User can restore from backup or recreate data.

### Missing LLM API Key

**Where**: `lib/ai/openai.ts` → `requireClient()`

**Causes**: `OPENAI_API_KEY` environment variable not set.

**Handling**:
- `requireClient()` throws error with message
- API route catches error, returns 500

**User-visible**: Error toast: "LLM disabled: set OPENAI_API_KEY in .env.local" (dev) or "LLM service unavailable" (prod).

**Recovery**: User sets `OPENAI_API_KEY` and restarts server.

**Graceful degradation**: App still works without LLM (chat and page creation disabled).

## Silent Failures

### API Route Errors Not Caught

**Where**: API routes without try-catch

**Causes**: Unhandled exceptions in route handlers.

**Handling**: Next.js returns 500 error (generic).

**User-visible**: Generic error message. No specific error details.

**Recovery**: Check server logs for error details.

### File Write Race Conditions

**Where**: `lib/safe-fs.ts` → `safeWrite()` (mutex only prevents same-process races)

**Causes**: Multiple processes or instances writing simultaneously.

**Handling**: No protection. Last write wins (data loss possible).

**User-visible**: Data may be lost or corrupted. No error shown.

**Recovery**: None. Data loss permanent.

### Invalid Thread/Message IDs

**Where**: `lib/threads.ts` → `getThread()`, `getThreadMessages()`

**Causes**: Invalid ID passed to function.

**Handling**: Returns `null` or empty array (no error thrown).

**User-visible**: Data appears missing (no error shown).

**Recovery**: User can recreate or check ID validity.

### Missing Page References

**Where**: `app/api/threads/[threadId]/messages/route.ts` → `buildPageContext()`

**Causes**: `attachedPageIds` contains invalid page ID.

**Handling**: Skips missing page, logs warning, continues.

**User-visible**: Context may be incomplete (no error shown).

**Recovery**: User can re-attach page or check page ID.

## Graceful Degradations

### LLM Unavailable (Chat)

**Where**: `app/api/threads/[threadId]/messages/route.ts`

**Behavior**: Returns 500 error, user sees error toast.

**Degradation**: Chat disabled. User cannot send messages.

**Recovery**: Set `OPENAI_API_KEY` and retry.

### LLM Unavailable (Page Preview)

**Where**: `app/api/artifacts/preview/route.ts`

**Behavior**: Returns 503 error (new format) or falls back to simple blocks (legacy format).

**Degradation**: 
- New format: Preview generation disabled
- Legacy format: Falls back to `generateSimpleDocBlocks()` (no LLM)

**Recovery**: Set `OPENAI_API_KEY` and retry.

### Corrupted Data Files

**Where**: `lib/safe-fs.ts` → `safeRead()`

**Behavior**: Moves corrupted file to backup, returns empty fallback.

**Degradation**: Data appears empty. User can continue (empty state).

**Recovery**: User can restore from `.corrupt.{timestamp}` backup or recreate data.

### Missing Data Files

**Where**: `lib/safe-fs.ts` → `safeRead()`

**Behavior**: Returns empty fallback (`{}` or `[]`).

**Degradation**: Data appears empty. User can continue (empty state).

**Recovery**: User creates first thread/page (file created on first write).

## User-Visible Failures

### Error Toasts

**Where**: Various components (`app/threads/[threadId]/page.tsx`, `app/artifacts/new/page.tsx`)

**Triggers**:
- API errors (500, 503, etc.)
- Network errors
- Validation errors

**Display**: Toast component shows error message.

**Dismissal**: User clicks to dismiss or auto-dismisses after timeout.

### Alert Dialogs

**Where**: `app/page.tsx` → `handleNewChat()`, `handleSendPrompt()`

**Triggers**:
- Non-JSON API response
- API returns `ok: false`
- Missing data in response

**Display**: Browser `alert()` dialog.

**Dismissal**: User clicks OK.

### Loading States

**Where**: Various components

**Triggers**: Data fetching, API calls, LLM generation.

**Display**: Skeleton loaders, loading spinners, disabled buttons.

**Dismissal**: Automatically when operation completes.

## Invisible Failures

### Mutex Race Conditions

**Where**: `lib/safe-fs.ts` → `safeWrite()` (in-process mutex)

**Behavior**: Multiple processes can write simultaneously (data loss possible).

**Visibility**: None. No error logged or shown.

**Impact**: Data corruption or loss.

### Invalid Model Fallback

**Where**: `lib/ai/model-presets.ts` → `resolvePresetModel()`

**Behavior**: Falls back to `'gpt-4o-mini'` if preset invalid or model unavailable.

**Visibility**: Warning logged, but user not notified.

**Impact**: User may get different model than expected.

### Conversation History Truncation

**Where**: `app/api/threads/[threadId]/messages/route.ts` → `existingMessages.slice(-20)`

**Behavior**: Only last 20 messages sent to LLM (older messages ignored).

**Visibility**: None. User not notified.

**Impact**: LLM may not have full context if conversation is long.

### Page Context Truncation

**Where**: `app/api/threads/[threadId]/messages/route.ts` → `buildPageContext()`

**Behavior**: Full Page content sent to LLM (no truncation).

**Visibility**: None. User not notified.

**Impact**: Large Pages may exceed token limits (not handled).

## Failure Mode Summary

| Failure | Where | Handling | User-Visible | Recovery |
|---------|-------|----------|--------------|----------|
| Disk full | `safeWrite()` | Throws error | Error toast | Retry after freeing space |
| Corrupted JSON | `safeRead()` | Backup + fallback | Data empty | Restore backup |
| Missing API key | `requireClient()` | Throws error | Error toast | Set API key |
| LLM API failure | API routes | Returns 500 | Error toast | Retry |
| Invalid ID | `getThread()` | Returns null | Data missing | Check ID |
| Missing page | `buildPageContext()` | Skips + warns | Context incomplete | Re-attach page |
| Race condition | `safeWrite()` | No protection | Data loss | None |
| Model invalid | `resolvePresetModel()` | Falls back | Warning logged | None |
| History truncation | Message API | Silent | None | None |

## Error Propagation

### API Routes

**Pattern**: Try-catch around handler, returns `{ ok: false, error: string }` on error.

**Example**:
```typescript
try {
  // ... operation
  return NextResponse.json({ ok: true, data });
} catch (error: any) {
  return NextResponse.json(
    { ok: false, error: error.message || 'Failed' },
    { status: 500 }
  );
}
```

### Client Components

**Pattern**: Try-catch around fetch, shows error toast or alert.

**Example**:
```typescript
try {
  const response = await fetch('/api/...');
  const data = await response.json();
  if (!data.ok) {
    alert(`Error: ${data.error}`);
    return;
  }
  // ... success
} catch (error) {
  alert('Failed. Please try again.');
}
```

## Error Recovery Strategies

### Automatic Recovery

**None currently**: No automatic retry, no exponential backoff, no circuit breakers.

### Manual Recovery

**User actions**:
- Retry operation (click button again)
- Refresh page (reloads data)
- Check server logs (for debugging)

### Data Recovery

**Corrupted files**: Backed up to `.corrupt.{timestamp}`. User can restore manually.

**Missing files**: Created on first write. User can recreate data.

**Lost data**: No recovery. Data loss permanent.
