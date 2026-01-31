# Threadline Documentation Index

**Last Updated:** 2026-01-30

## What This Is

Threadline is a Next.js 16 application that combines ChatGPT-like chat functionality with NotebookLM-style document creation. Users can:

1. **Create chat threads** with an AI assistant (streaming responses)
2. **Synthesize multiple threads** into durable "Pages" (documents)
3. **Use Pages as explicit context** in new chat threads

The app enforces strict boundaries:
- **Preview ≠ Create:** Preview generation does NOT persist; only explicit commit persists
- **No Hidden Context:** Only explicitly attached Pages go into chat context
- **Session Isolation:** Entitlement is session-isolated, but threads/messages/pages are shared (security risk)

**Verified in code:** `app/app/page.tsx`, `app/artifacts/new/page.tsx`, `app/threads/[threadId]/page.tsx`, `lib/threads.ts` (no session filtering)

## Local Dev Setup

### Prerequisites
- Node.js 20+
- npm or yarn
- Stripe account (test mode)
- OpenAI API key (optional, but required for LLM features)

### Installation

```bash
# From repo root
cd threadline
npm install
```

### Environment Variables

Create `.env.local` in `threadline/` directory:

```bash
# Required
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PRICE_ID=price_...

# Optional (required for LLM features)
OPENAI_API_KEY=sk-...
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_PAGE_MODEL=gpt-4o-mini

# Optional
APP_URL=http://localhost:3001
```

**Verified in code:** `lib/env.ts` (lines 19-39)

### Running

```bash
# From repo root (delegates to threadline)
npm run dev

# Or from threadline directory
cd threadline
npm run dev
```

**Default port:** 3000 (Next.js default)

**Verified in code:** `package.json` (line 6), root `package.json` (delegation scripts)

### Dev Entitlement Bypass

For testing without Stripe checkout:

```bash
curl http://localhost:3000/api/debug/entitle
```

This grants dev entitlement (dev-only, returns 404 in production).

**Verified in code:** `app/api/debug/entitle/route.ts` (lines 12-46)

## How to Run Tests

### E2E Tests (Playwright)

```bash
# Install Playwright (first time only)
npm run robot:install

# Run E2E tests
npm run robot:test

# Run tests + generate report
npm run robot:run
```

**Test file:** `tests/robot-run.spec.ts`

**Report:** Generated in `reports/robot-run-*.md`

**Verified in code:** `package.json` (lines 10-13), `tests/robot-run.spec.ts`

### Unit/Integration Tests

**Status:** No unit or integration tests currently exist.

**Gap:** See `docs/KNOWN_GAPS.md` for testing gaps.

## Common Troubleshooting

### "Can't resolve 'tailwindcss'"
- **Cause:** Running Next.js from wrong directory (monorepo issue)
- **Fix:** Always run from `threadline/` directory or use root `package.json` scripts
- **Verified in code:** `next.config.ts` (lines 3-5), root `package.json` (delegation)

### "LLM disabled: set OPENAI_API_KEY"
- **Cause:** `OPENAI_API_KEY` not set in `.env.local`
- **Fix:** Add `OPENAI_API_KEY=sk-...` to `.env.local`
- **Verified in code:** `lib/ai/openai.ts` (lines 30-39)

### "400 invalid model ID"
- **Cause:** `OPENAI_CHAT_MODEL` or `OPENAI_PAGE_MODEL` set to unavailable model
- **Fix:** Use valid model ID (e.g., `gpt-4o-mini`) or let it fall back to default
- **Verified in code:** `lib/ai/openai.ts` (lines 120-155)

### "Missing script: robot:run"
- **Cause:** Running from wrong directory (monorepo issue)
- **Fix:** Run from `threadline/` directory or use root `package.json`
- **Verified in code:** `package.json` (lines 10-13)

### Preview doesn't generate
- **Cause:** `OPENAI_API_KEY` missing or invalid
- **Fix:** Check `.env.local` and verify API key is valid
- **Verified in code:** `app/api/artifacts/preview/route.ts` (lines 68-73)

### Threads/pages not showing
- **Cause:** Entitlement check failing
- **Fix:** Check `/api/entitlement` returns `hasEntitlement: true`, or use dev bypass
- **Verified in code:** `app/app/page.tsx` (lines 42-50), `app/api/entitlement/route.ts`

## Documentation Files

1. **[ARCHITECTURE_OVERVIEW.md](./ARCHITECTURE_OVERVIEW.md)** - System architecture, components, persistence, AI integration, security
2. **[DATA_MODEL.md](./DATA_MODEL.md)** - Data structures, storage, relationships, migrations
3. **[ENV_AND_KEYS.md](./ENV_AND_KEYS.md)** - Environment variables, validation, defaults, security
4. **[ROUTES_MAP.md](./ROUTES_MAP.md)** - All UI and API routes with auth, request/response shapes
5. **[FLOWS.md](./FLOWS.md)** - Step-by-step flows for major user actions
6. **[KNOWN_GAPS.md](./KNOWN_GAPS.md)** - Verified gaps, suspected gaps, quick wins, deeper refactors

## Top 10 Facts About Threadline

1. **File-based storage:** All data stored in JSON files (`threads.json`, `messages.json`, `artifacts.json`, `sessions.json`)
2. **No session isolation:** Threads/messages/pages are shared across all entitled users (security risk)
3. **Preview ≠ Create:** Preview generation does NOT persist; only explicit commit persists
4. **No hidden context:** Only explicitly attached Pages go into chat context
5. **Streaming support:** Chat responses stream via SSE (`/api/threads/[id]/messages/stream`)
6. **Model presets:** User-facing presets ("fast", "balanced", "deep") mapped to OpenAI models
7. **Auth inconsistency:** Thread/message routes don't check entitlement; artifact routes do
8. **No pagination:** All data loaded in full (performance risk with large datasets)
9. **No rate limiting:** API endpoints can be abused
10. **Strict invariants:** Thread sorting uses `lastActivityAt` (not `updatedAt`), renaming doesn't change position

**Verified in code:** All facts anchored in code references throughout documentation files
