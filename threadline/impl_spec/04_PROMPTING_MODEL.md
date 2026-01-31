# Prompting Model Implementation

## Rule 1: Prompt is Always Available

### Current Implementation Status
**Status:** ✅ Fully implemented

**Where Prompts Exist:**
1. **Chat interface:** `app/threads/[threadId]/page.tsx`
   - `PromptInput` component always visible at bottom
   - `data-testid="message-input"` for testing
   - Never removed or hidden

2. **Dashboard:** `app/page.tsx`
   - Fixed prompt input at bottom (`PromptInput` component)
   - Always available for starting new chat

3. **Page creation:** `app/artifacts/new/page.tsx`
   - `intent` state for user prompt
   - Prompt input field always visible (not hidden after preview)
   - Query param `prompt` pre-fills but remains editable

4. **Page preview:** `app/artifacts/new/page.tsx`
   - Prompt input remains visible after preview generation
   - User can change prompt and regenerate

5. **Page view:** `app/artifacts/[artifactId]/page.tsx`
   - No prompt input (read-only view)
   - MVP spec says "optional" — current implementation omits it

**Gap:** Page view doesn't have prompt input (MVP spec says optional, so acceptable)

## Rule 2: Prompt Does Not Dominate

### Current Implementation Status
**Status:** ⚠️ Partially implemented

**Visual Weight Analysis:**
- Prompt input is fixed at bottom (prominent position)
- Suggestions (bundles) are cards in scrollable area (may feel secondary)
- Suggested prompt chips are small buttons (less prominent)

**Required Changes:**
- Ensure bundle cards have sufficient visual weight (not buried)
- Consider making suggested prompts more integrated with prompt input
- Ensure prompt input doesn't feel like "the only way" to interact

## Rule 3: Prompt is Not an Instruction

### Current Implementation Status
**Status:** ✅ Implemented

**How Prompts Are Treated:**
- Chat: Prompt sent as user message, LLM interprets freely
- Page creation: Prompt (`intent`) passed to `generatePageDraft()` as guidance, not command
- System prompts in LLM calls frame prompts as "user wants" not "user commands"
- No prompt validation that enforces structure or format

**Implementation Details:**
- `lib/ai/openai.ts`: `generatePageDraft()` receives `userPrompt` as optional parameter
- System prompt says: "The user wants: ${userPrompt || 'a synthesis...'}"
- LLM can interpret and extend, but user content is always preserved (citations)

**Gap:** None

## Rule 4: Prompt + Selection Must Be Simultaneous

### Current Implementation Status
**Status:** ✅ Fully implemented

**Implementation:**
- `app/artifacts/new/page.tsx`: Thread selection (`selectedThreadIds`) and prompt (`intent`) are independent state
- User can select threads before or after writing prompt
- Both are visible simultaneously in UI
- "Generate Preview" button uses both when clicked

**Gap:** None

## Rule 5: Prompt + Revise is Natural

### Current Implementation Status
**Status:** ⚠️ Partially implemented

**Current Behavior:**
- Prompt input remains visible after preview
- User can change prompt and click "Generate Preview" again
- This regenerates entire preview (not incremental revision)

**Gaps:**
- No dedicated "Revise" button (uses same "Generate Preview" button)
- Regeneration replaces entire preview (doesn't feel like revision)
- No visual indication that this is a "revision" vs "new generation"

**Required Changes:**
- When preview exists, change button label to "Revise Preview"
- Use revision endpoint (`POST /api/artifacts/[artifactId]/revise`) instead of full regeneration
- Show revision as update to existing preview (preserve structure, update content)
- Add optional "Revert" button to restore previous preview

## Rule 6: Prompts Must Be Editable, Optional, and Reversible

### Current Implementation Status
**Status:** ✅ Fully implemented

**Editable:**
- All prompt inputs are `<textarea>` or `<input>` elements (editable)
- No readonly or disabled states (except when sending/loading)

**Optional:**
- Chat: Can send empty message if Pages attached (though current validation requires prompt or Pages)
- Page creation: Prompt (`intent`) is optional — can generate preview without it
- Dashboard: Prompt input is optional — can click buttons instead

**Reversible:**
- User can navigate away without saving
- No auto-save or auto-commit
- Preview is always draft until "Save Page" clicked

**Gap:** None

## Where Prompts Exist (Detailed)

### In Chat (Standard Message Box)
**File:** `app/components/prompt-input.tsx`
- Always visible at bottom of thread view
- Supports drag-and-drop Page attachment
- Enter key sends (Shift+Enter for newline)
- `onSend(prompt, attachedPageIds)` callback

### On Dashboard (To Manually Create Page)
**File:** `app/page.tsx`
- Fixed prompt input at bottom
- `handleSendPrompt()` creates thread with optional `attachedPageIds`
- Can also click "Create Page" button (no prompt required)

### In Page Creation (To Frame Intent)
**File:** `app/artifacts/new/page.tsx`
- `intent` state variable
- Text input field for prompt
- Query param `prompt` pre-fills on load
- Used by `generatePageDraft()` as guidance

### In Page Preview (To Revise)
**File:** `app/artifacts/new/page.tsx`
- Same prompt input as creation step
- Remains visible after preview generation
- Currently regenerates entire preview (should use revision endpoint)

### In Page View (Optional)
**File:** `app/artifacts/[artifactId]/page.tsx`
- **Not implemented** (MVP spec says optional)
- Could add prompt input to "evolve" Page further
- Would require revision endpoint and UI

## Prompts Must Never

### Trigger Irreversible Changes
**Status:** ✅ Implemented
- Prompts never auto-save or auto-commit
- User must explicitly click "Save Page" or "Send"
- No background jobs triggered by prompts

### Imply Automation Without Preview
**Status:** ✅ Implemented
- Page creation always shows preview before save
- No auto-generation of Pages
- Chat messages are immediate (user expects this)

### Be Required to Activate Suggestions
**Status:** ✅ Implemented
- Dashboard suggestions (bundles) are clickable without prompt
- User can click "Create Page" without prompt
- Suggestions don't require prompt to be useful

### Pretend to "Know" User's Intent
**Status:** ✅ Implemented
- No AI-generated labels or categories
- Suggestions are conservative (heuristic-based)
- System prompts frame prompts as "user wants" not "user intends"

## Prompt-Suggestion Coexistence

### Current Implementation
**Status:** ✅ Implemented

**How They Coexist:**
- Dashboard shows both: bundles (suggestions) and prompt input
- User can click bundle → auto-selects threads → can add prompt → generate
- User can write prompt → create thread → chat
- User can click "Create Page" → select threads manually → add prompt → generate
- No preference for one over the other

**Gaps:**
- Bundles don't have `defaultPrompt` field yet (see `02_CORE_LOOP.md`)
- When bundle clicked, prompt input doesn't auto-fill with `defaultPrompt`

**Required Changes:**
- Add `defaultPrompt` to bundle generation
- When bundle clicked, pre-fill prompt input with `defaultPrompt` (but keep editable)

## Implementation Checklist

- [x] Prompt always available in chat
- [x] Prompt always available on dashboard
- [x] Prompt always available in Page creation
- [x] Prompt remains visible in Page preview
- [x] Prompts are editable
- [x] Prompts are optional
- [x] Prompts are reversible (no auto-save)
- [x] Prompts don't trigger irreversible changes
- [x] Prompts don't imply automation without preview
- [x] Prompts not required for suggestions
- [x] Prompts and suggestions coexist
- [ ] Prompt input doesn't dominate UI
- [ ] Page revision feels natural (not full regeneration)
- [ ] Bundle `defaultPrompt` pre-fills prompt input
