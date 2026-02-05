# API Surface

## Core Endpoints

### GET /threads
- Returns list of all threads for user
- Includes: id, summary, createdAt, updatedAt, optional title

### GET /threads/:id
- Returns full thread with messages

### POST /threads
- Create new thread (empty or with first message)

### POST /threads/:id/messages
- Add new message to a thread

### GET /pages
- Returns list of saved Pages
- Includes: id, title, createdAt, optional sourceThreadIds

### GET /pages/:id
- Returns full Page markdown and metadata

### POST /pages/preview
- Inputs: selected thread IDs, user prompt
- Output: draft Page (markdown)

### POST /pages/:id/revise
- Inputs: Page ID, revision prompt
- Output: revised Page draft

### POST /pages
- Save finalized Page
- Inputs: contentMarkdown, sourceThreadIds, optional title

### GET /suggestions
- Returns 3–5 dashboard suggestions
- May be cached or computed on-demand
- Includes: id, label, description, defaultPrompt, preselectedThreadIds, optional topicChip

## Payload Design Notes

- Prefer flat JSON structures
- Use ISO timestamps
- Do not include embeddings or internal metadata in UI payloads
- Pages and suggestions must be fully editable client-side

## Auth Notes

- MVP may use local-only or stubbed auth
- All endpoints assume single-user mode unless stated otherwise

## Optional (deferred for MVP)

- DELETE endpoints
- Full Page versioning
- Thread-level search or filter
- User account settings
