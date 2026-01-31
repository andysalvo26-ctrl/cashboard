# Core Loop

## Core Loop — Step-by-Step

The primary flow that drives Threadline's value:

1. **User has multiple chats (threads)** — each represents freeform thinking
2. **Dashboard surfaces 3–5 suggestions** based on summaries, embeddings, and recency
3. **User clicks a suggestion** or creates their own Page manually
4. **Threads are auto-selected** for the suggestion, but user can add/remove freely
5. **User adds an optional prompt** — framing intent for the Page
6. **System generates a Page preview** using the selected threads and prompt
7. **User can revise the Page** via follow-up prompt
8. **User explicitly saves the Page**
9. **Saved Page becomes a reusable object** — can be attached to new or existing chats as context

## Entry Points

- Starting a new chat from scratch
- Clicking a dashboard suggestion
- Manually selecting threads and prompting "Create Page"

## Exit Points

- User cancels Page creation at any stage
- User chooses not to save Page after preview
- User skips suggestions and continues chatting

## Failure States

- Preview generation fails (e.g., LLM timeout) → show retry UI
- Threads have no meaningful content → prompt user to explore more
- User prompt too vague → display editable error + example

## Notes

- The loop must feel smooth, non-intrusive, and promptable at every step
- The user is never forced to follow the loop — it's always opt-in
- The system never generates or saves Pages without explicit user action
