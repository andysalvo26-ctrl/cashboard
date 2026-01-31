# UI Surfaces

## Dashboard

Shows recent chats as scrollable cards. Displays 3–5 conservative suggestions. Suggestions never assert connections, only invite exploration. May optionally include a visible topic label (chip) only when helpful. User can click a suggestion to enter Page creation flow.

## Chat Interface

Feels like ChatGPT. User can freely start chats, upload files, and talk to the LLM. Prompt box always available. Optionally shows attached Pages as small chips or badges. Users can remove context Pages at any time. No assistant personality, no name, no branding — just a thinking partner.

## Page Creation UI

Launched from dashboard or manually from thread view. Shows selected thread cards with summary and metadata (e.g., timestamp). User can deselect or add threads. Prompt box for framing the Page. "Generate Preview" button runs the LLM call.

## Page Preview + Revise

Shows draft Page in markdown. Prompt box remains visible for iterative revision. System does not finalize output until user confirms. "Save Page" is explicit — user chooses when it's done.

## Page View + Reuse

Saved Pages are shown in a scrollable list or library. User can read them in full. Drag or attach to new/existing chats. System treats attached Page as context only — not as instruction.

## Design Principles

- Every UI surface must preserve authorship
- Prompts and system suggestions have equal visual weight
- UI should never feel "smart" or opinionated
- No tabs, panels, or dashboards beyond what's necessary
