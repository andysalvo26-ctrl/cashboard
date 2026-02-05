# PHASE 0: UI Surface Map & Current Flow

**Date:** 2026-01-30

## File Map

### 1. Thread View (Chat)
**Route:** `/threads/[threadId]`  
**File:** `app/threads/[threadId]/page.tsx`  
**Layout:** `app/threads/layout.tsx` (provides sidebar)  
**Components:**
- `PromptInput` (`app/components/prompt-input.tsx`) - message input
- Sidebar from layout (threads list, pages list, search)

**Navigation:**
- `router.push('/threads/${threadId}')` from homepage
- Uses Next.js route params for threadId
- Full page swap (no transitions)

---

### 2. Create Page Entry Point
**Route:** `/artifacts/new`  
**File:** `app/artifacts/new/page.tsx`  
**Layout:** `app/artifacts/layout.tsx` (provides sidebar)  
**Components:**
- `ThreadSelectorModal` (`app/components/thread-selector-modal.tsx`) - full-screen modal for thread selection
- `CommitDrawer` (`app/components/commit-drawer.tsx`) - right-side drawer for save
- `PageDraftRenderer` (`app/components/page-draft-renderer.tsx`) - preview content
- `PitchPreview` (`app/components/pitch-preview.tsx`) - preview display
- `PreviewAccordion` (`app/components/preview-accordion.tsx`) - legacy format
- `Toast` (`app/components/toast.tsx`) - notifications

**Navigation:**
- `router.push('/artifacts/new')` from homepage
- `router.push('/artifacts/new?threads=...&prompt=...')` from suggestion cards
- Full page swap (no transitions)

**Current Flow:**
1. Page loads → shows thread selection UI (if no preselected threads)
2. `showThreadModal` state controls `ThreadSelectorModal` (full-screen overlay)
3. User selects threads → clicks "Generate Preview"
4. Preview generates → replaces selection UI with preview
5. User clicks "Save" → opens `CommitDrawer` (right-side drawer)
6. After save → `router.push('/artifacts/${id}')` (full page swap)

---

### 3. Thread Selection ("Choose threads")
**Component:** `ThreadSelectorModal`  
**File:** `app/components/thread-selector-modal.tsx`  
**Type:** Full-screen modal overlay (centered, max-w-2xl)  
**State:** Controlled by `showThreadModal` in `app/artifacts/new/page.tsx`

**Current Behavior:**
- Fixed overlay with backdrop (`bg-black/50`)
- Centered modal dialog
- Blocks body scroll when open
- Closes on backdrop click or X button

---

### 4. Generate Preview Screen
**Location:** Same page as Create Page (`app/artifacts/new/page.tsx`)  
**State:** Controlled by `hasPreview` (derived from `pageDraft`, `blocks`, `proposals`)

**Current Behavior:**
- When preview generates, entire UI swaps from selection → preview
- No transition animation
- Preview shows inline on same page
- "Revise Preview" section appears below preview

---

### 5. Preview Page Screen (Draft)
**Route:** `/artifacts/[artifactId]`  
**File:** `app/artifacts/[artifactId]/page.tsx`  
**Layout:** `app/artifacts/layout.tsx` (provides sidebar)  
**Components:**
- `PageDraftRenderer` - renders pageDraft format
- `BlocksRenderer` - renders legacy blocks format
- `MarkdownRenderer` - renders legacy markdown format
- `SourcesPanel` - shows source threads/messages

**Navigation:**
- `router.push('/artifacts/${id}')` after save
- Full page swap (no transitions)

**Current Behavior:**
- Full page view of saved artifact
- No draft mode indicator
- No revision UI (revision happens in `/artifacts/new` with `temp` artifactId)

---

### 6. Settings Screen
**Route:** `/settings`  
**File:** `app/settings/page.tsx`  
**No Layout:** Standalone page (no sidebar)  
**Components:**
- Reset confirmation modal (inline in page)

**Navigation:**
- `router.push('/settings')` from homepage link
- `router.push('/')` after reset
- Full page swap (no transitions)

---

## Current UI State Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    HOMEPAGE (/)
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Dashboard: Bundles, Pages, Actions                │   │
│  │  [New Chat] [Create Page] [Settings Link]          │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
         │                    │                    │
         │                    │                    │
    router.push         router.push          router.push
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌──────────────┐
│ THREAD VIEW     │  │ CREATE PAGE     │  │ SETTINGS     │
│ /threads/[id]   │  │ /artifacts/new  │  │ /settings     │
│                 │  │                 │  │              │
│ ┌─────────────┐ │  │ ┌─────────────┐ │  │ ┌──────────┐ │
│ │   SIDEBAR   │ │  │ │   SIDEBAR   │ │  │ │ Reset    │ │
│ │ (layout)   │ │  │ │ (layout)   │ │  │ │ Modal    │ │
│ └─────────────┘ │  │ └─────────────┘ │  │ └──────────┘ │
│                 │  │                 │  │              │
│ ┌─────────────┐ │  │ ┌─────────────┐ │  └──────────────┘
│ │   CANVAS   │ │  │ │   CANVAS   │ │
│ │  (Chat)    │ │  │ │            │ │
│ │            │ │  │ │ Step 1:    │ │
│ │ Messages   │ │  │ │ Thread     │ │
│ │ Input      │ │  │ │ Selection  │ │
│ └─────────────┘ │  │ │            │ │
│                 │  │ │ [Modal]    │ │
│                 │  │ │            │ │
│                 │  │ │ Step 2:    │ │
│                 │  │ │ Preview    │ │
│                 │  │ │            │ │
│                 │  │ │ Step 3:    │ │
│                 │  │ │ Commit     │ │
│                 │  │ │ [Drawer]   │ │
│                 │  │ └─────────────┘ │
│                 │  └─────────────────┘
│                 │         │
│                 │         │ router.push
│                 │         ▼
│                 │  ┌─────────────────┐
│                 │  │ ARTIFACT VIEW   │
│                 │  │ /artifacts/[id] │
│                 │  │                 │
│                 │  │ ┌─────────────┐ │
│                 │  │ │   SIDEBAR   │ │
│                 │  │ │ (layout)   │ │
│                 │  │ └─────────────┘ │
│                 │  │                 │
│                 │  │ ┌─────────────┐ │
│                 │  │ │   CANVAS   │ │
│                 │  │ │  (Page)    │ │
│                 │  │ │            │ │
│                 │  │ │ Content    │ │
│                 │  │ │ Sources    │ │
│                 │  │ └─────────────┘ │
│                 │  └─────────────────┘
│                 │
└─────────────────┘
```

## Current Navigation Mechanics

### Routes (Next.js App Router)
- `/` - Homepage (dashboard)
- `/threads/[threadId]` - Thread view
- `/artifacts/new` - Create page flow
- `/artifacts/[artifactId]` - Saved artifact view
- `/settings` - Settings page

### Navigation Methods
- `router.push()` - Full page navigation (hard swap)
- `router.replace()` - Replace current history entry
- `Link` components - Client-side navigation (still full swap)
- No transitions or animations between routes

### State Management
- React `useState` for local component state
- URL search params (`useSearchParams`) for thread/prompt preselection
- No global state management (Redux/Zustand)
- Sidebar state managed in layout components

### Modal/Drawer System
- **ThreadSelectorModal**: Full-screen centered modal (z-50)
- **CommitDrawer**: Right-side drawer (fixed, full-height, max-w-md)
- Both use backdrop overlay (`bg-black/50`)
- Both block body scroll when open
- No animation/transition on open/close

## Key Observations

1. **Hard Page Swaps**: Every navigation is a full page swap with no transitions
2. **Modal vs Drawer**: Thread selection uses modal, commit uses drawer (inconsistent)
3. **No Canvas Continuity**: Create Page flow feels like separate app
4. **Preview Not Draft Mode**: Preview is just content display, no draft indicator
5. **Sidebar Always Present**: Layouts provide sidebar, but no shared canvas shell
6. **Settings Standalone**: Settings has no sidebar (different pattern)

## Next Steps (PHASE 1)

1. Create shared motion system (CSS transitions or framer-motion)
2. Create `CanvasShell` component for consistent center area
3. Create `Drawer` component (right-side slide-in)
4. Create `DraftBar` component (top status bar)
5. Create button state primitives (idle/loading/success)
