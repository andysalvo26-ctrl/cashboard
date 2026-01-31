/**
 * Environment variable configuration (OSS mode - no Stripe required)
 * 
 * OPTIONAL (all have defaults):
 * - OPENAI_API_KEY: OpenAI API key (required for LLM features, gracefully disabled if missing)
 * - OPENAI_CHAT_MODEL: Model for chat conversations (default: "gpt-4o-mini")
 * - OPENAI_PAGE_MODEL: Model for page generation (default: "gpt-4o-mini")
 */

// Get OpenAI API key (optional - LLM features gracefully disabled if missing)
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// Get OpenAI model selections (with defaults)
export const OPENAI_CHAT_MODEL = process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini';
export const OPENAI_PAGE_MODEL = process.env.OPENAI_PAGE_MODEL || 'gpt-4o-mini';

// Log environment summary in dev mode
if (process.env.NODE_ENV === 'development') {
  const hasOpenAI = !!OPENAI_API_KEY;
  
  console.log('\n=== THREADLINE ENV SUMMARY ===');
  console.log('OpenAI API Key:', hasOpenAI ? 'SET' : 'NOT SET (LLM features disabled)');
  if (hasOpenAI) {
    console.log('OpenAI Chat Model:', OPENAI_CHAT_MODEL);
    console.log('OpenAI Page Model:', OPENAI_PAGE_MODEL);
  }
  console.log('==============================\n');
}
