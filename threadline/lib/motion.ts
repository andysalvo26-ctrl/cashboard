/**
 * Motion constants for UI animations
 * Google-like: subtle, fast, ease-out
 */

export const MOTION = {
  duration: {
    fast: 120,      // ms - quick micro-interactions
    normal: 150,    // ms - standard transitions
    slow: 200,      // ms - page transitions
  },
  easing: {
    easeOut: 'cubic-bezier(0.16, 1, 0.3, 1)',      // Google Material ease-out
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',     // Standard ease-in-out
  },
  translate: {
    drawer: 'translateX(100%)',  // Slide in from right
    modal: 'scale(0.95)',        // Scale up from center
  },
} as const;
