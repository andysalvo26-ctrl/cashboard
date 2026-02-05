# ARCHITECTURE_REALITY.md

What the system actually runs on. No "shoulds." Only "is."

## Persistence Model

### File-Based JSON Storage

**Files**:
- `threads.json`: Maps `threadId -> Thread` (object with thread metadata)
- `messages.json`: Maps `messageId -> Message` (object with all messages across all threads)
- `artifacts.json`: Maps `artifactId -> Artifact` (object with Page metadata and content)
- `artifact_items.json`: Maps `itemId -> ArtifactItem` (legacy format, only used if artifact has `items`)

**Location**: All files stored in `process.cwd()` (Next.js working directory, typically `threadline/`).

**Format**: Pretty-printed JSON (2-space indent) for human readability.

### Atomic Writes

**Implementation**: `lib/safe-fs.ts`

**Mechanism**:
1. Write to temp file: `{filePath}.tmp.{timestamp}.{random}`
2. Atomic rename: `fs.rename(tempPath, filePath)` (atomic on most filesystems)
3. Cleanup: If write fails, temp file deleted

**Why**: Prevents corruption from partial writes (e.g., process crash during write).

### In-Process Mutex

**Implementation**: `lib/safe-fs.ts`

**Mechanism**:
- Map of `filePath -> Promise<void>` tracks pending operations
- Each write waits for previous write to complete
- Mutex cleared after write completes

**Limitation**: Only prevents concurrent writes within same process. Does not prevent concurrent writes from multiple processes or instances.

**Why**: Simple, zero-dependency solution for single-instance deployment.

### Zod Validation on Read

**Implementation**: `lib/safe-fs.ts` → `safeRead()`

**Mechanism**:
- Reads JSON file
- Parses JSON
- Validates against Zod schema
- Returns validated data or fallback

**Corruption handling**:
- If JSON parse fails → move to `.corrupt.{timestamp}`, return fallback
- If Zod validation fails → move to `.corrupt.{timestamp}`, return fallback
- If file missing → return fallback (empty object/array)

**Why**: Prevents crashes from malformed JSON. Graceful degradation.

## Execution Model

### Next.js App Router

**Framework**: Next.js 16+ with App Router (React Server Components).

**Structure**:
- `app/`: Routes and layouts
- `app/api/`: API routes (server-side)
- `app/threads/[threadId]/`: Dynamic thread route
- `app/artifacts/[artifactId]/`: Dynamic artifact route
- `app/artifacts/new/`: Page creation flow

**Server Functions**: API routes are server-side only (`export async function GET/POST/etc`).

**Client Components**: UI components marked with `'use client'` directive.

### Runtime

**Runtime**: Node.js (`export const runtime = 'nodejs'` in API routes).

**Why**: File system operations require Node.js runtime. Cannot use Edge runtime.

### No Database

**Storage**: File-based JSON only. No database (PostgreSQL, MongoDB, etc.).

**Why**: Simplicity. Single-file storage is sufficient for single-user or small-scale deployment.

**Limitation**: Does not scale to multiple instances or high concurrency.

## Where State Lives

### Server-Side State

**Threads**: `threads.json` (read/write via `lib/threads.ts`)

**Messages**: `messages.json` (read/write via `lib/threads.ts`)

**Artifacts**: `artifacts.json` (read/write via `lib/artifacts.ts`)

**Legacy Items**: `artifact_items.json` (read/write via `lib/artifacts.ts`, only for legacy format)

### Client-Side State

**UI State**: React `useState` hooks in client components (loading, selections, previews, etc.)

**Navigation State**: Next.js router (`useRouter`, `useParams`, `useSearchParams`)

**Form State**: Controlled inputs (title, prompt, etc.)

**Why**: UI state is ephemeral. Only persisted data is server-side JSON files.

## What Is Global vs Per-Session

### Global (Shared Across All Users/Sessions)

**Threads**: All threads visible to all users (no user isolation)

**Messages**: All messages visible to all users (no user isolation)

**Artifacts**: All artifacts visible to all users (no user isolation)

**Why**: No authentication system. Single-user or shared workspace assumption.

### Per-Session (Client-Side Only)

**UI State**: Loading states, selections, previews, form inputs

**Navigation State**: Current route, query params

**Why**: UI state is ephemeral and user-specific. Not persisted.

## API Routes (Server Functions)

### Thread Routes

- `GET /api/threads`: List all threads
- `POST /api/threads`: Create thread
- `GET /api/threads/[threadId]`: Get thread
- `PATCH /api/threads/[threadId]`: Update thread (title, preset, archive, attachedPageIds)
- `GET /api/threads/[threadId]/messages`: Get thread messages
- `POST /api/threads/[threadId]/messages`: Create message (user) and generate reply (assistant)
- `DELETE /api/threads/[threadId]/messages`: Clear thread messages

### Artifact Routes

- `GET /api/artifacts`: List all artifacts
- `POST /api/artifacts`: Create artifact (commit preview)
- `GET /api/artifacts/[artifactId]`: Get artifact
- `POST /api/artifacts/preview`: Generate preview (does not persist)
- `GET /api/artifacts/[artifactId]/export`: Export artifact as markdown

### Utility Routes

- `GET /api/models`: List available OpenAI models
- `POST /api/title-suggestion`: Generate title suggestion
- `GET /api/thread-bundles`: Generate thread bundle suggestions
- `POST /api/search`: Global search (threads + artifacts)
- `POST /api/messages`: Get messages by IDs

### Debug Routes (Dev Only)

- `GET /api/debug/env`: Show environment variables
- `GET /api/debug/openai`: Test OpenAI connection
- `POST /api/debug/seed`: Generate demo data

## Environment Variables

**Required**: None (system works without any env vars, LLM features gracefully disabled)

**Optional**:
- `OPENAI_API_KEY`: Enables LLM features (chat, page generation)
- `OPENAI_CHAT_MODEL`: Override chat model (default: `gpt-4o-mini`)
- `OPENAI_PAGE_MODEL`: Override page generation model (default: `gpt-4o-mini`)

**Removed**: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` (Stripe removed in OSS mode)

## No Authentication

**Current state**: No authentication system. No user accounts, sessions, or permissions.

**Implication**: All data is shared. No user isolation.

**Why**: Simplified for OSS release. Single-user or trusted workspace assumption.

## No Multi-Instance Support

**Current state**: File-based storage with in-process mutex. Does not support multiple instances.

**Implication**: Cannot run multiple Next.js instances (e.g., load-balanced) without data corruption risk.

**Why**: Simplicity. Single-instance deployment is sufficient for many use cases.
