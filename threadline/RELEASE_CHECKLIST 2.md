# Threadline Release Checklist

**Last Updated:** 2026-01-30

## Setup

### Prerequisites
- Node.js 18+ and npm
- (Optional) OpenAI API key for LLM features

### Installation
```bash
cd threadline
npm install
```

### Environment Variables
Create `.env.local` in the `threadline/` directory:

```bash
# Optional: OpenAI API key (required for LLM features)
OPENAI_API_KEY=sk-...

# Optional: Override default models
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_PAGE_MODEL=gpt-4o-mini
```

**Note:** All environment variables are optional. The app runs without `OPENAI_API_KEY`, but LLM features (chat, page generation) will be disabled.

### Run Dev Server
```bash
npm run dev
```

Visit `http://127.0.0.1:3000`

## Smoke Checks

1. **Homepage loads**
   - Navigate to `http://127.0.0.1:3000`
   - Should see dashboard with "New Chat" and "Create Page" buttons
   - If threads exist, should see suggestion cards

2. **Create thread and send message**
   - Click "New Chat"
   - Type a message and send
   - Should receive assistant reply (if `OPENAI_API_KEY` set) or see disabled state message

3. **Create page preview**
   - Click "Create Page" or a suggestion card
   - Select threads and generate preview
   - Should see structured page draft (if `OPENAI_API_KEY` set) or error message

4. **Thread summary generation**
   - Create a thread with 3+ messages
   - Wait 5-10 seconds
   - Check `threads.json` - thread should have `summary` field populated

5. **Page attachment to thread**
   - Create and save a Page
   - Open a thread, attach the Page
   - Send a message - assistant should reference Page content

## Known Limitations

- **Single-user mode only** - No authentication or multi-user support
- **File-based storage** - Data stored in JSON files (`threads.json`, `messages.json`, `artifacts.json`)
- **No search** - Threads and Pages cannot be searched (browse-only)
- **No export/import** - Pages cannot be exported or imported
- **Token limits** - Page preview generation truncates oldest threads if content exceeds 80% of context window (102,400 tokens)
- **No versioning** - Page revisions overwrite previous drafts (client-side revert only)
- **Background jobs** - Summary/embedding jobs run in-process (not persistent across restarts)

## Reset Local Data

To reset all local data (threads, messages, artifacts):

```bash
cd threadline
rm -f threads.json messages.json artifacts.json artifact_items.json
```

**Warning:** This permanently deletes all local data. There is no recovery.

To reset only specific data:
- **Threads:** `rm threads.json`
- **Messages:** `rm messages.json`
- **Artifacts (Pages):** `rm artifacts.json artifact_items.json`

## Troubleshooting

### Dev server won't start
- Check if port 3000 is in use: `lsof -i :3000`
- Kill existing process: `pkill -f "next dev"`
- Try explicit host/port: `npm run dev` (uses `-H 127.0.0.1 -p 3000`)

### LLM features not working
- Verify `OPENAI_API_KEY` is set in `.env.local`
- Check console logs for environment summary on startup
- Visit `/api/debug/env` (dev-only) to verify env vars

### Data corruption
- Corrupted JSON files are moved to `.corrupt.<timestamp>` automatically
- App falls back to empty data structures
- Check console logs for corruption warnings
