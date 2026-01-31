// NOTE: This repo is multi-package; PostCSS/Tailwind must resolve from /threadline only.
// Do not place postcss.config.* or tailwind.config.* in the repo root.
// Next.js runs from /threadline directory, and all Tailwind dependencies are in /threadline/node_modules.

const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
