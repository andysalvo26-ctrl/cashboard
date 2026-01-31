# UI Surfaces Implementation

## Dashboard

### Current Implementation
**File:** `app/page.tsx`

**What Exists:**
- Displays recent Pages (artifacts) as scrollable cards in grid layout
- Shows 3 thread bundles (suggestions) as cards with thread titles
- "New Chat" and "Create Page" buttons
- Suggested prompts chips ("Synthesis summary", "Tensions & contradictions", "Action plan")
- Fixed prompt input at bottom
- Skeleton loading states

**Components:**
- `HomePage` component (client component)
- Fetches bundles from `/api/thread-bundles`
- Fetches pages from `/api/artifacts`
- Keyboard shortcuts via `useKeyboardShortcuts` hook

**Gaps:**
- Bundles missing `description` and `defaultPrompt` fields
- No `topicChip` display
- Suggestions don't show description or editable prompt
- Page cards show title and date, but no source thread info

**Required Changes:**
- Update bundle display to show `description` text
- Add `defaultPrompt` as editable input or pre-filled in prompt field
- Display `topicChip` as optional badge/chip on bundle cards
- Ensure suggestions never assert connections (current implementation is conservative ✓)

## Chat Interface

### Current Implementation
**File:** `app/threads/[threadId]/page.tsx`

**What Exists:**
- ChatGPT-like message display (user messages right-aligned, assistant left-aligned)
- Thread title in header (editable via rename)
- Attached Pages shown as chips/badges in header ("Assistant will use: [Page Title]")
- Prompt input at bottom with drag-and-drop Page attachment
- Streaming responses with "Stop generating" button
- Message actions: Copy, Regenerate (last assistant message)
- "Clear conversation" button (clears messages, keeps Pages attached)
- "Create Page" button in header (when messages exist)
- Auto-scroll during streaming
- Error banner for failed requests

**Components:**
- `ThreadPage` component (client component)
- `PromptInput` component (supports drag-and-drop, attach menu)
- Messages rendered with markdown support
- Page context indicator shown above assistant messages when Pages attached

**Gaps:**
- No file upload support (MVP spec doesn't require it, but ChatGPT has it)
- No assistant personality/branding (correct per MVP spec ✓)
- Attached Pages shown correctly ✓

**Required Changes:**
- None — chat interface matches MVP spec

## Page Creation UI

### Current Implementation
**File:** `app/artifacts/new/page.tsx`

**What Exists:**
- Step-based flow: `'select' | 'preview' | 'commit'`
- Thread selection: `ThreadSelectorModal` shows all threads with metadata
- Thread cards display: title, message count, last message snippet
- Prompt input for framing intent
- "Generate Preview" button
- Preview display: `PageDraftRenderer` shows structured doc format
- Title input (auto-suggested from preview, user-editable)
- "Save Page" button in `CommitDrawer`
- Sources drawer showing thread/message citations
- Post-create modal with option to attach to thread

**Components:**
- `NewArtifactPage` component (client component)
- `ThreadSelectorModal` for thread selection
- `PageDraftRenderer` for preview display
- `CommitDrawer` for save confirmation
- `SourcesDrawer` for citation view
- `PostCreateModal` for post-save actions

**Gaps:**
- Steps UI hidden by default (`showSteps: false`) — one-shot mode
- No explicit "Cancel" button (user navigates away)
- Revision prompt input exists but regenerates entire preview (not incremental)

**Required Changes:**
- Add explicit "Cancel" button for clarity
- Improve revision flow: when preview exists, show "Revise" button that uses revision endpoint
- Ensure prompt input remains visible and editable at all times ✓

## Page Preview + Revise

### Current Implementation
**File:** `app/artifacts/new/page.tsx`

**What Exists:**
- Preview displayed using `PageDraftRenderer` component
- Shows: title, one-liner, sections (headings + paragraphs + bullets), highlights, sources
- Prompt input remains visible below preview
- User can change prompt and regenerate
- Title input above preview (auto-suggested, editable)
- "Save Page" button in drawer

**Components:**
- `PageDraftRenderer`: Renders `PageDraft` structure
- Preview state: `pageDraft` (new format) or `blocks` (legacy)

**Gaps:**
- Regeneration replaces entire preview (not incremental revision)
- No diff view showing what changed
- No "Revert" option

**Required Changes:**
- Create revision endpoint: `POST /api/artifacts/[artifactId]/revise`
- When preview exists and user changes prompt, call revision endpoint instead of full regeneration
- Show revision as update to existing preview (not full replacement)
- Add optional "Revert" button to restore previous preview state

## Page View + Reuse

### Current Implementation
**File:** `app/artifacts/[artifactId]/page.tsx`

**What Exists:**
- Full Page display (read-only)
- Supports multiple formats: `pageDraft` (new), `blocks` (legacy), `markdown` (legacy)
- Sources panel (collapsed by default) showing thread/message citations
- Back button to dashboard
- Page title and metadata displayed

**Components:**
- `ArtifactPage` component (client component)
- `PageDraftRenderer` for new format
- `BlocksRenderer` for legacy format
- Sources panel with expandable thread/message list

**Gaps:**
- No explicit "Attach to thread" button on Page view
- Pages can only be attached from thread view (via `PromptInput` drag-and-drop or attach menu)
- No library/list view of all Pages (only dashboard shows recent 4)

**Required Changes:**
- Add "Attach to thread" button on Page view that opens thread selector
- Consider adding full Pages library view (optional, not in MVP spec)
- Ensure drag-and-drop works from Page view (if Pages are draggable)

## Design Principles Verification

### Every UI Surface Must Preserve Authorship
**Status:** ✅ Implemented
- User messages shown as-is
- Page content cites sources (threads/messages)
- No AI-generated labels or summaries without user action
- Thread titles are user-editable

### Prompts and System Suggestions Have Equal Visual Weight
**Status:** ⚠️ Partially implemented
- Prompt input is prominent (fixed at bottom)
- Suggestions (bundles) are cards but may feel secondary
- Suggested prompt chips are small buttons

**Required Changes:**
- Ensure bundle cards have same visual prominence as prompt input
- Make suggested prompts more prominent or integrate into prompt input

### UI Should Never Feel "Smart" or Opinionated
**Status:** ✅ Implemented
- No AI personality or branding
- Suggestions are conservative (heuristic-based, not LLM-generated)
- No auto-labeling or categorization
- User must explicitly save Pages

### No Tabs, Panels, or Dashboards Beyond What's Necessary
**Status:** ✅ Implemented
- Single dashboard view (no tabs)
- Thread view is single column (no sidebars)
- Page creation is single flow (no multi-panel wizard)
- Sources panel is collapsible (secondary)

## Implementation Checklist

- [x] Dashboard shows recent chats and suggestions
- [x] Chat interface feels like ChatGPT
- [x] Page creation UI shows thread selection and prompt
- [x] Page preview displays draft markdown
- [x] Page view shows full Page content
- [x] Pages can be attached to threads
- [ ] Dashboard suggestions show description and default prompt
- [ ] Page revision shows incremental changes
- [ ] Page view has explicit "Attach to thread" button
- [ ] Prompts and suggestions have equal visual weight
