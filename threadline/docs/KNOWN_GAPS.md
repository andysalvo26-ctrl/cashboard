# Known Gaps

**Last Updated:** 2026-01-30

## Verified Gaps (Found in Code)

### Security

#### Data Isolation Missing
- **Issue:** Threads, messages, and artifacts are NOT session-isolated (shared across all entitled users)
- **Location:** `lib/threads.ts` (lines 35-45), `lib/artifacts.ts` (lines 70-84)
- **Risk:** All entitled users can access all data
- **Impact:** High - data leakage between users
- **Fix:** Add session filtering to all read operations

#### Auth Inconsistency
- **Issue:** Thread/message routes do NOT check entitlement; artifact routes do
- **Location:** `app/api/threads/**/route.ts` (no auth checks), `app/api/artifacts/**/route.ts` (has auth checks)
- **Risk:** Unauthorized access to threads/messages if entitlement check bypassed
- **Impact:** Medium - inconsistent security model
- **Fix:** Add entitlement checks to all thread/message routes OR remove from artifact routes (choose one pattern)

#### No CSRF Protection
- **Issue:** API routes don't verify CSRF tokens (relies on `sameSite: 'lax'` cookie only)
- **Location:** All `app/api/**/route.ts` files
- **Risk:** CSRF attacks on state-changing operations
- **Impact:** Medium - state-changing operations vulnerable
- **Fix:** Add CSRF token verification to POST/PATCH/DELETE routes

#### No Rate Limiting
- **Issue:** No rate limiting on API endpoints
- **Location:** All API routes
- **Risk:** OpenAI API abuse, DoS attacks
- **Impact:** High - cost and availability risk
- **Fix:** Add rate limiting middleware (e.g., `@upstash/ratelimit`)

#### No Input Validation Length Limits
- **Issue:** No max length validation on user inputs (title, content, etc.)
- **Location:** All API routes accepting user input
- **Risk:** DoS via large payloads, token overflow
- **Impact:** Medium - performance and cost risk
- **Fix:** Add max length validation to all input fields

### Correctness

#### No Foreign Key Validation
- **Issue:** Creating message with invalid `threadId` succeeds silently
- **Location:** `lib/threads.ts` (lines 157-188)
- **Risk:** Orphaned messages, data inconsistency
- **Impact:** Low - data integrity risk
- **Fix:** Validate `threadId` exists before creating message

#### No Referential Integrity
- **Issue:** Deleting thread doesn't delete associated messages
- **Location:** No thread deletion endpoint exists
- **Risk:** Orphaned messages if thread deletion added
- **Impact:** Low - no deletion endpoint currently
- **Fix:** Add cascade delete or explicit cleanup

#### No Transaction Support
- **Issue:** Multiple file writes are not atomic (e.g., artifact + items)
- **Location:** `lib/artifacts.ts` (lines 136-210)
- **Risk:** Partial failures leave data inconsistent
- **Impact:** Medium - data corruption risk
- **Fix:** Add transaction wrapper or two-phase commit

#### No Schema Validation
- **Issue:** No validation for JSON file structure (malformed JSON can crash app)
- **Location:** All `readArtifacts()`, `readThreads()`, etc.
- **Risk:** App crash on corrupted JSON
- **Impact:** Medium - availability risk
- **Fix:** Add JSON schema validation (e.g., Zod)

#### Concurrent Write Risk
- **Issue:** No file locking; concurrent writes can corrupt JSON
- **Location:** All `writeThreads()`, `writeArtifacts()`, etc.
- **Risk:** Data corruption on concurrent requests
- **Impact:** High - data loss risk
- **Fix:** Add file locking or use database

### Performance

#### No Pagination
- **Issue:** All data loaded in full (threads, messages, artifacts)
- **Location:** `getAllThreads()`, `getAllMessages()`, `listArtifacts()`
- **Risk:** Performance degradation with large datasets
- **Impact:** High - scalability issue
- **Fix:** Add pagination with cursor-based or offset-based pagination

#### N+1 Queries
- **Issue:** Loading threads with messages requires separate call per thread
- **Location:** `app/app/layout.tsx` (sidebar), `app/artifacts/[artifactId]/page.tsx` (sources)
- **Risk:** Slow performance with many threads
- **Impact:** Medium - performance degradation
- **Fix:** Batch message fetching or denormalize message counts

#### No Caching
- **Issue:** Every API request reads from disk (no in-memory cache)
- **Location:** All read operations
- **Risk:** Slow performance, high disk I/O
- **Impact:** Medium - performance issue
- **Fix:** Add in-memory cache with TTL (e.g., Redis or simple Map)

#### Token Overflow Risk
- **Issue:** No token counting or truncation for context building
- **Location:** `buildPageContext()` function
- **Risk:** Context exceeds model limits, API errors
- **Impact:** Medium - API failures
- **Fix:** Add token counting and truncation logic

#### Polling Overhead
- **Issue:** Sidebar polls data every 2 seconds
- **Location:** `app/app/layout.tsx` (line 99)
- **Risk:** Unnecessary server load
- **Impact:** Low - performance overhead
- **Fix:** Use WebSocket/SSE for real-time updates or increase poll interval

### Product Holes

#### Export Incomplete
- **Issue:** Export endpoint doesn't handle `pageDraft` format
- **Location:** `app/api/artifacts/[artifactId]/export/route.ts` (lines 57-129)
- **Risk:** Users can't export newest format
- **Impact:** Medium - feature gap
- **Fix:** Add `pageDraft` → Markdown conversion

#### No Thread Deletion
- **Issue:** No endpoint to delete threads (only archive)
- **Location:** No deletion endpoint exists
- **Risk:** Users can't permanently delete threads
- **Impact:** Low - archive serves as soft delete
- **Fix:** Add `DELETE /api/threads/[threadId]` endpoint

#### No Page Deletion UI
- **Issue:** No UI to delete pages (only API endpoint exists)
- **Location:** `app/artifacts/[artifactId]/page.tsx` (no delete button)
- **Risk:** Users can't delete pages from UI
- **Impact:** Low - API exists, just missing UI
- **Fix:** Add delete button to page view

#### No Bulk Operations
- **Issue:** No bulk archive/delete for threads or pages
- **Location:** No bulk endpoints exist
- **Risk:** Users can't manage many items efficiently
- **Impact:** Low - convenience feature
- **Fix:** Add bulk operations API + UI

### Testing Gaps

#### No Unit Tests
- **Issue:** No unit tests for library functions
- **Location:** No test files found (except E2E)
- **Risk:** Bugs in core logic not caught
- **Impact:** Medium - quality risk
- **Fix:** Add unit tests for `lib/**` functions

#### Limited E2E Coverage
- **Issue:** Only one E2E test file (`tests/robot-run.spec.ts`)
- **Location:** `tests/robot-run.spec.ts`
- **Risk:** Many flows not tested
- **Impact:** Medium - regression risk
- **Fix:** Add E2E tests for all major flows

#### No Integration Tests
- **Issue:** No tests for API routes
- **Location:** No integration test files
- **Risk:** API bugs not caught
- **Impact:** Medium - quality risk
- **Fix:** Add integration tests for API routes

## Suspected Gaps (Needs Confirmation)

### Security

#### Webhook Verification Missing
- **Suspicion:** Stripe webhooks may not be verified (no webhook endpoint found)
- **Check:** Verify if Stripe webhooks are configured elsewhere
- **Impact:** Medium - webhook replay attacks possible

#### Session Fixation Risk
- **Suspicion:** Session ID generated client-side (needs verification)
- **Check:** Verify session ID generation is server-side only
- **Impact:** Low - session fixation attacks possible

### Performance

#### No Database Indexes
- **Suspicion:** File-based storage has no indexes (linear scans)
- **Check:** Verify search performance with large datasets
- **Impact:** High - slow searches with many records

#### No Connection Pooling
- **Suspicion:** OpenAI client may not reuse connections
- **Check:** Verify OpenAI SDK connection reuse
- **Impact:** Low - connection overhead

### Product

#### No Export Formats
- **Suspicion:** Only Markdown export supported (no PDF, DOCX, etc.)
- **Check:** Verify if other formats needed
- **Impact:** Low - feature gap

#### No Sharing/Privacy Controls
- **Suspicion:** No way to share pages or control visibility
- **Check:** Verify if sharing needed
- **Impact:** Low - feature gap

## Quick Wins (Low Effort, High Value)

1. **Add entitlement checks to thread/message routes** (1-2 hours)
   - Copy `checkEntitlement()` pattern from artifact routes
   - Add to all thread/message routes

2. **Add input length validation** (1 hour)
   - Add max length checks to all API routes
   - Return 400 if exceeded

3. **Add foreign key validation** (1 hour)
   - Validate `threadId` exists before creating message
   - Return 400 if invalid

4. **Add pagination to list endpoints** (2-3 hours)
   - Add `limit` and `offset` query params
   - Update `getAllThreads()`, `getAllMessages()`, `listArtifacts()`

5. **Add export support for pageDraft format** (2 hours)
   - Convert `pageDraft` sections to Markdown
   - Update export endpoint

## Deeper Refactors (High Effort, High Value)

1. **Add session isolation** (1-2 weeks)
   - Add session ID to all data models
   - Filter all reads by session ID
   - Migration script for existing data

2. **Migrate to database** (2-4 weeks)
   - Replace file-based storage with SQLite/Postgres
   - Add proper indexes, transactions, foreign keys
   - Migration script for JSON → DB

3. **Add rate limiting** (1 week)
   - Implement rate limiting middleware
   - Configure limits per endpoint
   - Add Redis for distributed rate limiting

4. **Add WebSocket/SSE for real-time updates** (1-2 weeks)
   - Replace polling with WebSocket/SSE
   - Broadcast updates to connected clients
   - Handle reconnection logic

5. **Add comprehensive testing** (2-4 weeks)
   - Unit tests for all library functions
   - Integration tests for all API routes
   - E2E tests for all major flows

## Verification Checklist

### Things Verified
- ✅ File-based JSON storage locations
- ✅ Session isolation gap (entitlement isolated, data not)
- ✅ Auth inconsistency (thread routes vs artifact routes)
- ✅ Preview ≠ Create boundary (strictly enforced)
- ✅ No hidden context (only attached Pages)
- ✅ Thread sorting stability (lastActivityAt vs updatedAt)
- ✅ Export format gap (pageDraft not supported)
- ✅ No pagination (all data loaded)
- ✅ No rate limiting
- ✅ No CSRF protection

### Things Still Uncertain
- ⚠️ Stripe webhook configuration (no endpoint found)
- ⚠️ Session ID generation security (needs verification)
- ⚠️ OpenAI connection pooling (needs verification)
- ⚠️ Token counting implementation (needs verification)
- ⚠️ Concurrent write frequency (needs monitoring)
