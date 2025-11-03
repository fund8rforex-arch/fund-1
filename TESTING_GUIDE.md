# Testing Guide - Fund8r Integration Test Harness

## Overview

This guide covers the complete integration test harness for the Fund8r prop trading platform. The test suite covers end-to-end flows for new features including mini challenges, second-chance offers, subscriptions, exit-intent offers, and email sequences.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Test Architecture](#test-architecture)
4. [Running Tests](#running-tests)
5. [Seeding Test Data](#seeding-test-data)
6. [Local Development with Supabase](#local-development-with-supabase)
7. [Writing New Tests](#writing-new-tests)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### Required Software

- Node.js 18 or higher
- npm or yarn
- Docker (optional, for local Supabase)
- Supabase CLI (optional, for local development)

### Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Configure your Supabase credentials in `.env`:
   - For remote Supabase: Use your project credentials
   - For local Supabase: Use `http://localhost:54321` with local keys

## Quick Start

```bash
# Install dependencies
npm install
cd backend && npm install && cd ..

# Seed test data
npm run seed

# Run all tests
npm run test:e2e

# Or run tests separately
npm run test:backend  # Backend integration tests
npm run test          # Frontend tests
```

## Test Architecture

### Backend Tests (`backend/tests/`)

Built with Mocha, Chai, and Supertest:

```
backend/tests/
├── fixtures.js           # Shared test data
├── helpers.js            # Test utilities and mocked services
├── miniChallenge.test.js # Mini challenge flow
├── secondChance.test.js  # Second chance offers
├── subscription.test.js  # Subscription management
├── exitIntent.test.js    # Exit intent offers
└── emailSequence.test.js # Email scheduler with mocked SMTP
```

**Key Features:**
- Service-role Supabase client for full database access
- Mocked email service (no real SMTP calls)
- Automatic test data cleanup
- Deterministic test scenarios

### Frontend Tests (`src/tests/`)

Built with Vitest and Happy-DOM:

```
src/tests/
├── setup.ts           # Test configuration
├── fixtures.ts        # Mock data shapes
└── integration.test.ts # Frontend integration tests
```

**Key Features:**
- React component testing
- Mock Supabase client
- Fast execution with Happy-DOM
- UI component integration tests

## Running Tests

### Full Integration Suite

Run both backend and frontend tests:

```bash
npm run test:e2e
```

This executes:
1. Backend integration tests (Mocha)
2. Frontend tests (Vitest)

### Backend Tests Only

```bash
npm run test:backend

# Or with watch mode
cd backend && npm run test:integration:watch
```

### Frontend Tests Only

```bash
npm run test

# Or with UI
npm run test:ui
```

### Specific Test Files

```bash
# Backend
cd backend
npx mocha tests/miniChallenge.test.js

# Frontend
npm run test -- integration.test.ts
```

## Seeding Test Data

The seed script provisions Supabase with comprehensive test data.

### Basic Seeding

```bash
# Seed data (keeps existing data)
npm run seed

# Reset database and seed fresh data
npm run seed -- --reset

# Using shell script
./scripts/seed-local.sh
./scripts/seed-local.sh --reset
```

### What Gets Seeded

- **Users**: 3 test accounts (2 users + 1 admin)
- **Challenge Types**: Mini and standard challenges
- **User Challenges**: 
  - Completed mini challenge
  - Active mini challenge
  - Active standard challenge
  - Breached standard challenge
- **Transactions**:
  - Second chance offers (50% discount)
  - Subscriptions (monthly with 3 credits)
  - Exit intent offers (20% discount)
- **Notifications**: Various types for each scenario
- **User Profiles**: Subscription metadata

### Test Credentials

After seeding, use these credentials:

| Email | Password | Role |
|-------|----------|------|
| testuser1@fund8r.com | TestPassword123! | User |
| testuser2@fund8r.com | TestPassword123! | User |
| admin@fund8r.com | AdminPassword123! | Admin |

## Local Development with Supabase

For complete local testing without affecting production data.

### Install Supabase CLI

```bash
npm install -g supabase
```

### Start Local Supabase

```bash
# Initialize (first time only)
supabase init

# Start all services
supabase start
```

This starts:
- PostgreSQL database on `localhost:54322`
- Supabase Studio on `http://localhost:54323`
- API server on `http://localhost:54321`
- Auth, Storage, and Edge Functions

### Configure for Local

Update your `.env`:

```env
SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_URL=http://localhost:54321
SUPABASE_ANON_KEY=<from supabase start output>
VITE_SUPABASE_ANON_KEY=<from supabase start output>
SUPABASE_SERVICE_ROLE_KEY=<from supabase start output>
VITE_SUPABASE_SERVICE_ROLE_KEY=<from supabase start output>
```

### Apply Migrations

```bash
# Push all migrations to local database
supabase db push

# Or reset and apply
supabase db reset
```

### Seed Local Data

```bash
npm run seed
```

### Stop Supabase

```bash
supabase stop
```

## Writing New Tests

### Backend Test Template

```javascript
import { describe, it, before, after, beforeEach } from 'mocha';
import { expect } from 'chai';
import {
  createTestSupabaseClient,
  createTestUser,
  cleanupTestUser,
  generateUniqueEmail,
} from './helpers.js';

describe('My New Feature', () => {
  let supabase;
  let testUser;

  before(async () => {
    supabase = createTestSupabaseClient();
    testUser = await createTestUser(supabase, {
      email: generateUniqueEmail(),
      password: 'TestPassword123!',
      full_name: 'Test User',
    });
  });

  after(async () => {
    if (testUser) {
      await cleanupTestUser(supabase, testUser.id);
    }
  });

  it('should test feature', async () => {
    // Your test code here
    expect(true).to.be.true;
  });
});
```

### Frontend Test Template

```typescript
import { describe, it, expect } from 'vitest';
import { mockUser, mockChallenge } from './fixtures';

describe('My Frontend Feature', () => {
  it('should render correctly', () => {
    // Your test code here
    expect(mockUser.id).toBeTruthy();
  });
});
```

## Test Coverage Areas

### ✅ Implemented Test Scenarios

1. **Mini Challenge Flow**
   - User enrollment
   - Progress tracking
   - Completion detection
   - Conversion to full challenge
   - Discount offer application

2. **Second Chance Offers**
   - Automatic offer creation after breach
   - Email notification (mocked)
   - Offer redemption
   - Expiration validation
   - Duplicate prevention

3. **Subscription Management**
   - Purchase transaction
   - Retry credit allocation
   - Credit consumption
   - Challenge retry flow
   - Credit exhaustion handling

4. **Exit Intent Offers**
   - Exit detection (simulated)
   - Offer creation
   - Time-limited validation (24h)
   - Acceptance flow
   - Conversion tracking

5. **Email Sequences**
   - Welcome email
   - Challenge purchase confirmation
   - Progress updates
   - Rule warnings
   - Completion notifications
   - Breach alerts
   - Offer emails

### Mocking Strategy

**External Services Mocked:**
- SMTP email sending
- MT5 trading platform API
- Payment gateways (Stripe, PayPal)

**Real Services Used:**
- Supabase database
- Supabase Auth
- Database triggers and functions

## Troubleshooting

### Tests Fail to Connect to Database

**Problem**: Connection errors or authentication failures

**Solution**:
1. Verify `.env` file has correct credentials
2. Check Supabase project is accessible
3. For local: Ensure `supabase start` is running
4. Check firewall/network settings

### Test Cleanup Issues

**Problem**: Tests leave data in database

**Solution**:
1. Run seed script with reset: `npm run seed -- --reset`
2. Manually cleanup via Supabase Studio
3. Check `cleanupTestUser()` function is called in `after()` hooks

### Mocha Timeout Errors

**Problem**: Tests timeout (default 10s)

**Solution**:
1. Increase timeout in test file:
   ```javascript
   it('should complete', async function() {
     this.timeout(20000); // 20 seconds
     // test code
   });
   ```
2. Or globally in package.json:
   ```json
   "test:integration": "mocha tests/**/*.test.js --timeout 20000"
   ```

### Vitest Cache Issues

**Problem**: Tests show stale results

**Solution**:
```bash
# Clear Vitest cache
npx vitest --run --no-cache

# Or delete cache directory
rm -rf node_modules/.vitest
```

### Email Service Mocking Not Working

**Problem**: Tests try to send real emails

**Solution**:
1. Ensure `mockEmailService` is imported and used
2. Check test setup includes:
   ```javascript
   beforeEach(() => {
     mockEmailService.reset();
   });
   ```
3. Don't import real email service in tests

### Local Supabase Won't Start

**Problem**: Port conflicts or Docker issues

**Solution**:
1. Check ports 54321-54323 are free
2. Stop other Docker containers: `docker ps` and `docker stop`
3. Reset Supabase: `supabase stop --no-backup && supabase start`
4. Check Docker is running: `docker info`

## CI/CD Integration

Tests are designed to run in CI pipelines:

```yaml
# Example GitHub Actions workflow
name: Integration Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: |
          npm install
          cd backend && npm install
      
      - name: Run integration tests
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}
        run: npm run test:e2e
```

## Best Practices

1. **Always clean up test data** - Use `after()` hooks
2. **Use unique emails** - Prevents conflicts with `generateUniqueEmail()`
3. **Mock external services** - No real SMTP, MT5, or payment calls
4. **Keep tests isolated** - Each test should be independent
5. **Use descriptive test names** - Clear what scenario is tested
6. **Test both success and failure paths** - Cover edge cases
7. **Verify database state** - Check data is correctly saved
8. **Use fixtures** - Shared test data for consistency

## Performance Tips

- Run frontend tests in parallel (Vitest default)
- Use `--bail` flag to stop on first failure during development
- Use watch mode for rapid iteration
- Skip slow tests during development with `.skip()`

## Support

For issues or questions:
1. Check this guide
2. Review test files for examples
3. Check Supabase documentation
4. Review Mocha/Vitest documentation

## Contributing

When adding new features:
1. Write integration tests covering the feature
2. Update fixtures with new data shapes
3. Add test scenarios to README
4. Update this guide if needed
