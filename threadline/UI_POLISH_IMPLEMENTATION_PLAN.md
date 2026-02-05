# UI Polish Implementation Plan

**Date:** 2026-01-30  
**Goal:** Revolutionize UI polish without changing backend logic, storage, or business logic

## Current UI Composition Summary

### Key Files Analysis

**1. `app/threads/[threadId]/page.tsx`**
- Full page component with chat interface
- Uses `PromptInput` component
- Has sidebar from layout
- No transitions on mount/unmount
- Scroll management for messages

**2. `app/threads/layout.tsx`**
- Provides sidebar (threads + pages lists)
- Search functionality
- Keyboard shortcuts
- No transitions between route changes

**3. `app/artifacts/new/page.tsx`**
- Complex multi-step flow (select → preview → commit)
- Uses `ThreadSelectorModal` (full-screen modal)
- Uses `CommitDrawer` (right-side drawer)
- State-driven UI swaps (no animations)
- Preview generation replaces entire UI section

**4. `app/artifacts/layout.tsx`**
- Similar sidebar to threads layout
- Used for artifact routes

**5. `app/artifacts/[artifactId]/page.tsx`**
- Full page view of saved artifact
- No draft mode indicator
- Static content display

**6. `app/settings/page.tsx`**
- Standalone page (no sidebar)
- Reset modal inline
- Simple structure

**7. `app/components/thread-selector-modal.tsx`**
- Full-screen centered modal
- Backdrop overlay
- Blocks body scroll
- No animations

**8. `app/components/commit-drawer.tsx`**
- Right-side drawer (fixed, full-height)
- Backdrop overlay
- Blocks body scroll
- No animations

**9. `app/components/prompt-input.tsx`**
- Textarea with send button
- Drag-drop for pages
- Enter-to-send
- Basic focus states

**10. `app/components/toast.tsx`**
- Fixed top-right position
- Basic slide-in animation (Tailwind animate-in)
- Auto-dismiss

## Implementation Plan

### PHASE 1: Shared Shell + Transitions

**Files to Create:**
- `app/components/ui/canvas-shell.tsx` - Shared canvas container
- `app/components/ui/motion-wrapper.tsx` - Route transition wrapper
- `app/lib/motion.ts` - Motion constants (durations, easings)

**Files to Modify:**
- `app/threads/layout.tsx` - Wrap children with CanvasShell + MotionWrapper
- `app/artifacts/layout.tsx` - Wrap children with CanvasShell + MotionWrapper
- `app/page.tsx` - Wrap content with MotionWrapper
- `app/settings/page.tsx` - Wrap content with MotionWrapper

**Changes:**
1. Create `CanvasShell` component that provides consistent max-width, padding, background
2. Create `MotionWrapper` that animates opacity + slight y-translate on route changes
3. Use CSS transitions (no framer-motion initially) for simple fade/slide
4. Ensure scroll positions preserved during transitions

---

### PHASE 2: Unify Modal/Drawer System

**Files to Create:**
- `app/components/ui/app-drawer.tsx` - Unified drawer component
- `app/components/ui/app-modal.tsx` - Unified modal component
- `app/hooks/use-focus-trap.ts` - Focus trap hook
- `app/hooks/use-escape-key.ts` - ESC key handler hook

**Files to Modify:**
- `app/components/thread-selector-modal.tsx` - Replace with AppDrawer or AppModal
- `app/components/commit-drawer.tsx` - Replace with AppDrawer
- `app/settings/page.tsx` - Use AppModal for reset confirmation

**Changes:**
1. Create `AppDrawer` with slide-in animation (right-side)
2. Create `AppModal` with fade + scale animation (center)
3. Both support backdrop, ESC close, focus trap
4. Consistent scroll locking
5. Smooth open/close animations (150ms ease-out)

---

### PHASE 3: Create Page Flow as Guided Stepper

**Files to Create:**
- `app/components/ui/draft-bar.tsx` - Draft status bar
- `app/components/ui/stepper-header.tsx` - Step indicator component
- `app/components/ui/skeleton-preview.tsx` - Loading skeleton for preview

**Files to Modify:**
- `app/artifacts/new/page.tsx` - Refactor to stepper flow
  - Add stepper header
  - Animate step transitions (crossfade)
  - Add DraftBar when preview exists
  - Replace hard swaps with animated transitions
  - Add skeleton states during generation

**Changes:**
1. Add persistent header with step indicator (1/4, 2/4, etc.)
2. Animate transitions between steps (fade + slight slide)
3. Preview expands into place (height animation)
4. Generating state shows skeleton blocks
5. DraftBar appears at top when preview exists ("Draft • Not saved")

---

### PHASE 4: Microinteractions + Button States

**Files to Create:**
- `app/components/ui/button.tsx` - Standardized button component
- `app/components/ui/loading-spinner.tsx` - Consistent spinner

**Files to Modify:**
- `app/components/prompt-input.tsx` - Use Button component
- All button usages across app - Replace with Button component
- `app/components/toast.tsx` - Improve positioning (bottom-right)

**Changes:**
1. Create Button variants (primary, secondary, ghost, destructive)
2. Add loading state (spinner + label change)
3. Add success state (brief checkmark)
4. Standardize hover/focus/active states
5. Move Toast to bottom-right corner

---

### PHASE 5: Sidebar Polish

**Files to Modify:**
- `app/threads/layout.tsx` - Improve sidebar styling
- `app/artifacts/layout.tsx` - Improve sidebar styling

**Changes:**
1. Better typography scale
2. Clearer active state indicators
3. Softer hover states
4. Better empty states
5. Optional: collapsible sidebar (low priority)

---

### PHASE 6: Settings Clear All Data

**Files to Modify:**
- `app/settings/page.tsx` - Improve reset UX
- `app/api/settings/reset/route.ts` - Already exists, verify it works

**Changes:**
1. Use AppModal for reset confirmation
2. Improve confirmation copy ("Type DELETE to confirm")
3. Show what will be deleted
4. Add loading state during reset
5. Redirect to / with clean state after reset

---

## File-by-File Checklist

### New Components (app/components/ui/)
- [ ] `canvas-shell.tsx` - Shared canvas container
- [ ] `motion-wrapper.tsx` - Route transition wrapper
- [ ] `app-drawer.tsx` - Unified drawer component
- [ ] `app-modal.tsx` - Unified modal component
- [ ] `draft-bar.tsx` - Draft status bar
- [ ] `stepper-header.tsx` - Step indicator
- [ ] `skeleton-preview.tsx` - Preview loading skeleton
- [ ] `button.tsx` - Standardized button
- [ ] `loading-spinner.tsx` - Consistent spinner

### New Hooks (app/hooks/)
- [ ] `use-focus-trap.ts` - Focus trap hook
- [ ] `use-escape-key.ts` - ESC key handler

### New Utilities (app/lib/)
- [ ] `motion.ts` - Motion constants

### Modified Pages
- [ ] `app/page.tsx` - Add MotionWrapper
- [ ] `app/threads/[threadId]/page.tsx` - Use CanvasShell (via layout)
- [ ] `app/artifacts/new/page.tsx` - Refactor to stepper + animations
- [ ] `app/artifacts/[artifactId]/page.tsx` - Use CanvasShell (via layout)
- [ ] `app/settings/page.tsx` - Add MotionWrapper, use AppModal

### Modified Layouts
- [ ] `app/threads/layout.tsx` - Add CanvasShell + MotionWrapper, polish sidebar
- [ ] `app/artifacts/layout.tsx` - Add CanvasShell + MotionWrapper, polish sidebar

### Modified Components
- [ ] `app/components/thread-selector-modal.tsx` - Replace with AppDrawer
- [ ] `app/components/commit-drawer.tsx` - Replace with AppDrawer
- [ ] `app/components/prompt-input.tsx` - Use Button component
- [ ] `app/components/toast.tsx` - Move to bottom-right, improve animation

---

## Dependencies

**Decision:** Use CSS transitions + React state for most animations (zero new deps)

**Optional:** If complex route transitions need more control, add `framer-motion` (lightweight, ~50KB gzipped)
- Only if CSS transitions prove insufficient
- Will be isolated to `motion-wrapper.tsx`

---

## Testing Checklist

After each phase, verify:
1. ✅ Navigation between routes feels animated
2. ✅ Create Page flow feels continuous
3. ✅ Modal/drawer animations work smoothly
4. ✅ Loading states show skeletons (no dead air)
5. ✅ All existing flows still work:
   - New chat → send messages
   - Create page → select threads → generate preview → revise → save
   - View saved page → return to chat
   - Settings → reset data

---

## Implementation Order

1. **PHASE 1** - Shared Shell + Transitions (foundation)
2. **PHASE 2** - Unify Modal/Drawer (primitives)
3. **PHASE 3** - Create Page Stepper (biggest UX win)
4. **PHASE 4** - Button States (polish)
5. **PHASE 5** - Sidebar Polish (visual)
6. **PHASE 6** - Settings Reset (already mostly done)

---

## Motion Tokens

```typescript
// app/lib/motion.ts
export const MOTION = {
  duration: {
    fast: 120,      // ms
    normal: 150,    // ms
    slow: 200,      // ms
  },
  easing: {
    easeOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
  translate: {
    drawer: 'translateX(100%)',  // Slide in from right
    modal: 'scale(0.95)',        // Scale up from center
  },
};
```

---

## Next Steps

1. Start with PHASE 1 (foundation)
2. Test route transitions work
3. Move to PHASE 2 (primitives)
4. Test modal/drawer consistency
5. Continue through phases incrementally
