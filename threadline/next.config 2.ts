import type { NextConfig } from "next";
import path from "path";

// NOTE: This Next.js app must run from /threadline directory.
// Tailwind CSS and PostCSS dependencies are in /threadline/node_modules only.
// Do not run Next.js from the repo root - use root package.json scripts that delegate here.

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
