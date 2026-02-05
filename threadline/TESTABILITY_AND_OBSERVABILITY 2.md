# TESTABILITY_AND_OBSERVABILITY.md

How testable the system actually is. What can be tested deterministically, what is hard to test, and what would need seams for a rewrite.

## Current Testing Approach

### E2E Tests (Playwright)

**Location**: `tests/e2e/*.spec.ts`

**Files**:
- `smoke.spec.ts`: Homepage loads
- `thread-create-and-message.spec.ts`: Create thread, send message
- `page-preview-and-commit.spec.ts`: Create page from threads
- `attach-page-to-thread.spec.ts`: Attach page to thread
- `search.spec.ts`: Global search
- `home.spec.ts`: Homepage interactions

**Setup**: Playwright with `webServer` config (starts Next.js dev server).

**Coverage**: High-level user flows. Tests actual UI interactions.

**Limitations**: Requires full stack running. Slow (seconds per test). Flaky if server not ready.

### Test Data

**Location**: `app/api/debug/seed/route.ts`

**Function**: `POST /api/debug/seed` generates demo data.

**Data**: 20 threads, 8-12 messages per thread, 8 pages, some pages attached to threads.

**Usage**: Called by Playwright tests to set up test data.

**Limitations**: Requires LLM API key (for page generation). Not deterministic (uses timestamps and random IDs).

## What Can Be Tested Deterministically

### File Operations

**Testable**: `lib/safe-fs.ts` functions (`safeRead()`, `safeWrite()`)

**How**: Create temp files, test read/write, verify atomic writes, test corruption handling.

**Deterministic**: Yes, file operations are deterministic.

**Current tests**: None (not tested).

### Data Validation

**Testable**: Zod schemas (`lib/threads.ts`, `lib/artifacts.ts`)

**How**: Test valid/invalid data structures, verify validation errors.

**Deterministic**: Yes, validation is deterministic.

**Current tests**: None (not tested).

### Thread/Message Operations

**Testable**: `lib/threads.ts` functions (`createThread()`, `addMessage()`, etc.)

**How**: Create temp files, test operations, verify state changes.

**Deterministic**: Yes, operations are deterministic (except ID generation uses timestamps).

**Current tests**: None (unit tests not present).

### Artifact Operations

**Testable**: `lib/artifacts.ts` functions (`createArtifact()`, `listArtifacts()`, etc.)

**How**: Create temp files, test operations, verify state changes.

**Deterministic**: Yes, operations are deterministic (except ID generation uses timestamps).

**Current tests**: None (unit tests not present).

## What Is Hard to Test

### LLM Integration

**Hard because**: Requires OpenAI API key, network calls, non-deterministic responses.

**Current approach**: E2E tests call real API (requires API key).

**Better approach**: Mock LLM client, test prompt construction, verify error handling.

**Seam needed**: Extract LLM client interface, inject mock in tests.

### File System Dependencies

**Hard because**: Tests need to create/cleanup files, avoid conflicts.

**Current approach**: E2E tests use real files (may leave test data).

**Better approach**: Use temp directories, cleanup after tests.

**Seam needed**: Abstract file paths, inject temp directory in tests.

### Time-Dependent Operations

**Hard because**: ID generation uses `Date.now()`, making IDs non-deterministic.

**Current approach**: Tests don't verify exact IDs.

**Better approach**: Mock `Date.now()` or use deterministic ID generator.

**Seam needed**: Extract ID generation, inject deterministic generator in tests.

### Concurrent Operations

**Hard because**: Mutex only works within same process, can't test multi-process races.

**Current approach**: Not tested.

**Better approach**: Test mutex behavior, verify serialization.

**Seam needed**: Extract mutex logic, test independently.

## What Is Coupled Too Tightly

### API Routes → File System

**Coupling**: API routes directly call `lib/threads.ts` and `lib/artifacts.ts`, which directly read/write files.

**Impact**: Can't test API routes without file system.

**Seam needed**: Inject storage interface, use in-memory storage in tests.

### Components → API Routes

**Coupling**: Components directly call `fetch('/api/...')`, hardcoded URLs.

**Impact**: Can't test components without running server.

**Seam needed**: Extract API client, inject mock in tests.

### LLM Client → OpenAI SDK

**Coupling**: `lib/ai/openai.ts` directly uses OpenAI SDK.

**Impact**: Can't test LLM integration without API key.

**Seam needed**: Extract LLM interface, inject mock in tests.

## Observability

### Logging

**Where**: Console logs throughout codebase.

**Format**: `[MODULE] Message` (e.g., `[THREADS] Creating thread:`, `[MESSAGES-API] Generating OpenAI response`).

**Level**: Info (no error/warn/debug levels).

**Visibility**: Server console only (not collected or aggregated).

**Limitations**: No structured logging, no log levels, no log aggregation.

### Error Tracking

**Where**: Try-catch blocks log errors to console.

**Format**: `console.error('[MODULE] Error:', error.message)`.

**Visibility**: Server console only.

**Limitations**: No error tracking service (Sentry, etc.). Errors not persisted.

### Metrics

**None**: No metrics collection (request count, latency, error rate, etc.).

**Limitations**: Can't monitor performance or detect issues.

### Debug Endpoints

**Location**: `app/api/debug/*`

**Routes**:
- `GET /api/debug/env`: Shows environment variables
- `GET /api/debug/openai`: Tests OpenAI connection
- `POST /api/debug/seed`: Generates demo data

**Usage**: Dev-only (not protected, should be removed in production).

**Limitations**: No authentication. Exposes sensitive info.

## What Would Need Seams for Rewrite

### Storage Abstraction

**Current**: Direct file system access (`lib/threads.ts`, `lib/artifacts.ts`).

**Seam needed**: Storage interface (e.g., `IStorage` with `read()`, `write()`, `list()` methods).

**Benefit**: Can swap file system for database without changing business logic.

### LLM Client Abstraction

**Current**: Direct OpenAI SDK usage (`lib/ai/openai.ts`).

**Seam needed**: LLM interface (e.g., `ILLMClient` with `generateChat()`, `generatePageDraft()` methods).

**Benefit**: Can swap OpenAI for other providers or mocks.

### ID Generation Abstraction

**Current**: Direct `Date.now()` and `Math.random()` usage.

**Seam needed**: ID generator interface (e.g., `IIdGenerator` with `generate()` method).

**Benefit**: Can use deterministic IDs in tests.

### API Client Abstraction

**Current**: Direct `fetch()` calls in components.

**Seam needed**: API client interface (e.g., `IApiClient` with `get()`, `post()` methods).

**Benefit**: Can mock API calls in component tests.

## Testability Summary

| Component | Testable | Deterministic | Current Tests | Seam Needed |
|-----------|----------|---------------|---------------|-------------|
| File operations | Yes | Yes | None | Storage interface |
| Data validation | Yes | Yes | None | None |
| Thread operations | Yes | Mostly* | None | ID generator |
| Message operations | Yes | Mostly* | None | ID generator |
| Artifact operations | Yes | Mostly* | None | ID generator |
| LLM integration | Hard | No | E2E only | LLM interface |
| API routes | Hard | Yes | E2E only | Storage interface |
| Components | Hard | Yes | E2E only | API client |

*Non-deterministic due to timestamp-based IDs.

**Key insight**: System is testable but not tested. E2E tests exist but no unit tests. Many seams needed for proper testability.
