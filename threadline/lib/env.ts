/**
 * Environment variable configuration (OSS mode - no Stripe required)
 * 
 * REQUIRED:
 * - NEXT_PUBLIC_SUPABASE_URL: Supabase project URL
 * - NEXT_PUBLIC_SUPABASE_ANON_KEY: Supabase anonymous/public key
 * 
 * OPTIONAL (all have defaults):
 * - OPENAI_API_KEY: OpenAI API key (required for LLM features, gracefully disabled if missing)
 * - OPENAI_CHAT_MODEL: Model for chat conversations (default: "gpt-4o-mini")
 * - OPENAI_PAGE_MODEL: Model for page generation (default: "gpt-4o-mini")
 * - OPENAI_SUGGESTIONS_MODEL: Model for suggestions generation (default: OPENAI_CHAT_MODEL)
 */

// Supabase configuration (required)
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Auth dev mode - when true, shows dev helpers on login page
// Set NEXT_PUBLIC_AUTH_DEV_MODE=true in .env.local for local testing
export const AUTH_DEV_MODE = process.env.NEXT_PUBLIC_AUTH_DEV_MODE === 'true';

// Auth bypass - DEVELOPMENT ONLY - skips all authentication
// Set AUTH_BYPASS=true in .env.local to bypass auth entirely
export const AUTH_BYPASS = 
  process.env.NODE_ENV === 'development' && 
  process.env.AUTH_BYPASS === 'true';

// Must be a valid UUID for Supabase compatibility
export const DEV_USER_ID = '00000000-0000-0000-0000-000000000001';

// Service role key for auth bypass (server-side only)
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Dev login - DEVELOPMENT ONLY - simple password login that bypasses Supabase
// Set DEV_LOGIN_PASSWORD in .env.local (server-only, not NEXT_PUBLIC)
export const DEV_LOGIN_PASSWORD = process.env.DEV_LOGIN_PASSWORD;
export const DEV_LOGIN_ENABLED = 
  process.env.NODE_ENV === 'development' && 
  !!DEV_LOGIN_PASSWORD;
export const DEV_AUTH_COOKIE = 'tl_dev_auth';

// Get OpenAI API key (optional - LLM features gracefully disabled if missing)
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// Get OpenAI model selections (with defaults)
export const OPENAI_CHAT_MODEL = process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini';
export const OPENAI_PAGE_MODEL = process.env.OPENAI_PAGE_MODEL || 'gpt-4o-mini';
export const OPENAI_SUGGESTIONS_MODEL = process.env.OPENAI_SUGGESTIONS_MODEL || OPENAI_CHAT_MODEL;

// Log environment summary in dev mode
if (process.env.NODE_ENV === 'development') {
  const hasOpenAI = !!OPENAI_API_KEY;
  const hasSupabase = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
  
  console.log('\n=== THREADLINE ENV SUMMARY ===');
  
  // Auth bypass warning
  if (AUTH_BYPASS) {
    console.warn('⚠️  AUTH BYPASS ENABLED (development only)');
    console.warn('   All routes accessible without login. User ID:', DEV_USER_ID);
  }
  
  // Dev login info
  if (DEV_LOGIN_ENABLED) {
    console.log('🔑 DEV LOGIN ENABLED (password auth, no Supabase)');
  }
  
  console.log('Supabase:', hasSupabase ? 'CONFIGURED' : 'NOT CONFIGURED (auth will fail)');
  if (hasSupabase) {
    console.log('Supabase URL:', SUPABASE_URL);
  }
  console.log('OpenAI API Key:', hasOpenAI ? 'SET' : 'NOT SET (LLM features disabled)');
  if (hasOpenAI) {
    console.log('OpenAI Chat Model:', OPENAI_CHAT_MODEL);
    console.log('OpenAI Page Model:', OPENAI_PAGE_MODEL);
    console.log('OpenAI Suggestions Model:', OPENAI_SUGGESTIONS_MODEL);
  }
  console.log('==============================\n');
}
