# Stable Page Redesign: Trusted Context, Not Generated Text

## Goal
Make Pages feel like **trusted, stable context** that users can confidently rely on days later, not temporary generated text.

---

## Changes Made

### 1. **Header: Emphasize Stability**

**Before:**
- "Trusted context for your chats" (subtle)
- "Created [date]"
- Actions: Export, Copy link, Start chat (equal weight)

**After:**
- **"Saved" badge** (green, checkmark) - visual confirmation of permanence
- **"Stable reference • Available as trusted context in your chats"** - explicit stability messaging
- **"Saved [date]"** instead of "Created" - reinforces permanence
- **Primary action: "Use in Chat"** (prominent, reuse-focused)
- Secondary actions: Link, Export (smaller, less prominent)

**Impact:** Users immediately see this is a saved, stable reference, not a draft.

---

### 2. **Sources: Secondary, Collapsed by Default**

**Before:**
- Sources panel visible by default
- "Sources" header (prominent)

**After:**
- **Collapsed by default** (`sourcesCollapsed = true`)
- **"Source Threads"** header (uppercase, muted, smaller)
- Sources shown as clickable link in header ("X sources")
- Panel background is subtle (`bg-zinc-50 dark:bg-zinc-950`)

**Impact:** Sources are available but don't compete with the Page content. The Page stands on its own.

---

### 3. **Content: Authoritative, Not Drafty**

**Before:**
- "Suggested Followups" section at bottom
- Citations prominent ("Sources:")
- Title duplicated in content

**After:**
- **Removed "Suggested Followups"** - implies draft status
- **Citations are subtle** ("Referenced from source 1, source 2 +X more")
- **No title duplication** - title only in header
- **One-liner is larger, less italic** - feels authoritative
- **More spacing** (`py-16` instead of `py-12`)

**Impact:** Content reads like a finished document, not a work-in-progress.

---

### 4. **Actions: Emphasize Reuse**

**Before:**
- "Start chat" (equal weight with other actions)
- Actions in horizontal row

**After:**
- **"Use in Chat"** is primary (large, prominent, top-right)
- **Secondary actions** (Link, Export) are smaller, below primary
- **Vertical layout** emphasizes hierarchy

**Impact:** Primary action is reuse, not editing or regeneration.

---

### 5. **Visual Cues: Stability Indicators**

**Added:**
- Green "✓ Saved" badge
- "Stable reference" text
- More generous spacing
- Document-like typography

**Removed:**
- Any language suggesting draft/temporary
- "Suggested Followups"
- Prominent source citations

**Impact:** Visual language reinforces permanence and trust.

---

## Mental Model Shift

**Before:** "This is generated content I can edit or regenerate"

**After:** "This is a saved reference I can trust and reuse"

---

## Files Modified

- `app/artifacts/[artifactId]/page.tsx` - Header, layout, sources default state
- `app/components/page-draft-renderer.tsx` - Removed followups, subtle citations
- `app/components/sources-panel.tsx` - More subtle header styling

---

## Result

Pages now feel like:
- **Stable references** (not drafts)
- **Trusted context** (not generated text)
- **Reusable assets** (not temporary outputs)

Users can confidently rely on a Page days later without feeling they need to verify or regenerate it.
