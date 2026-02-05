# Robot Test Suite

Automated browser-driven test that simulates real user flows and generates UX reports.

## Setup

1. **Navigate to the threadline directory:**
```bash
cd threadline
```

2. Install Playwright (if not already installed):
```bash
npm install --save-dev @playwright/test
npm run robot:install
```

3. The dev server will start automatically when running the robot test (via Playwright's webServer config).

## Running the Robot Test

**From the threadline directory:**
```bash
npm run robot:run
```

**From the repo root:**
```bash
npm run robot:run
```
(This will automatically cd into threadline and run the test)

### Available Scripts

- `npm run robot:install` - Install Playwright browsers
- `npm run robot:test` - Run the Playwright test only
- `npm run robot:report` - Generate report from latest test data
- `npm run robot:run` - Run test + generate report (full flow)

## Troubleshooting

**If you see "Missing script: robot:run":**
- You are in the wrong directory or the wrong package.json
- Run `npm run` and ensure `robot:*` scripts exist
- If running from repo root, ensure you're in `/Users/andysalvo_1/Documents/GitHub/cashboard`
- If running from app directory, ensure you're in `/Users/andysalvo_1/Documents/GitHub/cashboard/threadline`
- The correct package.json is at `threadline/package.json`
- **Guardrail:** The root `package.json` delegates to `threadline/package.json` via `cd threadline && npm run ...`
- If scripts are missing, check that both package.json files have the robot scripts defined

This will:
1. Launch a browser and simulate user interactions
2. Capture chat transcripts, model preset changes, page creation flows
3. Generate a markdown report in `reports/robot-run-*.md`

## What It Tests

### A) Basic Chat Flow
- Creates a new chat thread
- Sends messages and waits for assistant responses
- Captures full transcript

### B) Model Preset Flow
- Switches between Fast/Balanced/Deep presets
- Verifies preset changes persist
- Tests chat generation with different presets

### C) Page Creation Flow
- Navigates to page creation UI
- Captures page creation behavior

### D) Page Attachment
- Checks if attach page functionality is available
- Tests attaching pages to threads

### E) Clear Conversation
- Tests clearing conversation history
- Verifies behavior after clear

## Report Structure

The generated report includes:
1. **Environment** - Base URL, presets used, routes hit, streaming status
2. **Transcript** - Full conversation history
3. **Page Creation** - Artifacts created during test
4. **Attach Behavior** - How page attachment works
5. **UX Notes** - Friction points and usability issues
6. **Bugs** - Any errors or anomalies detected
7. **Network Logs** - API calls made during test
8. **Suggested Next Blitz** - Top 5 improvements based on observations

## Test IDs Added

The following `data-testid` attributes were added to UI elements:
- `new-chat-button` - New chat button in sidebar
- `create-page-button` - Create page button on dashboard
- `message-input` - Message textarea
- `send-button` - Send message button
- `model-preset-button` - Model preset selector button
- `preset-fast`, `preset-balanced`, `preset-deep` - Preset options
- `streaming-indicator` - Streaming status indicator
- `stop-generating-button` - Stop generation button
- `clear-conversation-button` - Clear conversation button
- `attach-page-button` - Attach page button
- `message-user-*`, `message-assistant-*` - Message elements

## Files

- `tests/robot-run.spec.ts` - Playwright test suite
- `scripts/robot-report.mjs` - Report generator
- `playwright.config.ts` - Playwright configuration
- `reports/` - Generated reports (gitignored)

## Notes

- The test requires a running Next.js dev server
- OpenAI API key must be configured for chat generation to work
- Test uses deterministic timeouts and stable selectors
- Network requests are captured for analysis
- Screenshots are taken on failures
