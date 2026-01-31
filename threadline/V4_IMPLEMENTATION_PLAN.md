# Threadline V4 UI Rebuild Plan

**Date:** 2026-01-30  
**Status:** Planning Phase  
**Goal:** Create a polished, production-ready UI layer while preserving all V3 functionality

---

## Executive Summary

V4 is a **UI-only rebuild** that calls the existing `/api/v3` endpoints. V3 remains feature-complete and unchanged. V4 focuses on visual polish, information architecture, and interaction design to make Threadline feel like a real product (Google/ChatGPT-level polish).

**Non-Negotiables:**
- ✅ V3 routes remain untouched
- ✅ V4 calls `/api/v3` endpoints only (no `/api/v4`)
- ✅ No backend changes (data models, storage, jobs, LLM logic unchanged)
- ✅ V3 is the reference implementation for functionality
- ✅ V4 preserves the core Threadline loop

---

## A) UI Recon Findings

### V3 Entrypoints and Layouts

**Layout:**
- `app/v3/layout.tsx` - Main layout with sidebar (left rail) + main content area
  - Sidebar: 256px width (`w-64`)
  - Contains: Header, Home/Settings nav, Threads/Pages tabs, Lists, Archive toggle

**Pages:**
1. **Dashboard:** `app/v3/page.tsx`
   - Shows "New Chat" + "Create Page" buttons
   - Displays suggestions (bundles) in grid
   - Shows recent pages grid
   - API calls: `/api/v3/suggestions`, `/api/v3/pages`

2. **Thread View:** `app/v3/t/[threadId]/page.tsx`
   - Header with thread title + attached pages chips
   - Message list (user right, assistant left)
   - Bottom composer (textarea + send button)
   - API calls: `/api/v3/threads/[threadId]`, `/api/v3/threads/[threadId]/messages`, `/api/v3/pages/[pageId]` (for attached pages)

3. **Page Creation:** `app/v3/p/new/page.tsx`
   - Thread selector (checkboxes)
   - Prompt textarea
   - Generate/Revise preview buttons
   - Preview panel
   - Save button
   - API calls: `/api/v3/threads`, `/api/v3/pages/preview`, `/api/v3/pages/temp/revise`, `/api/v3/pages` (POST)

4. **Page View:** `app/v3/p/[pageId]/page.tsx`
   - Title + one-liner
   - Sections (headings, paragraphs, bullets)
   - Highlights list
   - Sources section
   - API calls: `/api/v3/pages/[pageId]`

5. **Settings:** `app/v3/settings/page.tsx`
   - Reset local data with confirmation
   - API calls: `/api/v3/settings/reset`

### Key UI Components Used by V3

**Current Components (in `app/components/`):**
- `prompt-input.tsx` - Not used by V3 (legacy)
- `thread-selector-modal.tsx` - Not used by V3 (legacy)
- `page-draft-renderer.tsx` - Not used by V3 (legacy)
- `sources-panel.tsx` - Not used by V3 (legacy)
- `toast.tsx` - Not used by V3 (legacy)

**V3 Uses Inline Components:**
- Sidebar navigation (in layout)
- Thread list items (in layout)
- Page list items (in layout)
- Message bubbles (in thread view)
- Suggestion cards (in dashboard)
- Page preview panel (in page creation)
- Composer (textarea + button, in thread view)

### Prototype Feel Areas (Identified Issues)

**Spacing & Hierarchy:**
- Inconsistent padding/margins (some `px-6 py-8`, others `px-4 py-2`)
- No clear visual hierarchy for headings (all similar sizes)
- Cards lack elevation/shadow (flat borders only)
- No clear separation between sections

**Empty States:**
- Minimal empty state messages ("No threads yet", "No pages yet")
- No illustrations or guidance
- No CTAs in empty states

**Navigation:**
- Sidebar tabs (Threads/Pages) feel cramped
- No visual indication of scroll position
- Archive toggle is small checkbox (hard to discover)
- No keyboard shortcuts

**Typography:**
- Mix of `text-sm`, `text-xs`, `text-lg` without clear scale
- No consistent line-height
- Long text truncates without tooltips

**Left Rail:**
- Fixed width (256px) may be too narrow for long titles
- Thread summaries truncate without hover expansion
- No search/filter
- Archive toggle placement feels hidden

**Interaction:**
- No loading skeletons (just "Loading..." text)
- No optimistic updates
- Alert() for errors (not inline)
- No keyboard shortcuts (Enter to send, Cmd+K for search, etc.)
- No focus management

**Thread View:**
- Messages feel cramped (no breathing room)
- No message timestamps
- No copy/regenerate actions
- Attached pages shown as chips but not interactive
- Composer doesn't expand on focus

**Page Creation:**
- Thread selector is basic checkbox list (no search, no grouping)
- Preview panel is plain white box (no document feel)
- No progress indicators during generation
- Revise/revert UI is functional but not polished

**Page View:**
- Read-only document feels like a blog post (not a "Page")
- No "Start chat with this page" CTA
- Sources section is plain text (not interactive)
- No sharing/export options

### V3 API Dependencies (Complete List)

**Dashboard (`/v3`):**
- `GET /api/v3/suggestions` → `{ ok: true, bundles: ThreadBundle[] }`
- `GET /api/v3/pages` → `{ ok: true, pages: Page[] }`
- `POST /api/v3/threads` → `{ ok: true, thread: Thread }` (create new chat)

**Thread View (`/v3/t/[threadId]`):**
- `GET /api/v3/threads/[threadId]` → `{ ok: true, thread: Thread }`
- `GET /api/v3/threads/[threadId]/messages` → `{ ok: true, messages: Message[] }`
- `GET /api/v3/pages/[pageId]` → `{ ok: true, page: Page }` (for attached pages)
- `POST /api/v3/threads/[threadId]/messages` → `{ ok: true, messages: Message[] }`

**Page Creation (`/v3/p/new`):**
- `GET /api/v3/threads` → `{ ok: true, threads: Thread[] }`
- `POST /api/v3/pages/preview` → `{ ok: true, draft: PageDraft, meta: {...} }`
- `POST /api/v3/pages/temp/revise` → `{ ok: true, draft: PageDraft }`
- `POST /api/v3/pages` → `{ ok: true, page: Page }`

**Page View (`/v3/p/[pageId]`):**
- `GET /api/v3/pages/[pageId]` → `{ ok: true, page: Page }`

**Settings (`/v3/settings`):**
- `POST /api/v3/settings/reset` → `{ ok: true }`

**Layout (Sidebar):**
- `GET /api/v3/threads?includeArchived={boolean}` → `{ ok: true, threads: Thread[] }`
- `GET /api/v3/pages` → `{ ok: true, pages: Page[] }`
- `PATCH /api/v3/threads/[threadId]` → `{ ok: true, thread: Thread }` (archive)

---

## B) V4 UI Design Spec

### Information Architecture

**Layout Structure:**
```
┌─────────────────────────────────────────────────────────┐
│ Left Rail (280px) │ Main Pane (flex-1) │
│                    │                                     │
│ - Logo/Brand       │ - Dashboard / Thread / Page         │
│ - Home             │ - Content area                      │
│ - Settings         │ - Scrollable                        │
│                    │                                     │
│ - Threads/Pages    │                                     │
│   Tabs             │                                     │
│                    │                                     │
│ - Thread List      │                                     │
│   (scrollable)     │                                     │
│                    │                                     │
│ - Pages List       │                                     │
│   (scrollable)     │                                     │
│                    │                                     │
│ - Create Buttons   │                                     │
│                    │                                     │
└────────────────────┴─────────────────────────────────────┘
                     │ Bottom Composer (persistent)        │
                     │ - Textarea (expands on focus)       │
                     │ - Send button                       │
                     │ - Attach page button (if applicable)│
                     └─────────────────────────────────────┘
```

**Key Rules:**
1. **Left Rail:** Fixed 280px width, always visible, scrollable lists
2. **Main Pane:** Flexible width, scrollable content, max-width containers for readability
3. **Bottom Composer:** Always visible (except on page view), expands on focus, sticky bottom
4. **Responsive:** On mobile (< 768px), left rail becomes drawer/sheet

### Visual Hierarchy Rules

**Type Scale:**
- `text-xs` (12px) - Metadata, timestamps, labels
- `text-sm` (14px) - Body text, list items, descriptions
- `text-base` (16px) - Default body, message content
- `text-lg` (18px) - Section headings, card titles
- `text-xl` (20px) - Page titles, thread titles
- `text-2xl` (24px) - Hero headings (dashboard)
- `text-3xl` (30px) - Page document titles

**Spacing Scale:**
- `space-1` (4px) - Tight spacing (icons, chips)
- `space-2` (8px) - Compact spacing (form fields)
- `space-3` (12px) - Standard spacing (list items)
- `space-4` (16px) - Comfortable spacing (sections)
- `space-6` (24px) - Generous spacing (major sections)
- `space-8` (32px) - Hero spacing (page headers)

**Card Style:**
- Background: `bg-white dark:bg-zinc-900`
- Border: `border border-zinc-200 dark:border-zinc-800`
- Border radius: `rounded-lg` (8px)
- Padding: `p-4` (16px) standard, `p-6` (24px) for emphasis
- Shadow: `shadow-sm` on hover (subtle elevation)
- Hover: `hover:border-zinc-300 dark:hover:border-zinc-700` + `hover:shadow-md`

**Borders:**
- Divider: `border-t border-zinc-200 dark:border-zinc-800`
- Active state: `border-2 border-black dark:border-white`
- Focus ring: `focus:ring-2 focus:ring-black dark:focus:ring-white focus:ring-offset-2`

**Hover States:**
- Interactive elements: `hover:bg-zinc-50 dark:hover:bg-zinc-800`
- Buttons: `hover:opacity-90` (primary), `hover:bg-zinc-100 dark:hover:bg-zinc-700` (secondary)
- Cards: `hover:shadow-md` + border color change
- Links: Underline on hover (text links only)

### Interaction Rules

**Keyboard:**
- `Enter` - Send message (in composer)
- `Shift+Enter` - New line (in composer)
- `Cmd/Ctrl+K` - Focus search (if implemented)
- `Esc` - Close modals/drawers
- `Tab` - Navigate focusable elements
- `Arrow Up/Down` - Navigate list items (if implemented)

**Focus:**
- Visible focus rings on all interactive elements
- Focus trap in modals
- Auto-focus on input fields when modals open
- Focus management on route changes (scroll to top, focus main content)

**Transitions:**
- Duration: `transition-all duration-200` (200ms standard)
- Easing: `ease-in-out` (smooth)
- Properties: `opacity`, `transform`, `background-color`, `border-color`
- Loading states: Skeleton loaders (not spinners)

**Loading States:**
- Skeleton loaders for lists (threads, pages, messages)
- Inline loading indicators for actions (button disabled + "Loading..." text)
- Optimistic updates where possible (messages, thread creation)
- No full-page loading spinners

**Error States:**
- Inline error messages (not `alert()`)
- Error boundaries for component failures
- Retry buttons for failed API calls
- Graceful degradation (show partial data if possible)

**Disabled States:**
- `opacity-50 cursor-not-allowed`
- Clear visual indication (grayed out)
- Tooltip explaining why disabled (if applicable)

### "Pages Feel Like Pages; Threads Feel Like Threads" Rules

**Pages (Documents):**
- Typography: Serif or serif-like font for body text (readability)
- Layout: Max-width container (672px / `max-w-3xl`), centered
- Spacing: Generous whitespace, clear section breaks
- Visual: Subtle background (`bg-zinc-50 dark:bg-zinc-950`), elevated card feel
- Actions: "Start chat with this page" CTA prominently displayed
- Sources: Interactive source links (click to view thread)
- Export: Optional share/export buttons (future)

**Threads (Conversations):**
- Typography: Sans-serif (system font stack)
- Layout: Full-width messages, alternating user/assistant
- Spacing: Compact but readable, clear message boundaries
- Visual: Chat-like bubbles, timestamps, attached page chips
- Actions: Copy message, regenerate (if applicable), attach page
- Streaming: Real-time token streaming with typing indicator
- Composer: Always visible, expands on focus

### Empty State Rules

**First-Run Experience:**
- Welcome message: "Welcome to Threadline"
- Clear explanation: "Start a conversation or create a page from your threads"
- Primary CTA: "New Chat" button (prominent)
- Secondary CTA: "Create Page" button
- Illustration or icon (optional, minimal)

**No Threads Yet:**
- Message: "No threads yet"
- Description: "Start a conversation to get started"
- CTA: "New Chat" button
- Illustration: Chat icon or empty state graphic

**No Pages Yet:**
- Message: "No pages yet"
- Description: "Create a page by selecting threads and generating a preview"
- CTA: "Create Page" button
- Illustration: Document icon or empty state graphic

**No Messages in Thread:**
- Message: "Start the conversation"
- Description: "Send a message to begin"
- Focus: Auto-focus composer

**No Suggestions:**
- Message: "No suggestions available"
- Description: "Create more threads to see suggestions"
- Fallback: Show "New Chat" and "Create Page" buttons

### Error States and Disabled States

**No API Key:**
- Banner at top: "OpenAI API key not configured. Some features may be unavailable."
- Disabled: Page generation, thread summaries, embeddings
- Enabled: Thread creation, message sending (will fail gracefully)

**Job Pending:**
- Inline indicator: "Generating summary..." (in thread list item)
- No blocking: User can continue using app
- Auto-refresh: Poll or refresh when job completes

**Missing Data:**
- Graceful degradation: Show partial data if available
- Error message: "Failed to load [resource]. Please try again."
- Retry button: "Retry" action
- Fallback: Show empty state if no data available

**Network Errors:**
- Inline error: "Connection error. Please check your internet connection."
- Retry button: "Retry"
- Offline indicator: Show offline badge if applicable

**Validation Errors:**
- Inline validation: Show error below input field
- Clear message: "Please select at least one thread"
- Focus: Auto-focus first error field

---

## C) V4 Route Map

**All routes call `/api/v3` endpoints only.**

### Routes

1. **`/v4`** - Dashboard
   - API: `GET /api/v3/suggestions`, `GET /api/v3/pages`
   - Actions: `POST /api/v3/threads` (create thread)

2. **`/v4/t/[threadId]`** - Thread View
   - API: `GET /api/v3/threads/[threadId]`, `GET /api/v3/threads/[threadId]/messages`
   - Actions: `POST /api/v3/threads/[threadId]/messages` (send message)

3. **`/v4/p/new`** - Page Creation
   - API: `GET /api/v3/threads`
   - Actions: `POST /api/v3/pages/preview`, `POST /api/v3/pages/temp/revise`, `POST /api/v3/pages`

4. **`/v4/p/[pageId]`** - Page View
   - API: `GET /api/v3/pages/[pageId]`

5. **`/v4/settings`** - Settings (Optional)
   - Actions: `POST /api/v3/settings/reset`

### Route Structure

```
app/v4/
├── layout.tsx              # V4 layout (left rail + main + composer)
├── page.tsx                # Dashboard
├── t/
│   └── [threadId]/
│       └── page.tsx        # Thread view
├── p/
│   ├── new/
│   │   └── page.tsx        # Page creation
│   └── [pageId]/
│       └── page.tsx        # Page view
└── settings/
    └── page.tsx            # Settings (optional)
```

---

## D) Component Architecture

### Component Structure

```
components/v4/
├── layout/
│   ├── V4Layout.tsx              # Main layout wrapper
│   ├── LeftRail.tsx              # Sidebar component
│   ├── LeftRailHeader.tsx        # Logo + nav
│   ├── ThreadList.tsx            # Threads list section
│   ├── PageList.tsx              # Pages list section
│   ├── ThreadListItem.tsx        # Individual thread item
│   ├── PageListItem.tsx          # Individual page item
│   └── CreateButtons.tsx         # New Chat + Create Page buttons
├── rail/
│   ├── ArchiveToggle.tsx         # Show archived toggle
│   └── SectionTabs.tsx           # Threads/Pages tabs
├── cards/
│   ├── SuggestionCard.tsx        # Dashboard suggestion card
│   ├── PageCard.tsx              # Dashboard page card
│   └── EmptyState.tsx            # Empty state component
├── composer/
│   ├── Composer.tsx              # Bottom composer wrapper
│   ├── ComposerInput.tsx         # Textarea with expand
│   ├── ComposerActions.tsx       # Send button + attach
│   └── AttachedPagesChips.tsx    # Attached pages display
├── page/
│   ├── PageDocument.tsx          # Page view wrapper
│   ├── PageHeader.tsx            # Title + one-liner
│   ├── PageSections.tsx          # Sections renderer
│   ├── PageHighlights.tsx        # Highlights list
│   ├── PageSources.tsx           # Sources section
│   └── PageActions.tsx           # Start chat CTA
├── thread/
│   ├── ThreadView.tsx            # Thread view wrapper
│   ├── ThreadHeader.tsx          # Title + attached pages
│   ├── MessageList.tsx            # Messages container
│   ├── MessageBubble.tsx         # Individual message
│   ├── MessageActions.tsx        # Copy/regenerate (future)
│   └── StreamingIndicator.tsx   # Typing indicator
└── shared/
    ├── LoadingSkeleton.tsx       # Skeleton loader
    ├── ErrorMessage.tsx          # Inline error
    ├── Button.tsx                # Button component
    └── Input.tsx                 # Input component
```

### Component Responsibilities

**Layout Components:**
- `V4Layout`: Wraps all V4 pages, provides left rail + main pane + composer structure
- `LeftRail`: Sidebar container, handles Threads/Pages tab switching
- `LeftRailHeader`: Logo, Home, Settings navigation
- `ThreadList`: Fetches threads, renders list, handles archive toggle
- `PageList`: Fetches pages, renders list
- `ThreadListItem`: Individual thread with title, summary, date, archive action
- `PageListItem`: Individual page with title, date
- `CreateButtons`: New Chat + Create Page buttons (in sidebar or dashboard)

**Rail Components:**
- `ArchiveToggle`: Checkbox + label for showing archived threads
- `SectionTabs`: Threads/Pages tab switcher

**Card Components:**
- `SuggestionCard`: Dashboard suggestion card with label, description, topicChip, defaultPrompt
- `PageCard`: Dashboard page card with title, date
- `EmptyState`: Reusable empty state with message, description, CTA

**Composer Components:**
- `Composer`: Bottom composer wrapper, always visible (except page view)
- `ComposerInput`: Textarea that expands on focus, handles Enter/Shift+Enter
- `ComposerActions`: Send button, attach page button (if applicable)
- `AttachedPagesChips`: Display attached pages as chips (in thread header or composer)

**Page Components:**
- `PageDocument`: Page view wrapper, max-width container, document styling
- `PageHeader`: Title + one-liner
- `PageSections`: Renders sections (headings, paragraphs, bullets)
- `PageHighlights`: Highlights list
- `PageSources`: Sources section with interactive links
- `PageActions`: "Start chat with this page" CTA

**Thread Components:**
- `ThreadView`: Thread view wrapper, handles message fetching
- `ThreadHeader`: Title + attached pages chips
- `MessageList`: Messages container, handles scrolling
- `MessageBubble`: Individual message bubble (user right, assistant left)
- `MessageActions`: Copy/regenerate actions (future)
- `StreamingIndicator`: Typing indicator during streaming

**Shared Components:**
- `LoadingSkeleton`: Skeleton loader for lists/content
- `ErrorMessage`: Inline error message with retry
- `Button`: Reusable button component (primary, secondary, destructive)
- `Input`: Reusable input component

### State Flow

**Client/Server Boundaries:**
- All V4 pages are Client Components (`'use client'`)
- All API calls are client-side (`fetch`)
- No Server Components (for simplicity, can add later if needed)
- State management: React hooks (`useState`, `useEffect`, `useCallback`)

**State Management:**
- Local state for UI (selected threads, input values, loading states)
- No global state management (Redux/Zustand) - use React Context if needed for shared state
- Optimistic updates where possible (messages, thread creation)

**Data Fetching:**
- `useEffect` for initial load
- Manual refresh on actions (create, update, delete)
- Polling for job status (if needed, optional)

---

## E) Implementation Plan (Phased)

### Phase 0: Non-Invasive Scaffolding

**Goal:** Create V4 routes and layout structure without changing V3.

**Files to Create:**
- `app/v4/layout.tsx` - Basic layout with left rail + main pane structure
- `app/v4/page.tsx` - Dashboard placeholder
- `app/v4/t/[threadId]/page.tsx` - Thread view placeholder
- `app/v4/p/new/page.tsx` - Page creation placeholder
- `app/v4/p/[pageId]/page.tsx` - Page view placeholder
- `components/v4/layout/V4Layout.tsx` - Layout wrapper
- `components/v4/layout/LeftRail.tsx` - Sidebar shell
- `components/v4/shared/Button.tsx` - Basic button component

**Acceptance Criteria:**
- ✅ All routes accessible (`/v4`, `/v4/t/[id]`, `/v4/p/new`, `/v4/p/[id]`)
- ✅ Layout structure visible (left rail + main pane)
- ✅ Navigation works (can click between routes)
- ✅ No console errors
- ✅ V3 routes still work

**API Endpoints Used:**
- None (placeholders only)

**Manual Test Steps:**
1. Navigate to `/v4` - should show dashboard placeholder
2. Navigate to `/v4/t/test123` - should show thread placeholder
3. Navigate to `/v4/p/new` - should show page creation placeholder
4. Navigate to `/v4/p/test123` - should show page view placeholder
5. Verify `/v3` routes still work

---

### Phase 1: Left Rail Redesign

**Goal:** Polish the sidebar with better typography, spacing, and interactions.

**Files to Create/Modify:**
- `components/v4/layout/LeftRail.tsx` - Enhanced sidebar
- `components/v4/layout/LeftRailHeader.tsx` - Logo + nav
- `components/v4/layout/ThreadList.tsx` - Threads list
- `components/v4/layout/PageList.tsx` - Pages list
- `components/v4/layout/ThreadListItem.tsx` - Thread item
- `components/v4/layout/PageListItem.tsx` - Page item
- `components/v4/layout/CreateButtons.tsx` - Create buttons
- `components/v4/rail/SectionTabs.tsx` - Tabs component
- `components/v4/rail/ArchiveToggle.tsx` - Archive toggle
- `app/v4/layout.tsx` - Wire up components

**Acceptance Criteria:**
- ✅ Left rail is 280px wide
- ✅ Typography is consistent (type scale)
- ✅ Spacing is consistent (spacing scale)
- ✅ Threads list shows title, summary (truncated), date
- ✅ Pages list shows title, date
- ✅ Archive toggle works
- ✅ Threads/Pages tabs switch correctly
- ✅ Create buttons are prominent
- ✅ Hover states work
- ✅ Active state (current route) is highlighted

**API Endpoints Used:**
- `GET /api/v3/threads?includeArchived={boolean}`
- `GET /api/v3/pages`
- `PATCH /api/v3/threads/[threadId]` (archive)

**Manual Test Steps:**
1. Navigate to `/v4` - verify sidebar shows threads
2. Click "Pages" tab - verify pages list appears
3. Click archive toggle - verify archived threads appear
4. Click a thread - verify active state highlights
5. Click archive button on thread - verify thread archives
6. Verify create buttons are visible and clickable

---

### Phase 2: Dashboard Redesign

**Goal:** Create a polished dashboard with suggestions and recent pages.

**Files to Create/Modify:**
- `app/v4/page.tsx` - Enhanced dashboard
- `components/v4/cards/SuggestionCard.tsx` - Suggestion card
- `components/v4/cards/PageCard.tsx` - Page card
- `components/v4/cards/EmptyState.tsx` - Empty state
- `components/v4/shared/LoadingSkeleton.tsx` - Skeleton loader

**Acceptance Criteria:**
- ✅ Dashboard shows "New Chat" + "Create Page" buttons (prominent)
- ✅ Suggestions grid displays (2 columns on desktop)
- ✅ Suggestion cards show label, description, topicChip, defaultPrompt
- ✅ Recent pages grid displays (2 columns)
- ✅ Page cards show title, date
- ✅ Empty states show when no data
- ✅ Loading skeletons show during fetch
- ✅ Clicking suggestion navigates to page creation with pre-filled data
- ✅ Typography and spacing follow design spec

**API Endpoints Used:**
- `GET /api/v3/suggestions`
- `GET /api/v3/pages`
- `POST /api/v3/threads` (create thread)

**Manual Test Steps:**
1. Navigate to `/v4` - verify dashboard loads
2. Verify suggestions appear (if threads exist)
3. Click a suggestion - verify navigates to `/v4/p/new` with threads selected and prompt filled
4. Click "New Chat" - verify creates thread and navigates to thread view
5. Click "Create Page" - verify navigates to page creation
6. Verify empty states show when no data
7. Verify loading skeletons show during fetch

---

### Phase 3: Thread View Redesign

**Goal:** Create a polished chat interface with better message display and composer.

**Files to Create/Modify:**
- `app/v4/t/[threadId]/page.tsx` - Enhanced thread view
- `components/v4/thread/ThreadView.tsx` - Thread wrapper
- `components/v4/thread/ThreadHeader.tsx` - Header with attached pages
- `components/v4/thread/MessageList.tsx` - Messages container
- `components/v4/thread/MessageBubble.tsx` - Message bubble
- `components/v4/composer/Composer.tsx` - Bottom composer
- `components/v4/composer/ComposerInput.tsx` - Textarea
- `components/v4/composer/ComposerActions.tsx` - Send button
- `components/v4/composer/AttachedPagesChips.tsx` - Attached pages
- `components/v4/thread/StreamingIndicator.tsx` - Typing indicator (optional)

**Acceptance Criteria:**
- ✅ Thread header shows title + attached pages chips
- ✅ Messages display in chat bubbles (user right, assistant left)
- ✅ Message bubbles have proper spacing and typography
- ✅ Composer is always visible at bottom
- ✅ Composer expands on focus (2-3 lines)
- ✅ Enter sends, Shift+Enter new line
- ✅ Send button disabled when input empty
- ✅ Loading state shows during send
- ✅ Optimistic update shows user message immediately
- ✅ Auto-scroll to bottom on new messages
- ✅ Attached pages are clickable (navigate to page view)

**API Endpoints Used:**
- `GET /api/v3/threads/[threadId]`
- `GET /api/v3/threads/[threadId]/messages`
- `GET /api/v3/pages/[pageId]` (for attached pages)
- `POST /api/v3/threads/[threadId]/messages`

**Manual Test Steps:**
1. Navigate to `/v4/t/[threadId]` - verify thread loads
2. Verify messages display correctly
3. Type message and press Enter - verify sends
4. Type message and press Shift+Enter - verify new line
5. Verify composer expands on focus
6. Verify send button disabled when empty
7. Verify optimistic update works
8. Verify auto-scroll works
9. Click attached page chip - verify navigates to page view

---

### Phase 4: Page Creation Redesign

**Goal:** Create a polished page creation flow with better thread picker and preview.

**Files to Create/Modify:**
- `app/v4/p/new/page.tsx` - Enhanced page creation
- `components/v4/shared/Input.tsx` - Input component
- `components/v4/shared/ErrorMessage.tsx` - Error message
- (Reuse existing components where possible)

**Acceptance Criteria:**
- ✅ Thread selector shows checkboxes with title + summary
- ✅ Prompt textarea is clear and well-spaced
- ✅ "Generate Preview" button is prominent
- ✅ Preview panel looks like a document (not a card)
- ✅ Preview shows title, one-liner, sections, highlights
- ✅ Revise input appears after preview generated
- ✅ "Revise Preview" button works
- ✅ "Revert" button restores previous preview
- ✅ "Save Page" button is prominent
- ✅ Loading states show during generation
- ✅ Error messages are inline (not alerts)
- ✅ Validation prevents empty thread selection

**API Endpoints Used:**
- `GET /api/v3/threads`
- `POST /api/v3/pages/preview`
- `POST /api/v3/pages/temp/revise`
- `POST /api/v3/pages`

**Manual Test Steps:**
1. Navigate to `/v4/p/new` - verify page loads
2. Select threads - verify checkboxes work
3. Enter prompt - verify textarea works
4. Click "Generate Preview" - verify preview appears
5. Enter revision prompt - verify revise works
6. Click "Revert" - verify previous preview restored
7. Click "Save Page" - verify page saves and navigates to page view
8. Verify error messages are inline
9. Verify validation prevents empty selection

---

### Phase 5: Page View Redesign

**Goal:** Create a polished document view that feels like a "Page".

**Files to Create/Modify:**
- `app/v4/p/[pageId]/page.tsx` - Enhanced page view
- `components/v4/page/PageDocument.tsx` - Document wrapper
- `components/v4/page/PageHeader.tsx` - Title + one-liner
- `components/v4/page/PageSections.tsx` - Sections renderer
- `components/v4/page/PageHighlights.tsx` - Highlights
- `components/v4/page/PageSources.tsx` - Sources section
- `components/v4/page/PageActions.tsx` - Start chat CTA

**Acceptance Criteria:**
- ✅ Page view uses document typography (serif-like for body)
- ✅ Max-width container (672px) for readability
- ✅ Generous whitespace and clear section breaks
- ✅ Title is prominent (text-3xl)
- ✅ One-liner is clear (text-lg)
- ✅ Sections are well-spaced
- ✅ Highlights are clear
- ✅ Sources section is interactive (clickable links)
- ✅ "Start chat with this page" CTA is prominent
- ✅ No composer on page view (read-only)

**API Endpoints Used:**
- `GET /api/v3/pages/[pageId]`

**Manual Test Steps:**
1. Navigate to `/v4/p/[pageId]` - verify page loads
2. Verify document typography (serif-like)
3. Verify max-width container
4. Verify spacing is generous
5. Verify sections render correctly
6. Click source link - verify navigates to thread (if implemented)
7. Click "Start chat with this page" - verify creates thread with page attached
8. Verify no composer appears

---

## F) Optional: Minimal Scaffolding

**If plan is approved, create minimal scaffolding:**

**Files to Create:**
- `app/v4/layout.tsx` - Basic layout structure
- `app/v4/page.tsx` - Dashboard placeholder
- `app/v4/t/[threadId]/page.tsx` - Thread placeholder
- `app/v4/p/new/page.tsx` - Page creation placeholder
- `app/v4/p/[pageId]/page.tsx` - Page view placeholder
- `components/v4/layout/V4Layout.tsx` - Layout wrapper
- `components/v4/layout/LeftRail.tsx` - Sidebar shell

**Keep it basic:**
- Simple navigation
- Placeholder content
- Basic styling (Tailwind only)
- No full UI build yet

---

## Success Criteria

**V4 is complete when:**
- ✅ All routes work (`/v4`, `/v4/t/[id]`, `/v4/p/new`, `/v4/p/[id]`)
- ✅ All V3 functionality is preserved (via API calls)
- ✅ UI follows design spec (typography, spacing, hierarchy)
- ✅ Interactions are polished (keyboard, focus, transitions)
- ✅ Empty states are helpful
- ✅ Error states are inline and actionable
- ✅ Loading states use skeletons
- ✅ Pages feel like documents
- ✅ Threads feel like conversations
- ✅ V3 routes remain unchanged

---

## Known Limitations

1. **No Search:** Search/filter not implemented (future enhancement)
2. **No Keyboard Shortcuts:** Basic shortcuts (Enter to send) only
3. **No Streaming UI:** Streaming indicator not implemented (optional)
4. **No Message Actions:** Copy/regenerate not implemented (future)
5. **No Mobile Optimization:** Responsive design is basic (future enhancement)
6. **No Offline Support:** No offline indicator or caching (future)

---

## Next Steps

1. **Review Plan:** Review this document for completeness
2. **Approve Scaffolding:** If approved, create Phase 0 scaffolding
3. **Iterate:** Implement phases sequentially, test after each phase
4. **Polish:** Final polish pass (spacing, typography, interactions)
5. **Documentation:** Update README with V4 information

---

**End of V4 Implementation Plan**
