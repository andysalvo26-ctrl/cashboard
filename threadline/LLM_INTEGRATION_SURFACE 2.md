# LLM_INTEGRATION_SURFACE.md

Exactly where intelligence enters the system. Which routes invoke the LLM, what inputs are passed, what outputs are expected, and how errors are handled.

## LLM Client Initialization

### Module (`lib/ai/openai.ts`)

**File**: `lib/ai/openai.ts`

**Initialization**:
```typescript
let openaiClient: OpenAI | null = null;

if (OPENAI_API_KEY) {
  openaiClient = new OpenAI({ apiKey: OPENAI_API_KEY });
} else {
  console.error('[AI] OPENAI_API_KEY not set. LLM features are disabled.');
}
```

**Guard function**: `requireClient()` throws error if `OPENAI_API_KEY` not set.

**Error message**: 
- Dev: `'LLM disabled: set OPENAI_API_KEY in .env.local'`
- Prod: `'LLM service unavailable. Please contact support.'`

## Chat Generation (Flow A & B)

### Route

**Path**: `POST /api/threads/[threadId]/messages`

**File**: `app/api/threads/[threadId]/messages/route.ts`

**Handler**: `POST(request, { params })`

### Inputs

**Request body**:
```typescript
{
  content: string; // User message content
  role: 'user'; // Must be 'user' (assistant messages server-generated)
}
```

**Thread context**:
- Loaded via `getThread(threadId)`
- `thread.attachedPageIds` used to build context (Flow B)
- `thread.modelPreset` used to resolve model

### LLM Call

**Function**: `generateChatReply({ messages, stream: false, model })`

**Messages array built**:
1. System message:
   - If Pages attached: Includes Page titles and content via `buildPageContext()`
   - If no Pages: `'You are a helpful assistant.'`
2. Conversation history: Last 20 messages (filtered by role: 'user' | 'assistant')
3. New user message: `{ role: 'user', content }`

**Model resolution**:
- `resolvePresetModel(thread.modelPreset, availableModels)` → Returns `{ preset, model: resolvedModel }`
- Falls back to `OPENAI_CHAT_MODEL` or `'gpt-4o-mini'` if preset invalid

**Parameters**:
- `max_completion_tokens: 2000`
- `temperature: 0.7` (unless reasoning model, then omitted)

### Outputs

**Response**: `{ content: string }`

**Expected**: Non-empty string content.

**Error if**: Empty response → throws `'OpenAI returned empty response'`

### Error Handling

**Missing API key**: `requireClient()` throws → Returns 500 with error message.

**API failure**: Catches error → Returns 500 with error message.

**Empty response**: Throws error → Returns 500.

**User-visible**: Error toast shown in UI.

## Chat Generation (Streaming)

### Route

**Path**: `POST /api/threads/[threadId]/messages/stream`

**File**: `app/api/threads/[threadId]/messages/stream/route.ts`

**Handler**: `POST(request, { params })`

### Inputs

**Same as non-streaming**: `{ content, role: 'user' }`

**Additional**: `attachedPageIds` can be passed in request (overrides thread's `attachedPageIds` for this message).

### LLM Call

**Function**: `generateChatReply({ messages, stream: true, model })`

**Returns**: `{ content: '', stream: AsyncIterable<any> }`

**Streaming**: Server-Sent Events (SSE) format.

**Events**:
- `event: user_message` → User message persisted
- `event: thread_title` → Thread title auto-generated (if first message)
- `event: token` → Token chunk from LLM
- `event: done` → Assistant message persisted
- `event: error` → Error occurred

### Outputs

**Stream**: SSE stream with token chunks.

**Final message**: Persisted after stream completes (only if content non-empty).

**Error if**: Stream interrupted → Partial content not persisted.

### Error Handling

**Same as non-streaming**: Missing API key, API failure, empty response.

**Additional**: Stream interruption → `event: error` sent, partial content not persisted.

## Page Preview Generation

### Route

**Path**: `POST /api/artifacts/preview`

**File**: `app/api/artifacts/preview/route.ts`

**Handler**: `POST(request)`

### Inputs

**Request body**:
```typescript
{
  threadIds: string[]; // Required, non-empty array
  intent?: string; // Optional user prompt
  format?: 'doc' | 'legacy'; // Default: 'doc'
}
```

### LLM Call (New Format)

**Function**: `generatePageDraftFromThreads(threadIds, intent)` → `generatePageDraft({ threads, userPrompt })`

**Thread data structure**:
```typescript
[
  {
    threadId: string;
    title: string;
    messages: Array<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
    }>;
  }
]
```

**Model**: `OPENAI_PAGE_MODEL` (default `'gpt-4o-mini'`)

**Prompt**: Includes thread titles, messages, and user prompt (if provided).

**Output format**: Structured JSON matching `PageDraft` interface.

### Outputs

**Response**:
```typescript
{
  ok: true;
  draft: PageDraft; // New doc format
  meta: {
    threadIds: string[];
    prompt?: string;
  };
}
```

**PageDraft structure**:
```typescript
{
  title: string;
  one_liner?: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  highlights?: string[];
  sources: Array<{
    threadId: string;
    messageId: string;
    excerpt?: string;
  }>;
}
```

### Error Handling

**Missing API key**: Returns 503 with `'LLM unavailable: OPENAI_API_KEY not set'`.

**API failure**: Returns 500 with error message.

**User-visible**: Error toast shown, preview not generated.

**Fallback**: Legacy format has fallback (`generateSimpleDocBlocks()`), but new format requires LLM.

## Title Suggestion

### Route

**Path**: `POST /api/title-suggestion`

**File**: `app/api/title-suggestion/route.ts` (UNCERTAIN: file not read, inferred from usage)

### Inputs

**Request body** (inferred from `app/artifacts/new/page.tsx`):
```typescript
{
  previewTitle?: string;
  sectionTitles: string[];
  threadTitles: string[];
  threadSnippets: string[]; // First user message per thread
}
```

### LLM Call

**Function**: Likely calls OpenAI with prompt including preview content and thread context.

**Model**: Likely `OPENAI_PAGE_MODEL` (default `'gpt-4o-mini'`).

### Outputs

**Response** (inferred):
```typescript
{
  ok: true;
  title: string; // Suggested title (max 42 chars)
}
```

### Error Handling

**UNCERTAIN**: Error handling not inspected. Likely returns error or falls back to preview title.

## Model Resolution

### Function (`lib/ai/model-presets.ts`)

**Function**: `resolvePresetModel(preset, availableModels)`

**Presets**: `'fast'` → `'gpt-4o-mini'`, `'balanced'` → `'gpt-4o-mini'`, `'deep'` → `'gpt-4o'` (UNCERTAIN: exact mapping not inspected)

**Fallback**: If preset invalid or model unavailable → falls back to `'gpt-4o-mini'`.

**Validation**: Checks `availableModels` list (cached for 5 minutes) before using model.

### Model Availability Cache

**Function**: `listAvailableModelIds()` in `lib/ai/openai.ts`

**Cache**: `availableModelIdsCache` with 5-minute TTL.

**Source**: OpenAI API `client.models.list()`.

**Fallback**: Returns empty array on error (validation falls back to default model).

## Error Handling Summary

### Missing API Key

**Detection**: `requireClient()` throws error.

**Response**: 500 error with message.

**User-visible**: Error toast in UI.

**Graceful degradation**: Chat and page creation disabled. App still works (no LLM features).

### API Failure

**Detection**: OpenAI API throws error.

**Response**: 500 error with error message.

**User-visible**: Error toast in UI.

**Graceful degradation**: Operation fails. User can retry.

### Empty Response

**Detection**: `completion.choices[0]?.message?.content` is empty or undefined.

**Response**: 500 error with `'OpenAI returned empty response'`.

**User-visible**: Error toast in UI.

**Graceful degradation**: Operation fails. User can retry.

### Invalid Model

**Detection**: Model not in `availableModels` list.

**Response**: Falls back to `'gpt-4o-mini'` (safe default).

**User-visible**: Warning logged, operation continues with fallback model.

**Graceful degradation**: Uses default model. Operation succeeds.

### Stream Interruption

**Detection**: Stream iteration throws error.

**Response**: `event: error` sent, partial content not persisted.

**User-visible**: Error toast in UI.

**Graceful degradation**: User message persisted, assistant message not persisted. User can retry.

## Input Validation

### Chat Messages

**Validation**: `content` must be non-empty string, `role` must be `'user'`.

**Enforced**: API route validates before processing.

**Error**: 400 error if validation fails.

### Page Preview

**Validation**: `threadIds` must be non-empty array.

**Enforced**: API route validates before processing.

**Error**: 400 error if validation fails.

## Output Validation

### Chat Response

**Validation**: Content must be non-empty string.

**Enforced**: `generateChatReply()` checks `completion.choices[0]?.message?.content`.

**Error**: Throws if empty.

### Page Draft

**Validation**: Structure must match `PageDraft` interface.

**Enforced**: LLM expected to return structured JSON. No explicit validation (assumes LLM follows format).

**Error**: May fail if LLM returns invalid structure (not explicitly handled).
