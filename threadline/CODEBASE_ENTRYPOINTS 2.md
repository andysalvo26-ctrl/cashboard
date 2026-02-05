# CODEBASE_ENTRYPOINTS.md

How the system boots. Where execution starts and how the app initializes.

## Next.js Entry Points

### Root Layout (`app/layout.tsx`)

**File**: `app/layout.tsx`

**What it does**: Root HTML wrapper. Defines `<html>` and `<body>` tags, includes global CSS.

**Exports**:
- `metadata`: `{ title: "Threadline", description: "Cross-thread synthesis workspace" }`
- `RootLayout`: React component that wraps all pages

**Key behavior**: No server-side data fetching. Pure layout wrapper.

**If the app doesn't load, check here first**: 
- Verify `app/globals.css` exists (imported but not checked)
- Verify Next.js can resolve `app/layout.tsx` as root layout

### Homepage Route (`app/page.tsx`)

**File**: `app/page.tsx`

**What it does**: Dashboard/homepage. Client component that loads thread bundles and pages on mount.

**Route**: `/` (root)

**Exports**: `HomePage` (default export, client component)

**Initialization flow**:
1. Component mounts → `useEffect` runs
2. Fetches `/api/thread-bundles` and `/api/artifacts` in parallel
3. Sets loading state to false
4. Renders dashboard with skeleton → content

**Key dependencies**:
- `useRouter` from `next/navigation` (for navigation)
- `PromptInput` component (for input bar)
- `useKeyboardShortcuts` hook (for Cmd+K, Cmd+N, etc.)

**If homepage doesn't load**:
- Check browser console for fetch errors
- Verify `/api/thread-bundles` and `/api/artifacts` routes exist
- Check if `threads.json` and `artifacts.json` files exist (or are readable)

### App Redirect Route (`app/app/page.tsx`)

**File**: `app/app/page.tsx`

**What it does**: Redirects `/app` to `/` (homepage).

**Route**: `/app`

**Exports**: `AppRedirect` (default export, client component)

**Behavior**: 
- Uses `useEffect` to call `router.replace('/')` on mount
- Shows "Redirecting..." message during redirect

**Why exists**: Legacy route. Previously was dashboard, now redirects to homepage.

**If redirect loops**:
- Check `app/page.tsx` doesn't redirect back to `/app`
- Verify `router.replace` is used (not `router.push`)

## Next.js Configuration

### Config File (`next.config.ts`)

**File**: `next.config.ts`

**What it does**: Sets Turbopack root to `threadline/` directory.

**Key setting**:
```typescript
turbopack: {
  root: path.resolve(__dirname),
}
```

**Why**: Prevents Next.js from inferring wrong workspace root in monorepo.

**If build fails**:
- Verify `next.config.ts` exists and exports valid config
- Check `path.resolve(__dirname)` resolves to `threadline/` directory
- Verify running from `threadline/` directory (not repo root)

## Global CSS

### Styles (`app/globals.css`)

**File**: `app/globals.css`

**What it does**: Global styles (imported by `app/layout.tsx`).

**If styles don't load**:
- Verify `app/globals.css` exists
- Check Tailwind directives are present (`@tailwind base`, etc.)
- Verify PostCSS config exists in `threadline/` directory

## Environment Variables

### Env Module (`lib/env.ts`)

**File**: `lib/env.ts`

**What it does**: Reads and validates environment variables.

**Exports**:
- `OPENAI_API_KEY`: Optional, enables LLM features
- `OPENAI_CHAT_MODEL`: Default `'gpt-4o-mini'`
- `OPENAI_PAGE_MODEL`: Default `'gpt-4o-mini'`

**Initialization**: Logs env summary in dev mode (if `NODE_ENV === 'development'`).

**If LLM features don't work**:
- Check `.env.local` exists in `threadline/` directory
- Verify `OPENAI_API_KEY` is set (if LLM features needed)
- Check console logs for env summary on startup

## File System Roots

### Working Directory

**Location**: `process.cwd()` (typically `threadline/` when running `npm run dev`)

**Files read from here**:
- `threads.json`
- `messages.json`
- `artifacts.json`
- `artifact_items.json` (legacy)

**If files not found**:
- Verify running from `threadline/` directory
- Check `playwright.config.ts` sets `cwd` correctly for webServer
- Verify files exist or are created on first write

## API Route Entry Points

### Thread Routes

**Base**: `app/api/threads/`

**Routes**:
- `GET /api/threads` → `app/api/threads/route.ts` → `GET` handler
- `POST /api/threads` → `app/api/threads/route.ts` → `POST` handler
- `GET /api/threads/[threadId]` → `app/api/threads/[threadId]/route.ts` → `GET` handler
- `PATCH /api/threads/[threadId]` → `app/api/threads/[threadId]/route.ts` → `PATCH` handler
- `GET /api/threads/[threadId]/messages` → `app/api/threads/[threadId]/messages/route.ts` → `GET` handler
- `POST /api/threads/[threadId]/messages` → `app/api/threads/[threadId]/messages/route.ts` → `POST` handler
- `POST /api/threads/[threadId]/messages/stream` → `app/api/threads/[threadId]/messages/stream/route.ts` → `POST` handler

### Artifact Routes

**Base**: `app/api/artifacts/`

**Routes**:
- `GET /api/artifacts` → `app/api/artifacts/route.ts` → `GET` handler
- `POST /api/artifacts` → `app/api/artifacts/route.ts` → `POST` handler
- `GET /api/artifacts/[artifactId]` → `app/api/artifacts/[artifactId]/route.ts` → `GET` handler
- `POST /api/artifacts/preview` → `app/api/artifacts/preview/route.ts` → `POST` handler

**If API routes don't work**:
- Verify route files exist in `app/api/` directory
- Check route handlers export correct HTTP methods (`GET`, `POST`, etc.)
- Verify `runtime = 'nodejs'` is set (if needed for file system access)

## Boot Sequence

1. **Next.js starts** → Reads `next.config.ts` → Sets Turbopack root
2. **Request arrives** → Next.js matches route → Loads layout + page components
3. **Layout renders** → `app/layout.tsx` wraps children → Includes global CSS
4. **Page renders** → Client component mounts → `useEffect` runs → Fetches data
5. **API routes** → Server-side handlers → Read/write JSON files → Return responses

**If boot fails**:
- Check Node.js version (requires Node 20+)
- Verify `npm install` completed successfully
- Check `package.json` scripts point to correct directories
- Verify port 3000 is available (or check which port Next.js chose)
