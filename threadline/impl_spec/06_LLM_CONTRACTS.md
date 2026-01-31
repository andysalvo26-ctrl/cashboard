# LLM Contracts Implementation

## Contract 1: Chat Completion (Normal Chat)

### Current Implementation
**File:** `lib/ai/openai.ts`, `app/api/threads/[threadId]/messages/route.ts`

**Inputs:**
- ✅ System prompt: Minimal, non-personified (`"You are a helpful assistant."`)
- ✅ Message history: Full conversation history from thread
- ✅ Attached Pages: Rendered as markdown context via `buildPageContext()`

**Implementation Details:**
- `generateChatReply()` function in `lib/ai/openai.ts`
- Accepts `messages: ChatMessage[]`, `stream: boolean`, `model?: string`
- Uses `resolveChatModel()` to validate model (thread model > env > default)
- Handles reasoning models (o1, o3) by omitting temperature/sampling params
- Streaming via Server-Sent Events (SSE) in `app/api/threads/[threadId]/messages/stream/route.ts`
- Non-streaming for simple requests

**Page Context Building:**
- `buildPageContext()` in `app/api/threads/[threadId]/messages/route.ts`
- Loads attached artifacts (Pages) by ID
- Renders `pageDraft` format as markdown:
  - One-liner summary
  - Sections (headings + paragraphs + bullets)
  - Highlights
- Legacy format: renders `artifact_items` (excerpts and notes)
- Context prepended to system message: `"You have access to these Pages: ..."`

**Outputs:**
- ✅ Assistant reply in chat format (markdown)
- ✅ Streaming tokens for real-time display
- ✅ Final persisted message

**Constraints:**
- ✅ Model never invents connections (system prompt says "reference Pages, don't invent")
- ✅ Pages treated as reference only (not instructions)
- ✅ User messages preserved exactly (no modification)

**Failure Handling:**
- ✅ Retry logic for unsupported parameters (strips invalid params)
- ✅ Error events in SSE stream
- ✅ User-friendly error messages
- ✅ Graceful degradation when `OPENAI_API_KEY` missing (shows disabled state)

**Gaps:**
- None — chat completion fully implemented

## Contract 2: Thread Summary Generation

### Current Implementation
**Status:** ❌ Not implemented

**MVP Spec Requires:**
- Inputs: Full thread messages (user + assistant)
- Outputs: 3–5 sentence plain-text summary
- Constraints: User-authored content only, no hallucinated topics
- Failure: Fall back to "No summary available yet"

**What Exists:**
- Thread model has no `summary` field
- No background job to generate summaries
- No API endpoint for summary generation

**Required Implementation:**
- Add `summary?: string` to `Thread` interface in `lib/threads.ts`
- Create `lib/jobs/summarize-thread.ts`:
  ```typescript
  export async function summarizeThread(threadId: string): Promise<string | null> {
    // Load thread and messages
    // Call LLM with system prompt: "Summarize this thread for user's future reuse"
    // Return 3–5 sentence summary
    // Handle errors gracefully (return null)
  }
  ```
- Trigger summary generation when thread reaches 3+ messages (background job)
- Store summary in `threads.json` (update thread record)
- Use summary in suggestion engine (when available)

**System Prompt Template:**
```
Summarize this conversation thread for the user's own future reuse.

Return a 3–5 sentence plain-text summary that:
- Uses only content from the conversation
- Hints at utility without guessing intent
- Is markdown-safe (no formatting)

Thread:
[thread messages]
```

## Contract 3: Page Preview Generation

### Current Implementation
**File:** `lib/page-draft.ts`, `lib/ai/openai.ts`, `app/api/artifacts/preview/route.ts`

**Inputs:**
- ✅ Selected thread summaries or message contents: `generatePageDraftFromThreads()` loads full thread messages
- ✅ User's prompt: `userPrompt` parameter (optional)
- ✅ Topic label: Not explicitly passed (could be extracted from threads)

**Implementation Details:**
- `generatePageDraftFromThreads()` in `lib/page-draft.ts`
- Collects thread data with messages
- Calls `generatePageDraft()` from `lib/ai/openai.ts`
- System prompt frames user intent: `"The user wants: ${userPrompt || 'a synthesis...'}"`
- Returns structured `PageDraft` JSON:
  ```typescript
  {
    title: string;
    one_liner: string;
    sections: Array<{ heading, paragraphs, bullets }>;
    highlights: string[];
    sources: Array<{ threadId, messageIds }>;
    suggested_followups: string[];
  }
  ```

**Outputs:**
- ✅ Draft Page in structured format (not raw markdown, but doc-like structure)
- ✅ Rendered as markdown via `PageDraftRenderer` component

**Constraints:**
- ✅ Page usable as context (structured format renders to markdown)
- ✅ Does not restate input threads (synthesizes, doesn't copy)
- ✅ No headings like "Summary of X" (sections have descriptive headings)

**Failure Handling:**
- ✅ Error returned as `{ ok: false, error: ... }`
- ✅ User input and thread selection retained
- ✅ Error displayed in UI with retry option
- ✅ Graceful degradation when `OPENAI_API_KEY` missing (returns 503)

**Gaps:**
- None — Page preview generation fully implemented

## Contract 4: Page Revision

### Current Implementation
**Status:** ❌ Not implemented

**MVP Spec Requires:**
- Inputs: Existing Page markdown, user's follow-up prompt
- Outputs: Modified Page (markdown)
- Constraints: Preserve prior structure unless told otherwise, no destructive edits
- Failure: Revert option, show diffs if possible

**What Exists:**
- Page preview can be regenerated by changing prompt and clicking "Generate Preview"
- This regenerates entire preview (not revision)
- No revision endpoint

**Required Implementation:**
- Create `POST /api/artifacts/[artifactId]/revise` route
- Create `revisePageDraft()` function in `lib/page-draft.ts`:
  ```typescript
  export async function revisePageDraft(
    existingDraft: PageDraft,
    revisionPrompt: string
  ): Promise<PageDraft> {
    // Load existing draft
    // Call LLM with system prompt emphasizing preservation
    // Return revised draft
  }
  ```
- System prompt template:
  ```
  Revise this Page based on the user's request.

  IMPORTANT:
  - Preserve the existing structure unless the user explicitly asks to change it
  - Keep sections that are still relevant
  - Update content based on the revision request
  - Do not remove content without explicit request

  Existing Page:
  [existing page draft JSON]

  User's revision request: [revisionPrompt]
  ```
- Update `app/artifacts/new/page.tsx`:
  - When preview exists, show "Revise Preview" button instead of "Generate Preview"
  - Call revision endpoint instead of preview endpoint
  - Show revision as update (preserve structure, update content)
  - Add optional "Revert" button to restore previous preview

**Failure Handling:**
- Return error if revision fails
- Allow user to revert to previous preview
- Show diff if possible (optional, not required for MVP)

## Model Selection and Validation

### Current Implementation
**File:** `lib/ai/openai.ts`

**Chat Model Resolution:**
- Priority: thread `modelPreset` → `OPENAI_CHAT_MODEL` → `gpt-4o-mini` (default)
- `resolveChatModel()` validates against available models (cached for 5 minutes)
- Falls back to safe default if model not found
- Handles reasoning models (o1, o3) by omitting unsupported parameters

**Page Model Resolution:**
- Priority: `OPENAI_PAGE_MODEL` → `gpt-4o-mini` (default)
- `resolvePageModel()` validates against available models
- Falls back to safe default if model not found

**Model Validation:**
- `listAvailableModelIds()` caches OpenAI model list for 5 minutes
- Used to validate requested models
- Returns empty array on error (validation skipped, uses requested model)

**Gaps:**
- None — model selection fully implemented

## Error Handling and Graceful Degradation

### Current Implementation
**Status:** ✅ Implemented

**When `OPENAI_API_KEY` Missing:**
- `requireClient()` throws error with user-friendly message
- Chat: Shows disabled state, explains LLM unavailable
- Page preview: Returns 503 with error message
- Thread summaries: Would return null (not implemented yet)

**When LLM Call Fails:**
- Chat: Error event in SSE stream, displayed in UI
- Page preview: Returns `{ ok: false, error: ... }`, displayed in UI
- Retry logic for unsupported parameters (strips invalid params and retries)

**Gaps:**
- None — error handling fully implemented

## Implementation Checklist

- [x] Chat completion with message history
- [x] Chat completion with attached Pages as context
- [x] Page preview generation from threads + prompt
- [x] Model selection and validation
- [x] Error handling and graceful degradation
- [x] Streaming responses for chat
- [ ] Thread summary generation
- [ ] Page revision endpoint and function
- [ ] Page revision UI (Revise button, Revert option)
