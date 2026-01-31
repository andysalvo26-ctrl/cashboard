# Execution and Open Questions

## Build Milestones

### Milestone 1 — Threading Core
- Start new chats
- Store messages per thread
- Display threads in dashboard
- Required:
  - Thread model
  - Message model
  - Chat UI
- Not yet:
  - Summaries
  - Embeddings
  - Suggestions

### Milestone 2 — Thread Summaries + Suggestions
- Generate thread summaries in background
- Compute optional embeddings
- Serve 3–5 rotating dashboard suggestions
- Required:
  - Background jobs
  - Summary + embedding fields
  - Suggestion engine + UI
- Not yet:
  - Page creation

### Milestone 3 — Page Creation + Reuse
- Select threads + prompt
- Generate Page preview
- Revise and save Page
- Attach Page to new/existing chat
- Required:
  - Page model
  - Page UI
  - LLM preview + revision
- Not yet:
  - Sharing, collaboration, versioning

## Developer Guidance Pattern (Cursor + ChatGPT)

Developers should use this pattern:
> "Use `mvp_spec/*.md` to guide implementation. Begin with Milestone 1. At each step, reference relevant spec files to align data model, API, UI, and background logic."

ChatGPT should follow:
- Only reference spec files in `mvp_spec/`
- Never invent new features
- Ask user before resolving any ambiguity
- Match UI and data model closely to spec

## Open Questions and Defaults

### 1. Auth Model?
- Default: single-user / local dev
- Clarify before multi-user support

### 2. Embedding Provider?
- Default: OpenAI embeddings
- Swappable — keep vector layer abstracted

### 3. Suggestion TTL?
- Default: refresh on dashboard load
- Cache per session — no persistent storage needed

### 4. Page-to-Chat Behavior?
- Default: Pages shown as chips
- Full markdown not injected unless user requests

### 5. Page Titles?
- Default: user-entered or blank
- No auto-naming in MVP

## Quality Criteria

This spec is complete if:
- Each `.md` file maps directly to code
- A developer could build with no extra explanation
- ChatGPT can guide Cursor without hallucination
- The product preserves authorship and minimalism at every layer
