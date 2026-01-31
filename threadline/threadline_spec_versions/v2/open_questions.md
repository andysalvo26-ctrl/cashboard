# Open Questions (v2)

This document lists items where the specification still has meaningful ambiguity or implementation tradeoffs needing further resolution.

## Resolved in v2

The following questions from the original MVP spec have been resolved:

1. ✅ **Storage system**: File-based JSON acceptable for MVP (resolved)
2. ✅ **Summary format**: Plain text, not enforced "Gist + Bullets" (resolved)
3. ✅ **Page format**: Structured `pageDraft` instead of raw markdown (resolved)
4. ✅ **Summary trigger**: Explicit 3+ message threshold with debouncing (resolved)
5. ✅ **Embedding model**: `text-embedding-3-small` instead of `ada-002` (resolved)
6. ✅ **Provenance format**: Structured citations instead of inline footnotes (resolved)
7. ✅ **Error handling**: Graceful degradation when API key missing (resolved)
8. ✅ **Terminology**: "Artifacts" in code, "Pages" in UI (resolved)

## Remaining Open Questions

### 1. Page Length Truncation Strategy

**Question:** What happens when selected threads exceed the LLM context window?

**Current Resolution (v2):**
- Use thread summaries instead of full messages if threads too long
- No explicit truncation rules specified

**Open Aspects:**
- What is the threshold for "too long"? (e.g., > 80% of context window?)
- Should we truncate individual messages or skip entire threads?
- Should we prioritize recent messages or use summaries for all threads?

**Recommendation for v3:**
- Define explicit threshold: If total thread content > 80% of context window, use summaries
- Prioritize: Recent messages > older messages > summaries
- Document token counting strategy

### 2. Suggestion Algorithm Enhancement

**Question:** When should we switch from heuristic algorithm to LLM-based suggestions?

**Current Resolution (v2):**
- Heuristic algorithm for MVP
- Can use summaries/embeddings when available
- No LLM-based suggestion generation

**Open Aspects:**
- Should suggestions ever use LLM to generate descriptions/prompts?
- How do we measure suggestion quality?
- When is heuristic algorithm insufficient?

**Recommendation for v3:**
- Keep heuristic algorithm for MVP
- Add LLM-based enhancement as optional feature flag
- Define quality metrics (user click-through rate, Page creation rate)

### 3. Revision Endpoint Implementation Details

**Question:** How should Page revision handle structure changes vs. content changes?

**Current Resolution (v2):**
- Preserve structure unless user explicitly asks to change
- No explicit diff or change tracking

**Open Aspects:**
- How do we detect "structure change" requests in natural language?
- Should we show diff view or just updated preview?
- How do we handle conflicting revision requests?

**Recommendation for v3:**
- Implement revision endpoint with structure preservation
- Add optional diff view (client-side comparison)
- Document common revision patterns and how to handle them

### 4. Background Job Failure Recovery

**Question:** How should we handle persistent job failures?

**Current Resolution (v2):**
- Log errors, graceful degradation
- No retry logic beyond single attempt

**Open Aspects:**
- Should we retry failed summary jobs? (How many times? What backoff?)
- Should we queue failed jobs for later retry?
- How do we notify user of persistent failures?

**Recommendation for v3:**
- Add exponential backoff retry (3 attempts max)
- Queue failed jobs for manual retry (admin endpoint)
- Surface persistent failures in UI (optional warning badge)

### 5. Page Content Format Migration

**Question:** How do we handle legacy `blocks` and `markdown` formats long-term?

**Current Resolution (v2):**
- Support all formats for backward compatibility
- New Pages use `pageDraft` format

**Open Aspects:**
- Should we migrate legacy Pages to `pageDraft` format?
- How do we handle Pages with mixed formats?
- When can we deprecate legacy formats?

**Recommendation for v3:**
- Keep legacy format support indefinitely (no migration needed)
- Document format detection and rendering priority
- Consider migration tool for users who want to upgrade

### 6. Embedding Storage and Search

**Question:** How should we use embeddings for search/reuse features?

**Current Resolution (v2):**
- Embeddings stored but not actively used (optional field)
- Suggestions use embeddings when available (cosine similarity)

**Open Aspects:**
- Should we implement semantic search for Pages?
- How do we find similar threads/Pages using embeddings?
- What similarity threshold should we use?

**Recommendation for v3:**
- Document embedding usage patterns
- Define similarity thresholds for different use cases
- Consider adding "Find similar" feature for Pages

### 7. Multi-User Migration Path

**Question:** How do we migrate from single-user to multi-user?

**Current Resolution (v2):**
- Single-user mode only (no migration path defined)

**Open Aspects:**
- What data model changes are needed?
- How do we handle existing file-based storage?
- What authentication system should we use?

**Recommendation for v3:**
- Document migration strategy (out of scope for MVP)
- Design data model with future multi-user in mind (add `userId` field as nullable)
- Consider authentication options (OAuth, API keys, etc.)

### 8. Performance Scaling

**Question:** At what scale does file-based storage become insufficient?

**Current Resolution (v2):**
- File-based storage acceptable for MVP (< 100 threads, < 1000 messages)

**Open Aspects:**
- What are the performance characteristics of file-based storage?
- When should we migrate to database?
- What are the migration steps?

**Recommendation for v3:**
- Document performance benchmarks
- Define migration triggers (e.g., > 1000 threads, > 10k messages)
- Provide database migration guide

### 9. LLM Cost Management

**Question:** How do we manage and monitor LLM API costs?

**Current Resolution (v2):**
- No cost tracking or limits
- User provides own API key

**Open Aspects:**
- Should we track token usage?
- Should we implement cost alerts?
- How do we prevent runaway costs?

**Recommendation for v3:**
- Add token usage logging (optional)
- Document cost estimation guide
- Consider rate limiting for expensive operations (Page preview, revision)

### 10. Page Export and Import

**Question:** How do users export/import Pages for backup or sharing?

**Current Resolution (v2):**
- No export/import functionality (out of scope)

**Open Aspects:**
- What format should exports use? (Markdown? JSON? PDF?)
- How do we handle Page dependencies (source threads)?
- Should we support bulk export/import?

**Recommendation for v3:**
- Document export format (Markdown with YAML frontmatter for metadata)
- Consider import validation (ensure source threads exist)
- Add export/import as post-MVP feature

## Questions Requiring User Feedback

These questions can only be resolved through user testing and feedback:

1. **Suggestion Relevance**: Are heuristic suggestions relevant enough, or do we need LLM-based suggestions?
2. **Page Revision UX**: Is prompt-based revision sufficient, or do users want manual text editing?
3. **Provenance Display**: Is sources panel sufficient, or do users want inline citations?
4. **Dashboard Layout**: Is current layout optimal, or should we prioritize suggestions differently?

## Summary

Most ambiguities from the original MVP spec have been resolved in v2. Remaining open questions are primarily:
- Implementation details for features not yet built (revision endpoint, job retry logic)
- Scaling considerations (beyond MVP scope)
- User experience questions (require user feedback)

These questions can be addressed in future versions (v3+) as the product evolves and user feedback is gathered.
