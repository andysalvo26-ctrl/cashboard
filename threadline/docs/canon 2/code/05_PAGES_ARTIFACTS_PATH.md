# Pages and Artifacts Code Path

The Page system as code. What a PageDraft is, how previews are generated, how commits are persisted, and how Pages reference source threads.

## PageDraft Structure

### What Is a PageDraft

**Type**: `PageDraft` interface (defined in `lib/ai/openai.ts`)

**Structure**:
```typescript
{
  title: string;
  one_liner?: string; // Optional summary
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[]; // Optional bullets
  }>;
  highlights?: string[]; // Optional key highlights
  sources: Array<{
    threadId: string;
    messageId: string;
    excerpt?: string; // Optional excerpt
  }>; // Provenance links
}
```

**Purpose**: Ephemeral preview structure. Not persisted until user commits.

**Storage**: Lives in React state (`app/artifacts/new/page.tsx` → `pageDraft` state).

## Preview Generation

### Entry Point

**Component**: `app/artifacts/new/page.tsx` → "Generate Preview" button or auto-generate

**Flow**:
1. User selects threads and optionally provides intent prompt
2. User clicks "Generate Preview" (or auto-generates if `autoGenerate=true`)
3. `fetch('/api/artifacts/preview', { method: 'POST', body: JSON.stringify({ threadIds, intent, format: 'doc' }) })` called
4. API route handler (`app/api/artifacts/preview/route.ts` → `POST`) called
5. `generatePageDraftFromThreads()` from `lib/page-draft.ts` called
6. `generatePageDraft()` from `lib/ai/openai.ts` called (LLM call)
7. `PageDraft` returned
8. Response returned with `draft` field
9. UI updates with preview

### Implementation (`lib/page-draft.ts`)

**Function**: `generatePageDraftFromThreads(selectedThreadIds, userPrompt?)`

**Steps**:
1. Load all threads via `getAllThreads()`
2. Filter to selected threads
3. Load messages for each thread via `getThreadMessages(threadId)`
4. Build thread data structure with messages
5. Call `generatePageDraft({ threads, userPrompt })` (LLM wrapper)
6. Return `PageDraft`

**Thread data structure**:
```typescript
{
  threadId: string;
  title: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
  }>;
}
```

### LLM Generation (`lib/ai/openai.ts`)

**Function**: `generatePageDraft({ threads, userPrompt? })`

**Steps**:
1. Build prompt with thread data and user prompt
2. Call OpenAI API with `OPENAI_PAGE_MODEL` (default `gpt-4o-mini`)
3. Parse response as JSON (structured output)
4. Validate structure matches `PageDraft` interface
5. Return `PageDraft`

**Prompt structure**: Includes thread titles, messages, and user prompt (if provided).

**Error handling**: Throws error if LLM unavailable or response invalid.

## Preview State vs Committed State

### Preview State (Ephemeral)

**Location**: `app/artifacts/new/page.tsx` → `pageDraft` state (React `useState`)

**Lifecycle**:
- Created when preview generated
- Updated when preview regenerated
- Destroyed when component unmounts (not persisted)

**Storage**: In-memory only. Lost on page refresh.

**Purpose**: User reviews and selects sections before committing.

### Committed State (Persistent)

**Location**: `artifacts.json` file → `Artifact.pageDraft` field

**Lifecycle**:
- Created when user commits (clicks "Create Page")
- Persisted to `artifacts.json`
- Survives server restarts

**Storage**: File-based JSON storage.

**Purpose**: Permanent record of committed Page content.

### Separation

**Invariant**: Preview is never persisted. Only selected sections from preview are committed.

**Enforced by**:
- `app/api/artifacts/preview/route.ts`: Does not persist (only returns preview)
- `app/api/artifacts/route.ts`: Requires explicit `POST` with selected sections to persist

## Commit Process

### Entry Point

**Component**: `app/artifacts/new/page.tsx` → "Create Page" button in commit drawer

**Flow**:
1. User reviews preview, selects sections (checkboxes)
2. User edits title (optional)
3. User clicks "Create Page" button
4. `handleCommit()` called
5. `fetch('/api/artifacts', { method: 'POST', body: JSON.stringify({ title, pageDraft, selectedSections }) })` called
6. API route handler (`app/api/artifacts/route.ts` → `POST`) called
7. `createArtifact()` from `lib/artifacts.ts` called
8. Artifact created with only selected sections
9. Response returned with artifact data
10. `router.push('/artifacts/${artifactId}')` navigates to page view

### Implementation (`lib/artifacts.ts`)

**Function**: `createArtifact(input)`

**Input**:
```typescript
{
  title: string;
  pageDraft: PageDraft; // Full draft
  selectedSections: number[]; // Indices of selected sections
}
```

**Steps**:
1. Generate artifact ID: `artifact_${Date.now()}_${random}`
2. Filter `pageDraft.sections` to only selected sections
3. Create filtered `pageDraft` with only selected sections
4. Create artifact object with filtered `pageDraft`
5. Read `artifacts.json` via `readArtifacts()`
6. Add artifact: `artifacts[artifactId] = artifact`
7. Write `artifacts.json` via `writeArtifacts(artifacts)` (atomic write)

**Storage format** (`artifacts.json`):
```json
{
  "artifact_1234567890_xyz": {
    "id": "artifact_1234567890_xyz",
    "title": "Synthesis Summary",
    "pageDraft": {
      "title": "Synthesis Summary",
      "one_liner": "...",
      "sections": [
        // Only selected sections included
      ],
      "sources": [
        {
          "threadId": "thread_123",
          "messageId": "msg_456"
        }
      ]
    },
    "createdAt": 1234567890000,
    "updatedAt": 1234567890000
  }
}
```

**Invariant**: Only selected sections persisted. Unselected sections discarded.

## Provenance Links

### How Pages Reference Source Threads

**Structure**: `PageDraft.sources` array

**Format**:
```typescript
[
  {
    threadId: string; // Required
    messageId: string; // Required
    excerpt?: string; // Optional
  }
]
```

**Populated when**: LLM generates `PageDraft` (includes source references in structured output).

**Preserved when**: User commits Page (sources array included in persisted `pageDraft`).

**Used when**: Page view renders sources panel (`app/artifacts/[artifactId]/page.tsx`).

### Legacy Format Citations

**Structure**: `Artifact.citations` array (legacy format)

**Format**:
```typescript
[
  {
    id: string; // Citation reference ID (e.g., "1", "2")
    threadId: string;
    threadTitle?: string; // Cached for display
    messageId?: string; // Optional
  }
]
```

**Used for**: Legacy `markdown` format (not new `pageDraft` format).

**Migration**: Legacy format still supported but new format uses `sources` array.

## Page Attachment to Threads

### How Pages Are Attached

**Entry point**: `app/threads/[threadId]/page.tsx` → "Attach Page" button or drag-drop

**Flow**:
1. User selects Page(s) to attach
2. `fetch('/api/threads/${threadId}', { method: 'PATCH', body: JSON.stringify({ attachedPageIds: [pageId1, pageId2] }) })` called
3. API route handler (`app/api/threads/[threadId]/route.ts` → `PATCH`) called
4. `updateThread()` updates thread `attachedPageIds` array
5. Thread persisted
6. UI updates with attached Pages shown as chips

### How Attached Pages Are Used

**Entry point**: `app/api/threads/[threadId]/messages/route.ts` → `buildPageContext()`

**Function**: `buildPageContext(attachedPageIds)`

**Steps**:
1. For each `pageId` in `attachedPageIds`:
   - Load artifact via `getArtifact(pageId)`
   - If `pageDraft` exists: Extract one-liner, sections (headings, paragraphs, bullets), highlights
   - If legacy format: Load items via `listArtifactItems(pageId)`, extract excerpts and notes
   - Build context string
2. Return concatenated context string

**Context format**:
```
--- Page: {title} ---
Summary: {one_liner}

{heading}:
{paragraph1}
{paragraph2}
- {bullet1}
- {bullet2}

Key highlights:
- {highlight1}
- {highlight2}
```

**Used in**: System prompt for LLM chat (Flow B).

**Invariant**: Only attached Pages included. No hidden context.

## Components That Render Pages

### Page Creation Flow

**Component**: `app/artifacts/new/page.tsx`

**Renders**: Thread selector, preview (sections with checkboxes), commit drawer.

**Interactions**: Select threads, generate preview, select sections, edit title, commit.

### Page View

**Component**: `app/artifacts/[artifactId]/page.tsx`

**Renders**: Page title, sections (headings, paragraphs, bullets), sources panel.

**Interactions**: Expand/collapse sources, navigate to source threads.

### Page List

**Component**: `app/page.tsx` (homepage), `app/threads/layout.tsx` (sidebar)

**Renders**: Page cards with title and updated time.

**Interactions**: Click to navigate to page view.

## Legacy Format Support

### Blocks Format

**Structure**: `Artifact.blocks` array

**Format**:
```typescript
[
  {
    id: string;
    type: 'heading' | 'paragraph' | 'bullets' | 'quote';
    content: string | string[];
    citations: Array<{
      threadId: string;
      messageId: string;
      excerpt?: string;
    }>;
  }
]
```

**Used for**: Legacy preview/commit flow (not new doc format).

**Status**: Still supported but not primary format.

### Markdown Format

**Structure**: `Artifact.markdown` string + `Artifact.citations` array

**Format**: Markdown with citation references like `[1]`, `[2]`.

**Used for**: Legacy commit flow (not new doc format).

**Status**: Still supported but not primary format.
