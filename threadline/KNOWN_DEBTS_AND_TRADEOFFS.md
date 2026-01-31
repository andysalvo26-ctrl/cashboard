# KNOWN_DEBTS_AND_TRADEOFFS.md

Intentional and accidental compromises. This is not a TODO list—it's an explanation of why these exist.

## Security Shortcuts

### No Authentication

**What**: System has no user accounts, sessions, or permissions. All data is shared.

**Why accepted**: Simplified for OSS release. Single-user or trusted workspace assumption.

**Risk**: Anyone with file system access can read/write all data. Not suitable for multi-user or public deployment.

**Mitigation**: Deploy behind reverse proxy with authentication, or use file system permissions.

### No Input Validation (Beyond Type Checking)

**What**: API routes validate types (string, array, etc.) but do not validate content (length, format, sanitization).

**Why accepted**: Simplicity. Trusted input assumption (single-user or small team).

**Risk**: Malformed input could corrupt JSON files or cause crashes.

**Mitigation**: Zod schemas provide some validation, but not comprehensive.

### No Rate Limiting

**What**: API routes have no rate limiting or request throttling.

**Why accepted**: Single-user or small-team assumption. Not a public API.

**Risk**: Rapid requests could overwhelm OpenAI API or cause file system contention.

**Mitigation**: Client-side debouncing, but no server-side protection.

## Scalability Limits

### Single-File JSON Storage

**What**: All threads stored in `threads.json`, all messages in `messages.json`, all artifacts in `artifacts.json`.

**Why accepted**: Simplicity. File-based storage is easy to understand, backup, and migrate.

**Limitation**: 
- File size grows linearly with data
- Entire file must be read/written for any operation
- No indexing or querying (must load all data to filter)

**Breakpoint**: ~10,000 threads or ~100,000 messages becomes slow (seconds to load).

**Mitigation**: None currently. Would require database migration.

### In-Process Mutex

**What**: Mutex only prevents concurrent writes within same process.

**Why accepted**: Zero-dependency solution. Works for single-instance deployment.

**Limitation**: 
- Does not prevent concurrent writes from multiple processes
- Does not prevent concurrent writes from multiple instances
- Does not prevent race conditions in distributed systems

**Breakpoint**: Multiple Next.js instances or multiple processes writing simultaneously will corrupt data.

**Mitigation**: None currently. Would require distributed locking (Redis, database, etc.).

### No Caching

**What**: Every API request reads JSON files from disk. No in-memory cache.

**Why accepted**: Simplicity. File reads are fast enough for small datasets.

**Limitation**: 
- Repeated reads of same data (e.g., thread list) hit disk every time
- No cache invalidation needed (files are source of truth)

**Breakpoint**: High request volume or large files become slow.

**Mitigation**: None currently. Could add in-memory cache with file watcher for invalidation.

### No Pagination

**What**: API routes return all threads/messages/artifacts. No pagination or limits.

**Why accepted**: Simplicity. Small datasets don't need pagination.

**Limitation**: 
- Large datasets cause slow responses
- Large payloads consume memory and bandwidth

**Breakpoint**: ~1,000 items becomes noticeable (hundreds of KB JSON).

**Mitigation**: None currently. Would require pagination API.

## Performance Bottlenecks

### Synchronous File I/O

**What**: All file operations are async (`await fs.readFile`, `await fs.writeFile`) but block the event loop during I/O.

**Why accepted**: Node.js standard. File I/O is inherently blocking at OS level.

**Limitation**: 
- Multiple concurrent requests cause file I/O contention
- Large files take time to read/write

**Breakpoint**: ~10 concurrent requests with large files causes noticeable latency.

**Mitigation**: Mutex serializes writes, but reads can still contend.

### No Connection Pooling

**What**: OpenAI client created once per process, but no connection pooling or request queuing.

**Why accepted**: OpenAI API handles rate limiting. Simple client is sufficient.

**Limitation**: 
- Rapid requests could hit OpenAI rate limits
- No retry logic or exponential backoff

**Breakpoint**: ~60 requests/minute (OpenAI rate limit for some models).

**Mitigation**: None currently. Would require request queuing and retry logic.

### Full Context Sent Every Time

**What**: Chat messages include full conversation history (last 20 messages) and full Page content (if attached).

**Why accepted**: Simplicity. LLM needs full context for coherent responses.

**Limitation**: 
- Large Page content consumes tokens
- Long conversation history consumes tokens
- Token limits (e.g., 128K for gpt-4o-mini) can be exceeded

**Breakpoint**: ~50K tokens (large Page + long conversation) approaches limits.

**Mitigation**: Conversation history limited to last 20 messages. Page content not truncated (could be optimized).

## Why These Were Likely Accepted

### Simplicity Over Scale

**Principle**: Build for single-user or small-team use case first. Scale later if needed.

**Evidence**: File-based storage, no database, no caching, no pagination.

**Tradeoff**: System is easy to understand and deploy, but does not scale.

### Correctness Over Performance

**Principle**: Ensure data integrity (atomic writes, mutex) even if it's slower.

**Evidence**: Atomic writes, mutex, Zod validation, corruption handling.

**Tradeoff**: Writes are serialized and slower, but data is safe.

### Explicit Over Implicit

**Principle**: User must explicitly authorize all actions. No hidden automation.

**Evidence**: Preview ≠ Commit, explicit context only, no auto-linking.

**Tradeoff**: More user clicks, but user maintains control.

### Graceful Degradation Over Hard Failures

**Principle**: System should work even if LLM is unavailable.

**Evidence**: `OPENAI_API_KEY` optional, graceful error handling, fallback for legacy format.

**Tradeoff**: Some features disabled without LLM, but core system still works.

## Accidental Debts (Not Intentional)

### Legacy Format Support

**What**: System supports three artifact formats: `pageDraft` (new), `blocks` (legacy), `markdown` (legacy).

**Why exists**: Evolution of data model. Legacy formats kept for backward compatibility.

**Debt**: Code complexity from supporting multiple formats. Migration path unclear.

**Fix**: Would require migration script to convert all legacy artifacts to new format.

### Inconsistent Naming

**What**: "Artifact" vs "Page" used interchangeably. "Thread" vs "Chat" used interchangeably.

**Why exists**: Evolution of product naming. Code uses "Artifact", UI uses "Page".

**Debt**: Confusion for developers. Inconsistent API/UI terminology.

**Fix**: Would require renaming throughout codebase (breaking change).

### No Migration Path

**What**: No way to migrate data between formats or versions.

**Why exists**: Early stage product. Data model still evolving.

**Debt**: Future changes could break existing data.

**Fix**: Would require versioning and migration scripts.
