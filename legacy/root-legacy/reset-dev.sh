#!/bin/bash
# Hard reset Next.js dev environment

set -e

echo "🛑 Stopping any running Next.js processes..."
pkill -f "next dev" 2>/dev/null || echo "  No processes found"

echo "🧹 Removing Next.js build cache..."
rm -rf .next
rm -rf node_modules/.cache

echo "✅ Reset complete. Run 'npm run dev' to start fresh."
