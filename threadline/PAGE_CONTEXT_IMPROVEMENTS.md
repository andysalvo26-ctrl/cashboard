# Page Context Improvements: Explicit & Legible

## Goal
Make it obvious when the assistant is using Page context, treat Pages as authoritative, and make the intelligence legible and boring (like a reliable tool).

---

## Changes Made

### 1. **System Prompt: Explicit Rules**

**Before:**
```
Use the following context from attached Pages to inform your responses
```

**After:**
```
RULES:
1. Treat Page content as authoritative and accurate.
2. When answering, always state which Page(s) you are referencing. Example: "According to [Page Name], ..."
3. If user's question contradicts Page content, acknowledge the Page content first, then address the contradiction.
4. Be explicit and transparent - never imply knowledge without citing the Page.
```

**Impact:** Assistant is explicitly instructed to acknowledge Pages and treat them as authoritative.

---

### 2. **UI: Clear Page Context Indicators**

**Added to Assistant Messages:**
- **"Referencing:"** header (uppercase, bold) above message content
- Page titles as clickable badges
- Visible border separating context indicator from message content
- Only shown on assistant messages when Pages are attached

**Added Above Input:**
- **"Assistant will use:"** indicator with Page chips
- Background box to make it prominent
- Always visible when Pages are attached

**Added to Empty State:**
- Shows which Pages will be referenced when conversation starts

**Impact:** Users can see exactly which Pages the assistant is using, making the intelligence legible.

---

### 3. **System Context: Page Titles Included**

**Before:**
- System context just had Page content
- No explicit list of Page titles

**After:**
- System prompt includes: "The user has attached X Page(s) as trusted context: [Page Name 1], [Page Name 2]"
- Assistant knows which Pages exist and their names

**Impact:** Assistant can explicitly reference Page names in responses.

---

## Design Principles Applied

1. **Explicit over implicit:** Always show which Pages are being used
2. **Authoritative:** Pages are treated as trusted context, not suggestions
3. **Legible:** Users can see exactly what the assistant is referencing
4. **Boring:** No magic - clear, mechanical indicators
5. **Transparent:** Assistant must cite Pages when using their content

---

## Files Modified

- `app/api/threads/[threadId]/messages/stream/route.ts` - System prompt + Page titles
- `app/api/threads/[threadId]/messages/route.ts` - System prompt + Page titles
- `app/threads/[threadId]/page.tsx` - UI indicators on messages and input

---

## Result

When a Page is attached:
1. **UI shows** "Assistant will use: [Page Name]" above input
2. **Each assistant message** shows "Referencing: [Page Name]" badge
3. **Assistant explicitly** acknowledges Pages in responses ("According to [Page Name], ...")
4. **Pages are authoritative** - contradictions are handled explicitly
5. **No hidden magic** - everything is visible and legible

The system now behaves like a reliable tool that clearly shows its sources, not a clever assistant with hidden reasoning.
