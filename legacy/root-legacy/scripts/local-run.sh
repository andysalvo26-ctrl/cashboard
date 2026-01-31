#!/bin/bash
set -e

echo "🚀 Starting Cashboard local development..."

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
  echo "📦 Installing dependencies..."
  npm install
fi

# Check if Prisma client is generated
if [ ! -d "node_modules/.prisma" ] || [ ! -f "node_modules/.prisma/client/index.js" ]; then
  echo "🔧 Generating Prisma client..."
  npx prisma generate
fi

# Check if database exists, if not run migrations
if [ ! -f "prisma/dev.db" ] && [ ! -f "dev.db" ]; then
  echo "🗄️  Running initial database migration..."
  npx prisma migrate dev --name init
else
  # Check if migrations are pending
  echo "🔍 Checking for pending migrations..."
  npx prisma migrate deploy || npx prisma migrate dev
fi

# Start Next.js dev server in background
echo "🌐 Starting Next.js dev server on port 3000..."
npm run dev &
NEXT_PID=$!

# Wait a moment for Next.js to start
sleep 3

# Start Stripe webhook listener
echo "🔔 Starting Stripe webhook listener..."
stripe listen --forward-to localhost:3000/api/stripe/webhook &
STRIPE_PID=$!

echo ""
echo "✅ Development environment started!"
echo "   - Next.js: http://localhost:3000"
echo "   - Stripe webhooks forwarding to localhost:3000/api/stripe/webhook"
echo ""
echo "Press Ctrl+C to stop all services"

# Wait for user interrupt
trap "echo ''; echo '🛑 Stopping services...'; kill $NEXT_PID $STRIPE_PID 2>/dev/null || true; exit" INT TERM

wait
