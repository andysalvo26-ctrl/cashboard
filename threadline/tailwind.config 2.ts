// NOTE: This repo is multi-package; Tailwind must resolve from /threadline only.
// This config file helps Next.js/PostCSS locate Tailwind CSS correctly.
// Tailwind CSS v4 uses @tailwindcss/postcss plugin, but Next.js still looks for this file.

import type { Config } from 'tailwindcss';

const config: Config = {
  // Tailwind v4 uses CSS-first configuration via @import "tailwindcss"
  // This file exists primarily to help module resolution
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
};

export default config;
