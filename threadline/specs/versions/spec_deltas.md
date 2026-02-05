# Specification Deltas: MVP Spec → v2

This document highlights exactly what has changed or been clarified from the original MVP Build Specification to v2.

## Storage System

### Original MVP Spec
- Assumed SQLite (dev) / Postgres (production) with Prisma ORM
- Vector support via pgvector extension
- Relational database with migrations

### v2 Clarification
- **File-based JSON storage** is acceptable for MVP (current implementation)
- Files: `threads.json`, `messages.json`, `artifacts.json`, `artifact_items.json`
- Atomic writes via temp file + rename pattern
- In-process mutex for concurrent write protection
- Zod validation on read for data integrity
- No database migrations needed (add fields incrementally)
- **Rationale**: Simpler for MVP, single-user mode, no scaling requirements

## Data Model: Thread Summary Format

### Original MVP Spec
- Summary format: "Gist: [one sentence]" followed by "Bullets: [2-4 bullet points]"
- Explicit format enforcement

### v2 Clarification
- Summary format: **Plain text, 3-5 sentences** (simpler, more flexible)
- No strict "Gist:" prefix or bullet format requirement
- Markdown-safe (no formatting)
- **Rationale**: Current implementation uses plain text; format enforcement adds complexity without clear benefit

## Data Model: Page Content Format

### Original MVP Spec
- Pages stored as `contentMarkdown` (raw markdown string)
- Simple text blob

### v2 Clarification
- Pages stored as **structured `pageDraft` object** (current implementation)
- Structure: `{ title, one_liner, sections[], highlights[], sources[], suggested_followups[] }`
- Renders to markdown in UI, but stored as structured JSON
- Legacy formats (`blocks`, `markdown`) supported for backward compatibility
- **Rationale**: Structured format enables better citations, revision, and UI rendering

## Background Jobs: Summary Trigger

### Original MVP Spec
- "After each significant user message (or every N messages)"
- "After each time the user adds a message (or perhaps after the assistant responds)"

### v2 Clarification
- **Trigger: When thread reaches 3+ messages** (explicit threshold)
- Debounce: Wait 5 seconds after last message before summarizing (avoid rapid-fire updates)
- Only summarize user messages (assistant responses don't trigger)
- **Rationale**: Explicit threshold prevents unnecessary LLM calls; debouncing reduces cost

## Background Jobs: Embedding Model

### Original MVP Spec
- Uses `text-embedding-ada-002` (1536 dimensions)
- pgvector for similarity search

### v2 Clarification
- Uses **`text-embedding-3-small`** (current OpenAI recommendation)
- Embedding stored as `number[]` array (works with file storage)
- Similarity via cosine distance (computed in-memory for MVP)
- **Rationale**: Newer model, simpler storage (no pgvector needed for MVP)

## Dashboard Suggestions: Algorithm

### Original MVP Spec
- Uses thread summaries and embeddings
- Theme detection via keyword frequency + embedding clustering
- "Bridge" suggestions combining distinct themes

### v2 Clarification
- **Current implementation uses heuristic algorithm** (no LLM, no embeddings yet)
- Keyword overlap in titles + recent user messages
- Recency weighting (`lastActivityAt`)
- Returns 3 bundles (not 3-5)
- Missing fields: `description`, `defaultPrompt`, `topicChip`
- **Rationale**: Heuristic approach works for MVP; LLM-based suggestions can be added later

## Page Revision: Endpoint

### Original MVP Spec
- `POST /pages/:id/revise` endpoint exists
- Takes current markdown + revision instruction

### v2 Clarification
- **Endpoint does not exist** (must be implemented)
- Should accept `pageDraft` structure (not raw markdown)
- Returns revised `pageDraft` structure
- **Rationale**: Current implementation only has preview generation, not revision

## API Surface: Terminology

### Original MVP Spec
- Endpoints use `/api/pages` terminology

### v2 Clarification
- **Endpoints use `/api/artifacts`** (current implementation)
- "Artifacts" in code, "Pages" in user-facing UI
- **Rationale**: Codebase uses "Artifact" internally; API can alias if needed

## Provenance Linking

### Original MVP Spec
- "Each piece of content can reference its thread of origin"
- "Small link or reference (like a hyperlink or footnote)"
- "Source: [Thread name] at end of a section"

### v2 Clarification
- **Structured citations**: `sources[]` array in `pageDraft` with `threadId` and `messageIds[]`
- UI shows sources panel (collapsible, collapsed by default)
- No inline footnotes or per-section links (too complex for MVP)
- **Rationale**: Structured format enables future enhancements; simple UI keeps MVP focused

## Page Length Truncation

### Original MVP Spec
- Mentions token limits but doesn't specify truncation rules
- "Relevant excerpts" vs. full thread content

### v2 Clarification
- **Full thread messages sent to LLM** (no truncation for preview generation)
- Token limits handled by model (max_completion_tokens: 4000 for Page drafts)
- If threads exceed context window, use summaries instead of full messages
- **Rationale**: Full context produces better Pages; truncation rules add complexity

## LLM Contracts: Summary Format

### Original MVP Spec
- Thread Summary contract specifies exact format: "Gist: [sentence]" + "Bullets: [list]"

### v2 Clarification
- **Plain text summary, 3-5 sentences** (no format enforcement)
- System prompt guides structure but doesn't enforce exact format
- **Rationale**: Flexibility allows LLM to adapt; format enforcement adds brittleness

## Error Handling: LLM Failures

### Original MVP Spec
- "Return error message to UI"
- "Won't implement sophisticated retries beyond maybe one quick retry"

### v2 Clarification
- **Graceful degradation**: If `OPENAI_API_KEY` missing, features degrade gracefully
- Chat: Shows disabled state message
- Summaries: Return null, UI shows "No summary available yet"
- Embeddings: Skipped, suggestions fall back to keyword-only heuristics
- Page preview: Returns 503 error with user-friendly message
- **Rationale**: MVP should work without API key (local-only mode)

## Rate Limiting

### Original MVP Spec
- "5 previews per minute and 5 revisions per minute per session"

### v2 Clarification
- **No rate limiting implemented** (single-user MVP)
- Can be added if needed, but not required for MVP
- **Rationale**: Single-user scenario doesn't need rate limiting; can add later if abuse occurs

## Summary

**Major Changes:**
1. Storage: File-based JSON instead of database (acceptable for MVP)
2. Page format: Structured `pageDraft` instead of raw markdown
3. Summary format: Plain text instead of enforced "Gist + Bullets"
4. Suggestions: Heuristic algorithm instead of LLM-based (current state)
5. Revision endpoint: Missing (must be implemented)

**Clarifications:**
1. Summary trigger: Explicit 3+ message threshold with debouncing
2. Embedding model: `text-embedding-3-small` instead of `ada-002`
3. Provenance: Structured citations instead of inline footnotes
4. Error handling: Graceful degradation when API key missing
5. Terminology: "Artifacts" in code, "Pages" in UI

**Additions:**
1. Explicit debouncing strategy for summary generation
2. Token limit handling (use summaries if threads too long)
3. Graceful degradation patterns for missing API key
4. Structured citation format (`sources[]` array)
