# Aggressive Simplification Pass

## Removed Elements

### 1. **Redundant Labels**
- ❌ "Select threads to synthesize" label → Removed (action is obvious from buttons)
- ❌ "Suggested prompts:" label → Removed (buttons are self-explanatory)
- ❌ "Preview • Nothing saved yet" text → Removed (preview speaks for itself)
- ❌ "Create a Page" heading in header → Removed (action is obvious from context)
- ❌ "Generating suggestions..." text → Removed (skeleton speaks for itself)
- ❌ "Generating your Page..." text → Removed (spinner is self-explanatory)
- ❌ "Or write your own prompt" summary → Removed (details element is self-explanatory)
- ❌ Footer status text ("X sections • Ready to save") → Removed (preview is visible)

### 2. **Secondary Buttons Competing with Main Action**
- ❌ **Regenerate button** → Removed (competes with "Create Page", user can select threads and regenerate if needed)
- ❌ **Pitch/Draft toggle** → Removed (confusing, Pitch mode is sufficient)
- ❌ **Sources button** in header → Removed (secondary action, can access via content if needed)
- ❌ **Generate button** inside details → Removed (suggestions auto-generate on click)

### 3. **UI Requiring Explanation**
- ❌ **Preview mode toggle** → Removed (Pitch/Draft distinction requires explanation)
- ❌ **Details element for prompt** → Simplified (only shown when no suggestions)
- ❌ **Empty state helper text** → Removed ("Select threads to synthesize into a Page")

### 4. **Competing Elements Resolved**
- ✅ **Suggestions vs Prompt Input**: Prompt input only shows when suggestions fail to load
- ✅ **Regenerate vs Create Page**: Regenerate removed, Create Page is single action
- ✅ **Pitch vs Draft**: Only Pitch mode remains (simpler, sufficient)

## What Remains

### Phase 1 (Before Preview):
- Thread selection buttons (no label)
- Suggestions (no label, auto-generate on click)
- Prompt input (only if suggestions fail)

### Phase 2 (After Preview):
- Preview content (full focus)
- Single "Create Page" button (no competing actions)

## Design Principles Applied

1. **Fewer choices**: Removed Pitch/Draft toggle, removed Regenerate
2. **Stronger defaults**: Pitch mode only, suggestions auto-generate
3. **No competing elements**: Single action (Create Page) when preview exists
4. **Self-explanatory**: Removed labels that state the obvious
5. **Boring and reliable**: No modes, no toggles, just the essential flow

## Files Modified

- `app/artifacts/new/page.tsx` - Aggressive simplification pass

## Result

The flow is now:
1. **Select threads** (no label, obvious)
2. **Click suggestion** (auto-generates, no "Generate" button needed)
3. **Review preview** (no controls, no modes)
4. **Create Page** (single action, no competition)

No explanation needed. No competing actions. Just the essential flow.
