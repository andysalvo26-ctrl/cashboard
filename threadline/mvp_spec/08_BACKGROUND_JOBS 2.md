# Background Jobs

## Background Jobs Overview

### 1. Thread Summary Generation

**Trigger:**
- When a thread reaches a minimum message count (e.g. 3)
- Or when a thread is updated

**Task:**
- Run LLM summary
- Save to thread record

**Idempotency:**
- Overwrite existing summary if new one is more recent

**Failure:**
- Log failure, surface "No summary yet" in UI

### 2. Thread Embedding Calculation

**Trigger:**
- After thread summary is created or updated

**Task:**
- Compute vector embedding (e.g., OpenAI or local)
- Save to thread record

**Idempotency:**
- Safe to re-run anytime

**Failure:**
- Fall back to freshness-only suggestion logic

### 3. Suggestion Cache Refresh

**Trigger:**
- When new thread is added
- When thread summaries or embeddings change
- On dashboard open

**Task:**
- Generate 3–5 new suggestions using summaries, recency, embeddings
- Cache for fast dashboard load

**Idempotency:**
- Entirely ephemeral — overwrite on each run

**Failure:**
- Show fallback dashboard with minimal UI ("Start a new Page")

## Scheduling Notes

- All jobs run async
- Debounce or queue as needed to avoid blocking chat
- Jobs must not block user-visible actions

## Design Principles

- Jobs must support layered thinking, not automate it
- No background Page generation or synthesis
- All outputs are user-facing only after explicit trigger
