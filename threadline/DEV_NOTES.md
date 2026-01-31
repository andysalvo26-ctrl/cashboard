# Development Notes

## Recent Changes (LLM Backend Upgrade)

### A) Real LLM Backend Implementation

**New Files:**
- `lib/ai/openai.ts` - Centralized OpenAI wrapper module
  - `generateChatReply()` - Handles chat message generation (supports streaming)
  - `generatePageDraft()` - Generates doc-like page drafts from threads

**Modified Files:**
- `lib/env.ts` - Added `OPENAI_CHAT_MODEL` and `OPENAI_PAGE_MODEL` env vars
- `app/api/threads/[threadId]/messages/stream/route.ts` - Now uses `generateChatReply()` wrapper
- `app/api/threads/[threadId]/messages/route.ts` - Now uses `generateChatReply()` wrapper
- `lib/page-draft.ts` (NEW) - Page draft generation using new wrapper
- `app/api/artifacts/preview/route.ts` - Supports new `format: 'doc'` parameter

**Key Changes:**
1. All OpenAI calls now go through `lib/ai/openai.ts` wrapper
2. Model selection via env vars: `OPENAI_CHAT_MODEL` (default: "gpt-5 mini") and `OPENAI_PAGE_MODEL` (default: "gpt-5.2")
3. No stub fallbacks - app requires `OPENAI_API_KEY` and returns clear errors if missing
4. Streaming support maintained in stream route

### B) Pages as Docs

**New Files:**
- `app/components/page-draft-renderer.tsx` - Renders doc-like page drafts
- `lib/page-draft.ts` - Page draft generation logic

**Modified Files:**
- `lib/artifacts.ts` - Added `pageDraft` field to `Artifact` interface
- `app/api/artifacts/route.ts` - Handles `pageDraft` in POST requests
- `app/api/artifacts/[artifactId]/route.ts` - Returns `pageDraft` in GET responses
- `app/artifacts/new/page.tsx` - Updated to use new doc format:
  - Requests `format: 'doc'` from preview API
  - Shows `PageDraftRenderer` instead of checkbox blocks
  - Section-level toggles instead of block-level
- `app/artifacts/[artifactId]/page.tsx` - Renders `pageDraft` if present

**Page Draft Structure:**
```typescript
{
  title: string;
  one_liner: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  highlights: string[]; // 3-7 short callouts
  sources: Array<{
    threadId: string;
    messageIds: string[];
  }>;
  suggested_followups: string[]; // 3-5 prompts
}
```

**Key Changes:**
1. Preview now shows doc-like layout (not checkbox list)
2. User controls sections (not individual bullets)
3. Final page renders as clean document with citations
4. Backward compatible: still supports legacy `blocks` and `markdown` formats

### C) Thread + Page Navigation

**Modified Files:**
- `app/app/layout.tsx` - Removed redundant section-specific search inputs
- `app/app/layout.tsx` - Improved empty states with helpful messages

**Key Changes:**
1. Single global search box (removed duplicate section search)
2. Better empty state messages: "No threads yet. Start a new chat to begin." / "No pages yet. Create a Page from your threads to get started."
3. Thread renaming already doesn't affect ordering (uses `lastActivityAt`)
4. Home navigation already works from everywhere

### D) Attach Page to Chat

**Status**: Already implemented in `app/components/prompt-input.tsx`
- Drag-and-drop support
- "Attach Page" button with modal picker
- Chips show attached pages
- Pages passed to chat routes via `attachedPageIds`

**No changes needed** - functionality already exists.

## Environment Variables

**Required:**
- `OPENAI_API_KEY` - Must be set for LLM features (no fallbacks)

**Optional (with defaults):**
- `OPENAI_CHAT_MODEL` - Default: `"gpt-5 mini"`
- `OPENAI_PAGE_MODEL` - Default: `"gpt-5.2"`

See `docs/ENV_AND_KEYS.md` for full details.

## Testing Checklist

- [ ] Sending a chat message results in real model response (no stubs)
- [ ] `OPENAI_API_KEY` required - app shows clear error if missing
- [ ] Changing `OPENAI_CHAT_MODEL` changes chat behavior
- [ ] Creating a Page generates doc-like draft with sections + citations
- [ ] Preview shows doc layout (not checkbox blocks)
- [ ] Clicking citation navigates to source thread/message
- [ ] Renaming thread doesn't move it in sidebar
- [ ] Home navigation works from everywhere
- [ ] Attach Page button works in chat composer
- [ ] Single search box (no duplicates)

## Migration Notes

**Existing Data:**
- Legacy `blocks` and `markdown` formats still supported
- New pages use `pageDraft` format
- No data migration needed - all formats coexist

**Breaking Changes:**
- None - all changes are additive or backward compatible

## Architecture Decisions

1. **Single Wrapper Module**: All OpenAI calls go through `lib/ai/openai.ts` - easier to maintain and test
2. **Model Selection via Env**: Allows changing models without code changes
3. **No Stub Fallbacks**: Clear errors instead of fake responses - better UX
4. **Doc Format Priority**: New pages use doc format, but legacy formats still work
5. **Section-Level Control**: Simpler UX than block-level toggles
