# Threadline Repository

This repository contains the Threadline application and legacy code.

## Quick Start

To run Threadline:

```bash
# Option 1: From repo root (delegates to threadline)
npm run dev

# Option 2: From threadline directory
cd threadline
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) in your browser.

## Important: Tailwind CSS Configuration

**Tailwind CSS lives in `/threadline` only.** All Tailwind/PostCSS config files and dependencies are in `/threadline`. The repo root does NOT contain Tailwind configuration. If you see "Can't resolve 'tailwindcss'" errors, ensure you're running Next.js from the `/threadline` directory or using the root-level scripts that delegate correctly.

## Environment Variables

Create `threadline/.env.local` with:

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PRICE_ID=price_...
APP_URL=http://localhost:3001
```

## Repository Structure

- `threadline/` - Active Threadline application (Slice 1)
- `legacy/` - Legacy code (cashboard, cashboard-v2, root-legacy)

## Documentation

See `threadline/README.md` for detailed setup and usage instructions.
