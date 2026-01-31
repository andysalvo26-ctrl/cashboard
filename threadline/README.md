# Threadline

**Last Updated:** 2026-01-30

Cross-thread synthesis workspace combining ChatGPT-like chat with NotebookLM-style document creation.

## Quick Start

```bash
# Install dependencies
cd threadline
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your Stripe and OpenAI keys

# Run dev server (from threadline/ directory)
npm run dev
```

Visit `http://127.0.0.1:3000`

**Important:** Always run `npm run dev` from the `threadline/` directory. The dev server binds to `127.0.0.1:3000` (not `localhost:3000`).

## Documentation

See [`docs/`](./docs/) for comprehensive documentation:

- **[ARCHITECTURE_OVERVIEW.md](./docs/ARCHITECTURE_OVERVIEW.md)** - System architecture and design
- **[DATA_MODEL.md](./docs/DATA_MODEL.md)** - Data structures and storage
- **[ENV_AND_KEYS.md](./docs/ENV_AND_KEYS.md)** - Environment variables
- **[ROUTES_MAP.md](./docs/ROUTES_MAP.md)** - All API and UI routes
- **[FLOWS.md](./docs/FLOWS.md)** - Step-by-step user flows
- **[KNOWN_GAPS.md](./docs/KNOWN_GAPS.md)** - Known issues and gaps

## Environment Variables

**Required:**
- `STRIPE_SECRET_KEY` - Stripe secret key (must start with `sk_`)
- `STRIPE_PRICE_ID` - Stripe Price ID for subscription

**Optional:**
- `OPENAI_API_KEY` - OpenAI API key (required for LLM features)
- `OPENAI_CHAT_MODEL` - Chat model (default: `gpt-4o-mini`)
- `OPENAI_PAGE_MODEL` - Page generation model (default: `gpt-4o-mini`)
- `APP_URL` - Base URL for redirects (default: `http://localhost:3001`)

See [`docs/ENV_AND_KEYS.md`](./docs/ENV_AND_KEYS.md) for details.

## Testing

```bash
# Run E2E tests
npm run robot:run
```

See [`docs/KNOWN_GAPS.md`](./docs/KNOWN_GAPS.md) for testing coverage gaps.

## Important Notes

- **Monorepo structure:** This app lives in `/threadline` subdirectory. Always run commands from `threadline/` or use root `package.json` scripts that delegate.
- **Tailwind CSS:** Lives exclusively in `/threadline`. Do not run Next.js from repo root.
- **Session isolation:** Entitlement is session-isolated, but threads/messages/pages are shared (see [`docs/KNOWN_GAPS.md`](./docs/KNOWN_GAPS.md)).

## License

Private repository.
