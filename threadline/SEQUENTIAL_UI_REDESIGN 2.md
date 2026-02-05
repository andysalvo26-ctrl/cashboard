# Sequential UI Redesign: Focused Page Creation

## Problem
The Page creation UI showed too many elements simultaneously (suggestions, prompt input, preview), splitting user attention and making it feel like browsing output rather than making a decision.

## Solution
Redesigned the flow to be **sequential and focused** - only one primary element dominates at a time, with smooth transitions between phases.

---

## Phase 1: Selection & Suggestions (Before Preview)

**What's visible:**
- Thread selection (prominent, full-width)
- Suggestions (dominant when visible, full-width cards)
- Prompt input (collapsible, minimal)

**Behavior:**
- Suggestions fade out smoothly when generation begins (`opacity-0 max-h-0`)
- Prompt input collapses when generating
- Focus is on selecting threads and choosing a prompt

**Design:**
- Centered, max-width-3xl layout
- Generous spacing (py-8)
- Suggestions are full-width clickable cards, not chips
- Prompt input hidden in `<details>` by default

---

## Phase 2: Preview (After Generation)

**What's visible:**
- Preview content dominates full screen
- Minimal header (smaller, py-2 instead of py-4)
- Minimal controls (Pitch/Draft toggle, Regenerate button)
- Prominent "Accept & Create Page" button in footer

**Behavior:**
- Preview appears with fade-in animation
- Loading overlay with spinner when regenerating
- Preview content dims slightly during regeneration
- Footer only appears when preview exists

**Design:**
- Full-width preview container
- Document-like typography (text-4xl title, text-lg one-liner)
- Max-width-3xl centered content
- Generous padding (px-8 py-12)
- White/dark background for contrast

---

## Key Transitions

1. **Suggestions → Preview:**
   - Suggestions fade out (`opacity-0`, `max-h-0`, `duration-500`)
   - Preview fades in (`animate-in fade-in duration-500`)
   - Header shrinks (`py-4` → `py-2`, `text-xl` → `text-base`)

2. **Generating State:**
   - Loading overlay with backdrop blur
   - Preview content dims (`opacity-0.3`)
   - Subtle translate animation (`translateY(10px)`)

3. **Footer Appearance:**
   - Only renders when `hasPreview` is true
   - Shadow-lg for elevation
   - Button has hover scale effect (`hover:scale-105`)

---

## Mental Model Shift

**Before:** "I'm editing a document with checkboxes and toggles"

**After:** "I'm deciding whether to accept this memory"

The preview feels like a **proposal to accept**, not a document to edit. The "Accept & Create Page" button reinforces this mental model.

---

## Technical Implementation

- Conditional rendering based on `hasPreview` state
- CSS transitions (`transition-all duration-500 ease-in-out`)
- Opacity and max-height animations for smooth collapse
- Loading state overlay with backdrop blur
- Transform animations for subtle movement

---

## Files Modified

- `app/artifacts/new/page.tsx` - Main sequential flow
- `app/components/pitch-preview.tsx` - Larger typography for document feel

---

## Result

The flow now feels like:
1. **Select** threads (focused)
2. **Choose** a prompt (suggestions dominate)
3. **Review** the preview (full-screen document)
4. **Accept** the memory (decisive action)

Each phase has clear focus, smooth transitions, and feels like a Google Docs/NotebookLM moment rather than a typical AI app wizard.
