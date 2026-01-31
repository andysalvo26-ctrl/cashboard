# PERFORMANCE_CHARACTERISTICS.md

Observed performance properties. What operations are synchronous, what blocks rendering, what is streamed, and where bottlenecks likely emerge.

## Synchronous Operations

### File Reads

**Where**: `lib/safe-fs.ts` → `safeRead()`

**Operation**: `fs.readFile(filePath, 'utf-8')` (async, but blocks during I/O)

**Blocking**: Yes, during file I/O (OS-level blocking).

**Impact**: Multiple concurrent reads contend for disk I/O. Slows down with large files.

**Bottleneck**: Reading entire `threads.json` or `messages.json` file for every API request.

### File Writes

**Where**: `lib/safe-fs.ts` → `safeWrite()`

**Operation**: `fs.writeFile()` → `fs.rename()` (async, but blocks during I/O)

**Blocking**: Yes, during file I/O (OS-level blocking).

**Impact**: Writes serialized by mutex (only one write at a time per file). Slows down with concurrent writes.

**Bottleneck**: All writes to same file are serialized. High write volume causes queue.

### JSON Parsing

**Where**: `lib/safe-fs.ts` → `safeRead()` → `JSON.parse()`

**Operation**: Synchronous JSON parsing.

**Blocking**: Yes, blocks event loop during parse.

**Impact**: Large JSON files (10K+ threads/messages) take time to parse.

**Bottleneck**: Parsing entire file on every read. No incremental parsing.

### Zod Validation

**Where**: `lib/safe-fs.ts` → `safeRead()` → `schema.parse()`

**Operation**: Synchronous validation.

**Blocking**: Yes, blocks event loop during validation.

**Impact**: Validates entire data structure. Slows down with large datasets.

**Bottleneck**: Validates all threads/messages/artifacts on every read.

## Rendering Blockers

### Initial Data Load

**Where**: `app/page.tsx`, `app/threads/layout.tsx`, `app/threads/[threadId]/page.tsx`

**Operation**: `useEffect` fetches data on mount.

**Blocking**: Yes, renders skeleton until data loaded.

**Impact**: First render shows loading state. User waits for API response.

**Bottleneck**: Sequential API calls (not parallelized in all cases).

### Message Rendering

**Where**: `app/threads/[threadId]/page.tsx`

**Operation**: Renders all messages in thread.

**Blocking**: Yes, blocks until all messages rendered.

**Impact**: Long threads (100+ messages) take time to render.

**Bottleneck**: No virtualization. All messages rendered at once.

### Preview Rendering

**Where**: `app/artifacts/new/page.tsx`

**Operation**: Renders preview sections with checkboxes.

**Blocking**: Yes, blocks until preview generated and rendered.

**Impact**: Large previews (20+ sections) take time to render.

**Bottleneck**: No virtualization. All sections rendered at once.

## Streaming Operations

### Chat Streaming

**Where**: `app/api/threads/[threadId]/messages/stream/route.ts`

**Operation**: Server-Sent Events (SSE) stream.

**Streaming**: Yes, tokens streamed as they arrive from LLM.

**Impact**: User sees response incrementally. Better perceived performance.

**Bottleneck**: Network latency between tokens. No backpressure handling.

### Non-Streaming Chat

**Where**: `app/api/threads/[threadId]/messages/route.ts`

**Operation**: Waits for full LLM response before returning.

**Streaming**: No, blocks until complete response.

**Impact**: User waits for full response. Slower perceived performance.

**Bottleneck**: LLM response time (typically 2-5 seconds).

## Scalability Characteristics

### File Size Growth

**Linear growth**: File size grows linearly with data.

**Breakpoint**: ~10K threads or ~100K messages becomes slow (seconds to read/parse).

**Bottleneck**: Entire file must be read/parsed/validated for any operation.

**Mitigation**: None currently. Would require database or indexing.

### Concurrent Reads

**Contention**: Multiple concurrent reads contend for disk I/O.

**Breakpoint**: ~10 concurrent reads with large files causes noticeable latency.

**Bottleneck**: Disk I/O serialization at OS level.

**Mitigation**: None currently. Would require caching.

### Concurrent Writes

**Serialization**: Mutex serializes writes to same file.

**Breakpoint**: ~5 concurrent writes causes queue (writes wait for mutex).

**Bottleneck**: In-process mutex (only one write at a time).

**Mitigation**: None currently. Would require distributed locking or database.

### API Request Volume

**No rate limiting**: API routes have no rate limiting.

**Breakpoint**: ~100 requests/second may overwhelm file system.

**Bottleneck**: File I/O contention and JSON parsing.

**Mitigation**: None currently. Would require rate limiting or caching.

## Performance Bottlenecks

### File I/O Contention

**Where**: All file operations (`safeRead()`, `safeWrite()`)

**Cause**: Single-file storage. Entire file read/written for any operation.

**Impact**: High latency with large files or concurrent requests.

**Likely emerges**: At ~10K threads or ~100 concurrent requests.

### JSON Parsing Overhead

**Where**: `safeRead()` → `JSON.parse()`

**Cause**: Parses entire file on every read.

**Impact**: CPU usage spikes with large files.

**Likely emerges**: At ~50K messages or ~5K threads.

### Zod Validation Overhead

**Where**: `safeRead()` → `schema.parse()`

**Cause**: Validates entire data structure on every read.

**Impact**: CPU usage spikes with large datasets.

**Likely emerges**: At ~10K threads or ~100K messages.

### LLM API Latency

**Where**: `generateChatReply()`, `generatePageDraft()`

**Cause**: Network round-trip to OpenAI API.

**Impact**: 2-5 second latency per LLM call.

**Likely emerges**: Always (inherent to external API).

### Conversation History Size

**Where**: `app/api/threads/[threadId]/messages/route.ts` → `existingMessages.slice(-20)`

**Cause**: Sends last 20 messages to LLM (may be large).

**Impact**: Token usage and API latency increase with long messages.

**Likely emerges**: At ~20 messages with long content (1000+ tokens per message).

### Page Context Size

**Where**: `buildPageContext()` → Full Page content sent to LLM

**Cause**: No truncation of Page content.

**Impact**: Token usage increases with large Pages. May exceed token limits.

**Likely emerges**: At ~50K tokens per Page (not explicitly handled).

## Optimization Opportunities

### Caching

**Not implemented**: No in-memory cache for file reads.

**Potential**: Cache `threads.json`, `messages.json`, `artifacts.json` in memory. Invalidate on write.

**Impact**: Eliminates file I/O for reads. Reduces latency significantly.

### Pagination

**Not implemented**: API routes return all data.

**Potential**: Add pagination to `GET /api/threads`, `GET /api/artifacts`.

**Impact**: Reduces payload size and parsing time.

### Incremental Parsing

**Not implemented**: Parses entire file on every read.

**Potential**: Use streaming JSON parser or database.

**Impact**: Reduces parsing time for large files.

### Virtualization

**Not implemented**: Renders all messages/sections at once.

**Potential**: Use React virtualization (e.g., `react-window`).

**Impact**: Reduces render time for long lists.

### Request Batching

**Not implemented**: Multiple API calls made sequentially.

**Potential**: Batch multiple reads into single file read.

**Impact**: Reduces file I/O operations.

## Performance Summary

| Operation | Type | Blocking | Scalability | Bottleneck |
|-----------|------|----------|-------------|------------|
| File read | Async I/O | Yes (during I/O) | Poor (linear) | Entire file read |
| File write | Async I/O | Yes (during I/O) | Poor (serialized) | Mutex serialization |
| JSON parse | Sync | Yes | Poor (linear) | Entire file parsed |
| Zod validation | Sync | Yes | Poor (linear) | Entire structure validated |
| LLM call | Network | Yes | N/A | API latency |
| Message render | Sync | Yes | Poor (all at once) | No virtualization |
| Chat stream | Stream | No | Good | Network latency |

**Key insight**: File-based storage doesn't scale. Performance degrades linearly with data size. No caching or optimization currently implemented.
