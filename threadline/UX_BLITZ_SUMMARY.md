# UX Blitz: Google-Grade Improvements

## Problems Identified & Fixed

### 1. **Create Page felt like editing, not decision-making**
**Problem:** Preview showed checkboxes, toggles, "Include all" - users felt like they were editing a document, not making a confident decision.

**Fix:** 
- Removed all section toggles from `PitchPreview` component
- Made preview authoritative - all sections auto-selected
- Changed preview to read-only display (no checkboxes)
- Removed "Include all" toggle from footer
- Preview now shows: "X sections will be included" (informational, not editorial)

**Impact:** Users see a confident preview and commit, rather than feeling they need to curate.

---

### 2. **Thread selection modal broke flow**
**Problem:** Modal interrupted natural flow, felt like a separate step.

**Fix:**
- Replaced modal with inline thread selector
- Shows up to 8 threads as clickable pills
- "+X more" button for overflow (still opens modal)
- Thread selection feels integrated, not separate

**Impact:** Flow feels continuous, not like a wizard.

---

### 3. **Suggestions appeared too late**
**Problem:** Suggestions appeared after prompt input, but users had already committed to creating a page.

**Fix:**
- Moved suggestions ABOVE prompt input
- Suggestions appear immediately when threads are selected
- Clicking a suggestion auto-generates preview
- Prompt input label changes: "Refine the prompt (optional)" when threads selected

**Impact:** Suggestions help users understand what they're creating BEFORE they commit.

---

### 4. **No clear mental model of Pages**
**Problem:** Users didn't understand Pages as "authoritative context objects" vs summaries.

**Fix:**
- Added subtle copy: "This Page will be available as trusted context in future chats"
- Changed "Using context from:" → "Using trusted context:" in thread view
- Added "Trusted context for your chats" on Page view header

**Impact:** Reinforces Pages as stable working memory, not summaries.

---

### 5. **Preview step felt optional**
**Problem:** Users had to manually click "Generate" - preview felt like an extra step.

**Fix:**
- Auto-generate preview when threads selected + first suggestion available
- Removed requirement for prompt input before generating
- Generate button disabled only if no threads selected
- Preview appears automatically, feels like natural progression

**Impact:** Flow feels decisive - select threads → preview appears → commit.

---

## Design Principles Applied

1. **Precedence:** Most important action (Create Page) is most prominent
2. **Attention:** Removed editorial controls that distracted from decision
3. **Trust:** Preview is authoritative, not something to edit
4. **Quieter:** Removed unnecessary UI elements (toggles, checkboxes)
5. **Decisive:** Auto-generation makes flow feel confident, not exploratory

---

## Files Modified

- `app/artifacts/new/page.tsx` - Main create flow
- `app/components/pitch-preview.tsx` - Preview component (read-only)
- `app/artifacts/[artifactId]/page.tsx` - Page view (reinforcement copy)
- `app/threads/[threadId]/page.tsx` - Thread view (context label)

---

## Testing Notes

- All testids preserved for robot tests
- Auto-generation may need throttling if users select threads rapidly
- Inline thread selector works best with <10 threads (falls back to modal)
- Suggestions API should cache aggressively to avoid delays
