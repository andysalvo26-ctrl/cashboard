# Prompting Model

## Prompting Model — Key Rules

1. **Prompt is always available**
   - Every user-facing surface must include a prompt field when applicable
   - The system must never remove or block the ability to write a prompt

2. **Prompt does not dominate**
   - Prompts and system suggestions are visually and functionally equal
   - The UI must not default to "waiting for a prompt" — it invites, not demands

3. **Prompt is not an instruction**
   - The system treats prompts as thinking invitations, not commands
   - The LLM may interpret and extend, but never override user authorship

4. **Prompt + selection must be simultaneous**
   - On Page creation, user can select threads and write a prompt at the same time
   - This should feel as seamless as dropping files into a ChatGPT prompt box

5. **Prompt + revise is natural**
   - During Page preview, user can immediately revise with another prompt
   - No UI reset or new screen — just conversational refinement

6. **Prompts must be editable, optional, and reversible**
   - System never locks in a prompt unless user confirms
   - Generated outputs are always draft until saved

## Where Prompts Exist

- In chat (standard message box)
- On the dashboard (to manually create a Page)
- In Page creation (to frame intent with selected threads)
- In Page preview (to revise or rephrase before save)
- (Optional) in Page view, if user wants to evolve the Page further

## Prompts Must Never

- Trigger irreversible changes
- Imply automation without preview
- Be required to activate suggestions
- Pretend to "know" the user's intent

## Prompt-Suggestion Coexistence

Prompts and suggestions are different ways to start thinking. Suggestions propose threads to combine. Prompts propose what the user wants to explore or express. User can act on one, the other, or both simultaneously. The system never prefers one over the other.
