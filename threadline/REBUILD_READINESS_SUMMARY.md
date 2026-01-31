# REBUILD_READINESS_SUMMARY.md

If someone were to rebuild Threadline from scratch: what must be preserved exactly, what could be safely changed, and what questions must be answered before coding.

## What Must Be Preserved Exactly

### Core Invariants

**Preview ≠ Commit**:
- Previews are ephemeral. Commits are persistent.
- User must explicitly authorize every commit.
- Unselected preview content is discarded.

**Explicit Context Only**:
- Context sent to LLM must be explicitly visible to user.
- No hidden context from other threads or Pages.
- Attached Pages shown as chips before sending message.

**Thread ↔ Page Boundaries**:
- Threads are raw evidence. Pages are committed thinking.
- Threads never modify Page content. Pages never modify Thread messages.
- Clear separation between evidence and artifacts.

**Provenance Preservation**:
- Every committed item links back to source thread/message.
- No uncited content allowed (legacy format).
- Sources array preserves references (new format).

### Data Model Structure

**Thread**:
- `id`, `title`, `createdAt`, `updatedAt`, `lastActivityAt`, `archived`, `modelPreset`
- `attachedPageIds` (optional array for Flow B)
- Messages stored separately, linked by `threadId`

**Message**:
- `id`, `threadId`, `role` ('user' | 'assistant'), `content`, `createdAt`
- Messages are immutable after creation (only appended)

**Artifact (Page)**:
- `id`, `title`, `createdAt`, `updatedAt`
- Content: `pageDraft` (new format) or `blocks`/`markdown`/`citations` (legacy)
- Provenance: `sources` array (new) or `citations` array (legacy)

### API Contracts

**Thread Routes**:
- `GET /api/threads`: Returns `{ ok: true, threads: Thread[] }`
- `POST /api/threads`: Creates thread, returns `{ ok: true, thread: Thread }`
- `GET /api/threads/[threadId]/messages`: Returns `{ ok: true, messages: Message[] }`
- `POST /api/threads/[threadId]/messages`: Creates user message, generates assistant reply, returns `{ ok: true, messages: [userMessage, assistantMessage] }`

**Artifact Routes**:
- `POST /api/artifacts/preview`: Generates preview, returns `{ ok: true, draft: PageDraft }` (does not persist)
- `POST /api/artifacts`: Commits preview, returns `{ ok: true, artifact: Artifact }` (persists)

**Context Building**:
- `buildPageContext(attachedPageIds)`: Returns context string from attached Pages only
- If no Pages attached, system context is empty string

### User Flows

**Flow A (Standalone Chat)**:
1. Create thread → Chat → Messages persist
2. No Pages attached → No context sent to LLM
3. Thread title auto-generated from first user message

**Flow B (Chat with Pages)**:
1. Attach Pages to Thread → Pages shown as chips
2. Send message → Context built from attached Pages only
3. LLM instructed to cite which Page(s) referenced

**Flow C (Page Creation)**:
1. Select threads → Generate preview → Review preview
2. Select sections → Edit title → Commit
3. Only selected sections persisted. Unselected discarded.

## What Could Be Safely Changed

### Storage Mechanism

**Current**: File-based JSON (`threads.json`, `messages.json`, `artifacts.json`)

**Could change to**:
- PostgreSQL (with JSONB columns)
- SQLite (with JSON columns)
- MongoDB
- Any database with JSON support

**Requirement**: Must support atomic writes and transaction-like behavior (all-or-nothing commits).

**Migration path**: Export JSON → Import to database. Straightforward.

### API Framework

**Current**: Next.js App Router API routes

**Could change to**:
- Express.js
- Fastify
- Hono
- Any Node.js web framework

**Requirement**: Must support async handlers, JSON request/response, file system access.

**Migration path**: Extract route handlers → Adapt to new framework. Business logic unchanged.

### UI Framework

**Current**: Next.js App Router with React Server Components + Client Components

**Could change to**:
- Pure React (Create React App, Vite)
- Remix
- SvelteKit
- Any framework that supports client-side routing

**Requirement**: Must support client-side routing, state management, API calls.

**Migration path**: Extract components → Adapt to new framework. API contracts unchanged.

### LLM Provider

**Current**: OpenAI API

**Could change to**:
- Anthropic Claude API
- Google Gemini API
- Local LLM (Ollama, LM Studio)
- Any API-compatible LLM provider

**Requirement**: Must support chat completion API (messages array, system/user/assistant roles, streaming optional).

**Migration path**: Extract `lib/ai/openai.ts` → Create adapter for new provider. Interface unchanged.

### Authentication System

**Current**: None (no authentication)

**Could add**:
- NextAuth.js
- Clerk
- Auth0
- Any authentication provider

**Requirement**: Must support user sessions, user IDs, protected routes.

**Migration path**: Add auth middleware → Filter data by user ID. Data model unchanged (add `userId` field).

## What Questions Must Be Answered Before Coding

### Multi-User Support

**Question**: Should system support multiple users with isolated data?

**Current**: No. All data is shared.

**If yes**:
- Add `userId` to Thread, Message, Artifact models
- Filter all queries by `userId`
- Add authentication system
- Add user management UI

**If no**: Keep current single-user model. Simpler.

### Scalability Requirements

**Question**: What scale is expected? (threads, messages, artifacts, concurrent users)

**Current**: Optimized for single-user, <10K threads, <100K messages.

**If larger scale needed**:
- Replace file-based storage with database
- Add pagination to API routes
- Add caching layer
- Add connection pooling for LLM API

**If current scale sufficient**: Keep file-based storage. Simpler.

### Deployment Model

**Question**: Single instance or multiple instances?

**Current**: Single instance (in-process mutex, file-based storage).

**If multiple instances**:
- Replace file-based storage with database
- Replace in-process mutex with distributed locking (Redis, database)
- Add session storage (Redis, database)

**If single instance**: Keep current architecture. Simpler.

### Data Migration

**Question**: Need to migrate existing data?

**Current**: No migration path. Data model may change.

**If migration needed**:
- Design migration scripts
- Version data model
- Test migration on backup data

**If no migration needed**: Keep current model. Can change freely.

### Feature Scope

**Question**: Which features are required vs nice-to-have?

**Required** (core product):
- Flow A: Standalone chat
- Flow B: Chat with attached Pages
- Flow C: Page creation from threads
- Preview → Commit workflow

**Nice-to-have** (could remove):
- Thread bundles (suggestions)
- Title suggestions
- Page export
- Global search
- Model presets (fast/balanced/deep)

**Decision**: Keep required features. Nice-to-have can be added later or removed.

### LLM Dependency

**Question**: Must work without LLM or LLM required?

**Current**: Works without LLM (gracefully disabled), but Page creation requires LLM.

**If LLM optional**:
- Keep current graceful degradation
- Page creation disabled without LLM (acceptable)

**If LLM required**:
- Remove graceful degradation
- Fail fast if `OPENAI_API_KEY` not set
- Simplify error handling

## The Minimal Viable Rebuild

**Core components** (must rebuild):
1. Thread storage and API (`lib/threads.ts`, `app/api/threads/`)
2. Message storage and API (`lib/threads.ts`, `app/api/threads/[threadId]/messages/`)
3. Artifact storage and API (`lib/artifacts.ts`, `app/api/artifacts/`)
4. Preview generation (`lib/ai/openai.ts`, `app/api/artifacts/preview/`)
5. Context building (`app/api/threads/[threadId]/messages/route.ts` → `buildPageContext()`)
6. UI flows (`app/threads/[threadId]/page.tsx`, `app/artifacts/new/page.tsx`)

**Can skip** (nice-to-have):
- Thread bundles
- Title suggestions
- Page export
- Global search
- Model presets
- Debug routes

**Can simplify** (reduce complexity):
- Remove legacy format support (only support `pageDraft`)
- Remove `artifact_items.json` (only use `artifacts.json`)
- Remove multiple artifact formats (only support new doc format)

## The Rebuild Strategy

1. **Start with data model**: Define Thread, Message, Artifact interfaces (preserve exactly)
2. **Build storage layer**: Implement CRUD operations (can change storage mechanism)
3. **Build API layer**: Implement routes (can change framework)
4. **Build UI layer**: Implement flows (can change framework)
5. **Preserve invariants**: Ensure Preview ≠ Commit, Explicit Context, Provenance (must preserve)

**Key insight**: Business logic (invariants, flows, data model) is framework-agnostic. Can rebuild with different tech stack while preserving core product.
