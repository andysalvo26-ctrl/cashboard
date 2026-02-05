# Dashboard Engine

## Inputs to the Suggestion Engine

- **Thread summaries** (precomputed)
- **Thread-level embeddings** (optional, used for similarity)
- **Last modified timestamps**
- **Recency of use**
- (Optional) light frequency scoring of terms across threads

Each thread has:
- ID
- Title (optional, if user names it)
- Summary (LLM-generated)
- Embedding vector (if available)
- Created + updated timestamps

## Suggestion Output Format

Each suggestion is a card with:
- `id`: unique
- `label`: short, human-readable title ("Startups + Study")
- `description`: longer, one-sentence framing of what user might do
- `defaultPrompt`: suggested Page prompt (editable)
- `preselectedThreadIds`: list of thread IDs included in this suggestion
- `topicChip`: optional visual label ("Homework")

Example:
> Label: "Startups + Study"  
> Description: "You've explored study strategies and startup ideas — want to link them?"  
> Prompt: "How can I build a business that helps students learn more effectively?"

## Suggestion Generation Rules

- Always 3–5 suggestions
- Rotate over time — do not show same ones every time
- Use a mix of:
  - topical proximity (embedding)
  - recency (last updated)
  - diversity of thread types
- Never assert what threads "mean"
- Never claim connections that aren't explicit in user content

## Topic Labels (Chips)

- Can appear on suggestion cards
- Optional and non-authoritative
- Only used when they aid orientation (e.g., "Homework", "Misc")
- Never shown globally
- Never fixed per thread

## Freshness + Rotation

- Recompute suggestions:
  - After new thread is added
  - After threads are updated
  - On each dashboard visit
- Shuffle display order, but avoid showing near-identical cards
