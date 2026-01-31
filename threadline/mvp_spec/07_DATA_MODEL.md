# Data Model

## Required Tables and Fields

### User (optional for now)
- `id` (string or uuid)
- (Optional: allow anonymous usage or single-user mode in MVP)

### Thread
- `id`
- `title` (optional — may be user-authored or system-generated)
- `summary` (LLM-generated)
- `messages` (relation)
- `createdAt`
- `updatedAt`
- `embedding` (optional — for similarity)

### Message
- `id`
- `threadId` (FK)
- `role` (user / assistant)
- `content` (markdown or plaintext)
- `createdAt`

### Page
- `id`
- `title` (optional)
- `contentMarkdown`
- `sourceThreadIds` (array or join table)
- `createdAt`
- `updatedAt`
- `embedding` (optional — for reuse and search)

### Suggestion
- `id`
- `label`
- `description`
- `defaultPrompt`
- `preselectedThreadIds`
- `topicChip` (optional)

Note: suggestions are ephemeral and recomputed, but may be materialized for UI speed.

## Relational Notes

- Messages belong to a thread
- Pages link to multiple threads via ID list or join table
- Embeddings are nullable and used only when needed
- Revisions, authorship metadata, and tags are out of scope

## Rationale

- Threads and Pages are the two primary objects
- Threads are raw thought → Pages are layered synthesis
- All structure must preserve reversibility and authorship
