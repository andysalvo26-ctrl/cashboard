/**
 * ASalvoCreative Brand Source of Truth
 * 
 * This is the ONLY place brand decisions live.
 * All components, styles, and copy should derive from this file.
 */

export const BRAND = {
  // ==================== META ====================
  meta: {
    name: 'ASalvoCreative',
    url: 'https://asalvocreative.com',
  },

  // ==================== ASSETS ====================
  assets: {
    logo: {
      src: '/brand/asalvo-logo.svg',
      alt: 'ASalvoCreative',
    },
  },

  // ==================== FONTS ====================
  fonts: {
    display: 'Raleway',
    body: 'Rubik',
    weights: {
      light: 300,
      regular: 400,
      medium: 500,
    },
  },

  // ==================== COLORS (NO YELLOW) ====================
  colors: {
    // Light mode - Clean tool website aesthetic
    light: {
      background: '#ffffff',      // Pure white background
      panel: '#fafafa',           // Subtle off-white for cards/panels
      text: '#111827',            // Near-black for readability
      muted: '#6b7280',           // Gray-500 for secondary text
      border: '#e5e7eb',          // Gray-200 border
      accent: '#111827',          // Near-black accent (tool-like)
      accentFg: '#ffffff',        // White on accent
      subtle: '#f9fafb',          // Gray-50 for hover states
    },
    // Dark mode
    dark: {
      background: '#0a0a0a',      // Near-black
      panel: '#171717',           // Zinc-900
      text: '#fafafa',            // Zinc-50 text
      muted: '#a1a1aa',           // Zinc-400
      border: '#27272a',          // Zinc-800 border
      accent: '#fafafa',          // Light accent
      accentFg: '#0a0a0a',        // Dark on accent
      subtle: '#1c1c1c',          // Subtle hover
    },
  },

  // ==================== MOTION ====================
  motion: {
    durations: {
      fast: '120ms',
      base: '180ms',
      slow: '240ms',
    },
    easing: {
      standard: 'ease-out',
      emphasized: 'cubic-bezier(0.2, 0, 0, 1)',
    },
  },

  // ==================== COPY ====================
  copy: {
    // Auth - Sign In
    signInTitle: 'Sign in',
    signInSubtitle: 'Enter your email and password',
    signInCTA: 'Sign In',
    // Auth - Sign Up
    signUpTitle: 'Create account',
    signUpSubtitle: 'Enter your email and create a password',
    signUpCTA: 'Create Account',
    signUpLink: 'Create account',
    signInLink: 'Sign in',
    // Auth - Forgot Password
    forgotPasswordTitle: 'Reset password',
    forgotPasswordSubtitle: 'Enter your email to receive a reset link',
    forgotPasswordCTA: 'Send Reset Link',
    forgotPasswordLink: 'Forgot password?',
    backToSignIn: 'Back to sign in',
    // Auth - Update Password
    updatePasswordTitle: 'Set new password',
    updatePasswordSubtitle: 'Enter your new password below',
    updatePasswordCTA: 'Update Password',
    // Auth - Messages
    passwordResetSent: 'Check your email for a reset link.',
    passwordUpdated: 'Password updated. You can now sign in.',
    accountCreated: 'Account created. You can now sign in.',
    // Auth - Errors
    invalidCredentials: 'Invalid email or password. Please try again.',
    emailNotConfirmed: 'Please check your email and confirm your account before signing in.',
    userAlreadyExists: 'An account with this email already exists.',
    weakPassword: 'Password must be at least 8 characters.',
    passwordMismatch: 'Passwords do not match.',
    rateLimitExceeded: 'Too many attempts. Please wait a minute.',
    rateLimitDevHint: 'Rate limited by Supabase. Try using a +test alias (e.g., you+test123@gmail.com) or wait a few minutes.',
    userNotFound: 'No account found with this email.',
    invalidResetLink: 'This reset link is invalid or has expired.',
    // Legacy (kept for compatibility)
    loginTitle: 'Sign in',
    loginSubtitle: 'Enter your email and password',
    loginCTA: 'Sign In',
    loginFooter: 'Threadline is an open-source thinking tool by ASalvoCreative.',
    // App
    emptyThreadState: 'Start typing to begin',
    emptyPageState: 'No pages yet',
    emptySourceState: 'No pages yet', // Legacy alias
    setupRequired: 'Configuration required',
    setupInstructions: 'Environment variables are missing.',
    clearDataTitle: 'Clear all data?',
    clearDataBody: 'This will delete all threads, messages, and pages. Cannot be undone.',
    clearDataConfirm: 'Clear Everything',
    clearDataCancel: 'Cancel',
    // Dashboard
    dashboardTitle: 'Dashboard',
    suggestionsTitle: 'Suggestions',
    suggestionsEmpty: 'Start some conversations to get suggestions for pages to create',
    recentChatsTitle: 'Recent Chats',
    recentChatsEmpty: 'No chats yet. Start a new conversation to get started.',
    recentPagesTitle: 'Recent Pages',
    recentPagesEmpty: 'No pages yet. Create a page by selecting threads and generating a preview.',
    // Page Creation
    createPageTitle: 'Create Page',
    selectThreadsLabel: 'Select Threads',
    promptLabel: 'Prompt',
    promptPlaceholder: 'Describe what you want to synthesize from these threads...',
    generatePreview: 'Generate Preview',
    revisePreview: 'Revise',
    savePageButton: 'Save Page',
    previewLabel: 'Preview',
  },

  // ==================== NAMING CONSTRAINTS ====================
  namingConstraints: {
    maxThreadTitleChars: 50,
    maxSourceTitleChars: 50,
    disallowedPatterns: [
      /^Untitled$/i,
      /^New\s*(chat|thread|source)?$/i,
      /[\u{1F300}-\u{1F9FF}]/u, // Emojis
      /^\.{3,}$/,               // Just dots
      /^\s*$/,                  // Whitespace only
    ],
  },
} as const;

// Type exports for TypeScript consumers
export type BrandColorsLight = typeof BRAND.colors.light;
export type BrandColorsDark = typeof BRAND.colors.dark;
export type BrandMotion = typeof BRAND.motion;
export type BrandCopy = typeof BRAND.copy;
