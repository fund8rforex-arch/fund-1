#!/bin/bash

# Seed Local Database Script
# 
# This script sets up the local Supabase database with test data
# 
# Usage:
#   ./scripts/seed-local.sh         # Seed data
#   ./scripts/seed-local.sh --reset # Reset and seed data

set -e

echo "🌱 Fund8r Database Seeding Script"
echo "=================================="
echo ""

# Check if .env file exists
if [ ! -f .env ]; then
  echo "❌ .env file not found. Please copy .env.example to .env and configure it."
  exit 1
fi

# Check if node_modules exists
if [ ! -d node_modules ]; then
  echo "📦 Installing dependencies..."
  npm install
  echo ""
fi

# Run the seed script
echo "🚀 Running seed script..."
node scripts/seed-local.js "$@"

echo ""
echo "✅ Seeding complete!"
echo ""
echo "Next steps:"
echo "  1. Run 'npm run dev' to start the frontend"
echo "  2. Run 'npm run test:e2e' to run integration tests"
echo ""
