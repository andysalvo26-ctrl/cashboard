# Environment Variables and Keys

**Last Updated:** 2026-01-30

## Required Environment Variables

### STRIPE_SECRET_KEY
- **Purpose:** Stripe secret key for server-side API calls
- **Format:** Must start with `sk_` (test or live)
- **Validation:** Validated at import time in `lib/env.ts`
- **Error if missing:** App throws error on startup
- **Server-only:** Never exposed to client
- **Verified in code:** `lib/env.ts` (lines 19-25), `lib/stripe.ts` (line 7)

### STRIPE_PRICE_ID
- **Purpose:** Stripe Price ID for subscription checkout
- **Format:** Stripe Price ID (e.g., `price_1234567890`)
- **Validation:** Validated at import time in `lib/env.ts`
- **Error if missing:** App throws error on startup
- **Server-only:** Never exposed to client
- **Verified in code:** `lib/env.ts` (lines 27-29), `app/api/checkout/route.ts` (line 18)

## Optional Environment Variables

### OPENAI_API_KEY
- **Purpose:** OpenAI API key for LLM features
- **Format:** OpenAI API key (e.g., `sk-...`)
- **Validation:** Checked at module load; client initialized if present
- **Behavior if missing:** LLM features disabled; throws error when used
- **Server-only:** Never exposed to client
- **Verified in code:** `lib/env.ts` (line 35), `lib/ai/openai.ts` (lines 20-28, 30-39)

### OPENAI_CHAT_MODEL
- **Purpose:** Default model for chat conversations
- **Default:** `"gpt-4o-mini"`
- **Format:** OpenAI model ID (e.g., `"gpt-4o"`, `"gpt-4o-mini"`)
- **Validation:** Validated against available models at runtime (with fallback)
- **Server-only:** Never exposed to client
- **Verified in code:** `lib/env.ts` (line 38), `lib/ai/openai.ts` (lines 86-120)

### OPENAI_PAGE_MODEL
- **Purpose:** Default model for page generation
- **Default:** `"gpt-4o-mini"`
- **Format:** OpenAI model ID
- **Validation:** Validated against available models at runtime (with fallback)
- **Server-only:** Never exposed to client
- **Verified in code:** `lib/env.ts` (line 39), `lib/ai/openai.ts` (lines 124-155)

### APP_URL
- **Purpose:** Base URL for redirects (Stripe checkout success/cancel URLs)
- **Default:** `"http://localhost:3001"`
- **Format:** Full URL (e.g., `"https://app.threadline.com"`)
- **Fallback:** Uses `NEXT_PUBLIC_APP_URL` if `APP_URL` not set
- **Server-only:** Used in server routes only
- **Verified in code:** `lib/env.ts` (lines 16, 32), `app/api/checkout/route.ts` (line 22)

### NEXT_PUBLIC_APP_URL
- **Purpose:** Alternative to `APP_URL` (Next.js public env var)
- **Default:** `"http://localhost:3001"`
- **Format:** Full URL
- **Client-accessible:** Can be accessed in client components (but not used)
- **Verified in code:** `lib/env.ts` (line 32)

### NODE_ENV
- **Purpose:** Environment mode (development/production)
- **Default:** Set by Next.js
- **Usage:** Controls dev-only features (debug endpoints, dev entitlement bypass)
- **Verified in code:** `app/api/debug/env/route.ts` (line 12), `app/api/debug/entitle/route.ts` (line 13), `app/api/entitlement/route.ts` (line 25)

## Provider Keys

### OpenAI
- **Key Location:** `OPENAI_API_KEY` env var
- **Usage:** Initialized in `lib/ai/openai.ts` at module load
- **Client Access:** Never exposed to client (all calls server-side)
- **Error Handling:** Throws error if missing when `requireClient()` called
- **Verified in code:** `lib/ai/openai.ts` (lines 20-28, 30-39)

### Stripe
- **Secret Key:** `STRIPE_SECRET_KEY` env var
- **Price ID:** `STRIPE_PRICE_ID` env var
- **Usage:** Initialized in `lib/stripe.ts` at module load
- **Client Access:** Never exposed to client
- **Webhooks:** No webhook endpoints found (UNVERIFIED - check if Stripe webhooks configured elsewhere)
- **Verified in code:** `lib/stripe.ts` (lines 7-10), `lib/env.ts` (lines 19-29)

## Validation Rules

### Stripe Key Validation
- **Rule:** Must start with `sk_`
- **Enforcement:** At import time in `lib/env.ts`
- **Error:** Throws error with prefix shown (first 8 chars)
- **Verified in code:** `lib/env.ts` (lines 23-25)

### OpenAI Model Validation
- **Rule:** Model ID must exist in available models list
- **Enforcement:** Runtime validation via `listAvailableModelIds()` (cached 5 minutes)
- **Fallback:** Falls back to `gpt-4o-mini` if model unavailable
- **Verified in code:** `lib/ai/openai.ts` (lines 52-80, 86-155)

## Runtime Behavior When Missing

### STRIPE_SECRET_KEY Missing
- **Behavior:** App throws error on startup (cannot start)
- **Error Message:** `"STRIPE_SECRET_KEY is required but not set"`
- **Verified in code:** `lib/env.ts` (lines 19-22)

### STRIPE_PRICE_ID Missing
- **Behavior:** App throws error on startup (cannot start)
- **Error Message:** `"STRIPE_PRICE_ID is required but not set"`
- **Verified in code:** `lib/env.ts` (lines 27-29)

### OPENAI_API_KEY Missing
- **Behavior:** App starts, but LLM features throw error when used
- **Error Message (Dev):** `"LLM disabled: set OPENAI_API_KEY in .env.local"`
- **Error Message (Prod):** `"LLM service unavailable. Please contact support."`
- **Verified in code:** `lib/ai/openai.ts` (lines 30-39)

### OPENAI_CHAT_MODEL Missing
- **Behavior:** Uses default `"gpt-4o-mini"`
- **Verified in code:** `lib/env.ts` (line 38), `lib/ai/openai.ts` (line 88)

### OPENAI_PAGE_MODEL Missing
- **Behavior:** Uses default `"gpt-4o-mini"`
- **Verified in code:** `lib/env.ts` (line 39), `lib/ai/openai.ts` (line 125)

### APP_URL Missing
- **Behavior:** Uses default `"http://localhost:3001"`
- **Fallback:** Uses `NEXT_PUBLIC_APP_URL` if set
- **Verified in code:** `lib/env.ts` (lines 16, 32)

## Dev-Only Debug Endpoints

### GET /api/debug/env
- **Purpose:** Returns environment variable status (dev-only)
- **Behavior:** Returns 404 in production
- **Response:** `{ nodeEnv, cwd, hasOpenAIKey, chatModel, pageModel, appUrl }`
- **Security:** Never returns actual API keys
- **Verified in code:** `app/api/debug/env/route.ts` (lines 12-46)

### GET /api/debug/openai
- **Purpose:** Tests OpenAI client initialization and model availability (dev-only)
- **Behavior:** Returns 404 in production
- **Response:** `{ ok, clientConstructed, modelCount, availableModels?, error? }`
- **Security:** Never returns API key
- **Verified in code:** `app/api/debug/openai/route.ts` (lines 12-80)

### GET /api/debug/entitle
- **Purpose:** Grants dev entitlement for testing (dev-only)
- **Behavior:** Returns 404 in production
- **Side Effect:** Creates fake entitlement record in `sessions.json`
- **Security:** Only works in development
- **Verified in code:** `app/api/debug/entitle/route.ts` (lines 12-46)

## Environment Summary Logging

In development mode, `lib/env.ts` logs environment summary:
- APP_URL
- Stripe Mode (TEST/LIVE/UNKNOWN)
- Stripe Key Prefix (first 8 chars)
- OpenAI API Key status (SET/NOT SET)
- OpenAI Chat Model
- OpenAI Page Model

**Verified in code:** `lib/env.ts` (lines 42-58)

## Security Notes

### Server-Only Variables
- `STRIPE_SECRET_KEY` - Never exposed to client
- `STRIPE_PRICE_ID` - Never exposed to client
- `OPENAI_API_KEY` - Never exposed to client
- `OPENAI_CHAT_MODEL` - Never exposed to client
- `OPENAI_PAGE_MODEL` - Never exposed to client

### Client-Accessible Variables
- `NEXT_PUBLIC_APP_URL` - Can be accessed in client (but not used)
- `NODE_ENV` - Available in client (set by Next.js)

### Error Message Leakage
- Error messages may leak information (e.g., "Thread not found" reveals thread IDs exist)
- Stripe key prefix shown in error (first 8 chars) - low risk
- **Verified in code:** `lib/env.ts` (line 24)

## Defaults Summary

| Variable | Default | Required |
|----------|---------|----------|
| `STRIPE_SECRET_KEY` | None | Yes |
| `STRIPE_PRICE_ID` | None | Yes |
| `OPENAI_API_KEY` | None | No (but required for LLM features) |
| `OPENAI_CHAT_MODEL` | `"gpt-4o-mini"` | No |
| `OPENAI_PAGE_MODEL` | `"gpt-4o-mini"` | No |
| `APP_URL` | `"http://localhost:3001"` | No |
| `NEXT_PUBLIC_APP_URL` | `"http://localhost:3001"` | No |

**Verified in code:** `lib/env.ts` (lines 16-39)
