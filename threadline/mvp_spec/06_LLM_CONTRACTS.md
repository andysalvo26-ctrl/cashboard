# LLM Contracts

## 1. Chat Completion (Normal Chat)

**Inputs:**
- System prompt (minimal, non-personified)
- Message history
- (Optional) attached Pages (rendered as markdown context)

**Outputs:**
- Assistant reply, in chat format

**Constraints:**
- Model must never invent connections or summarize Pages
- Pages are treated as reference, not instructions

**Failure Handling:**
- Retry or suggest user rephrase

## 2. Thread Summary Generation

**Inputs:**
- Full thread messages (user + assistant)
- Optional system instruction: "Summarize this thread for the user's own future reuse"

**Outputs:**
- 3–5 sentence plain-text summary
- Markdown safe
- No hallucinated topics or claims

**Constraints:**
- Must use user-authored content only
- Should hint at utility without guessing intent

**Failure Handling:**
- Fall back to "No summary available yet"

## 3. Page Preview Generation

**Inputs:**
- Selected thread summaries or message contents
- User's prompt
- (Optional) topic label (non-binding)

**Outputs:**
- Draft Page in markdown (structured, readable, but schema-free)

**Constraints:**
- Page must be usable as context
- Do not restate input threads
- No headings like "Summary of X"

**Failure Handling:**
- Display error, retain user input and thread selection

## 4. Page Revision

**Inputs:**
- Existing Page markdown
- User's follow-up prompt

**Outputs:**
- Modified Page (markdown)

**Constraints:**
- Must preserve prior structure unless told otherwise
- No destructive edits without user permission

**Failure Handling:**
- Revert option, clearly show diffs if possible
