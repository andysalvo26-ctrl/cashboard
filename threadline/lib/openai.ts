import OpenAI from 'openai';
import { OPENAI_API_KEY } from './env';

/**
 * OpenAI client initialization
 * Throws error if API key is not set (no stub fallbacks)
 */
let openaiClient: OpenAI | null = null;

if (OPENAI_API_KEY) {
  openaiClient = new OpenAI({
    apiKey: OPENAI_API_KEY,
  });
} else {
  console.error('[OPENAI] OPENAI_API_KEY not set. LLM features are disabled.');
}

export function getOpenAIClient(): OpenAI | null {
  return openaiClient;
}

export function hasOpenAI(): boolean {
  return openaiClient !== null;
}

/**
 * Require OpenAI client - throws error if not available
 * Use this in user-facing paths that require LLM functionality
 */
export function requireOpenAI(): OpenAI {
  if (!openaiClient) {
    const isDev = process.env.NODE_ENV === 'development';
    const errorMessage = isDev
      ? 'LLM disabled: set OPENAI_API_KEY in .env.local'
      : 'LLM service unavailable. Please contact support.';
    throw new Error(errorMessage);
  }
  return openaiClient;
}
