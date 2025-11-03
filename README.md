# Fund8r - Complete Prop Trading Platform

**Trade Without Limits. Get Funded Instantly.**

A production-ready prop trading evaluation platform with automatic breach detection, built-in email system, user authentication, and complete dashboard functionality.

<<<<<<< HEAD
=======
## ✅ Email Verification System - LIVE

- **Backend**: https://fund-backend-pbde.onrender.com
- **Status**: Fully operational
- **Endpoints**: `/api/verification/*` working
- **Documentation**: See `QUICK_START.md` for deployment details

>>>>>>> email-verification
## ✨ Features Implemented

### Core Platform
- Beautiful 3D cyberpunk-themed landing page
- 6 pricing tiers from $5K to $200K
- Comprehensive trading rules section
- FAQ system with expandable questions
- Success stories and testimonials
- Legal pages (Terms & Privacy)

### Backend Systems
- **Database**: Complete 13-table schema on Supabase
- **Authentication**: JWT-based auth with bcrypt password hashing
- **Email System**: Built-in email templates (no 3rd party required)
- **Automatic Breach Detection**: Real-time rule monitoring service
- **User Dashboard**: Full-featured trader dashboard
- **API Services**: Registration, login, challenges, trades, payouts

### Security
- Row-level security (RLS) on all database tables
- Password hashing with bcrypt
- JWT token-based authentication
- Input validation and sanitization
- Secure environment variable handling

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file
cp .env.example .env

# 3. Add your Supabase credentials to .env
# VITE_SUPABASE_URL=your-url
# VITE_SUPABASE_ANON_KEY=your-key

# 4. Run development server
npm run dev
```

Visit http://localhost:5173

## 📊 Database Schema

13 tables implemented on Supabase:
1. users - User accounts
2. challenges - Trading evaluations
3. orders - Trade history
4. daily_stats - Daily performance tracking
5. payments - Payment records
6. payouts - Payout requests
7. notifications - User alerts
8. support_tickets - Support system
9. ticket_messages - Support conversations
10. certificates - Achievement certificates
11. warning_log - Rule warning tracking
12. email_log - Email delivery logs
13. platform_settings - System configuration

All tables have RLS enabled with proper policies.

## 🎯 Key Features

### Automatic Breach Detection

The monitoring service automatically checks:
- Maximum drawdown violations (6% for evaluations, 8% for funded)
- Daily loss limit violations (3%)
- Lot size violations
- Prohibited trading activities

When breached:
1. Account terminated automatically
2. Email notification sent
3. Dashboard updated real-time
4. Notification created

### Email Templates

6 pre-built templates:
- welcome
- challengePurchase
- accountBreached
- ruleWarning
- phase1Complete
- phase2Complete

### User Dashboard

- Overview stats (challenges, profit, accounts)
- Real-time challenge progress
- Rule compliance indicators
- Profit/loss tracking
- Notifications feed

## 🛠️ Tech Stack

- React 18 + TypeScript
- Vite
- Tailwind CSS
- React Router
- Supabase (PostgreSQL)
- JWT + bcrypt
- Lucide React icons

## 📁 Project Structure

```
src/
├── components/       # UI components
├── pages/           # Route pages
├── lib/             # Core utilities
├── services/        # Business logic
└── App.tsx          # Router
```

## 🔐 Environment Variables

Create `.env` file:

```env
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_JWT_SECRET=your-secret-min-32-chars
```

## 📋 Trading Rules

### Phase 1
- Profit Target: 8%
- Max Drawdown: 6%
- Daily Loss: 3%
- Min Days: 5

### Phase 2 (FREE)
- Profit Target: 5%
- Max Drawdown: 6%
- Daily Loss: 3%
- Min Days: 5

### Funded
- Profit Target: None
- Max Drawdown: 8%
- Profit Split: 80-90%

## 💰 Pricing

| Size     | Fee  | Split |
|----------|------|-------|
| $5K      | $49  | 80%   |
| $10K     | $79  | 80%   |
| $25K     | $129 | 85%   |
| $50K     | $199 | 85%   |
| $100K    | $349 | 90%   |
| $200K    | $599 | 90%   |

## 🚢 Deployment

### Frontend (Vercel)
1. Connect GitHub repo
2. Add environment variables
3. Deploy automatically

### Database (Supabase)
- Already migrated
- RLS policies active
- Ready for production

## ✅ Testing

### Integration Test Harness

The project includes a comprehensive integration test suite covering end-to-end flows:

#### Running Tests

```bash
# Run full integration suite (backend + frontend)
npm run test:e2e

# Run backend tests only
npm run test:backend

# Run frontend tests only
npm run test

# Watch mode for frontend tests
npm run test:ui
```

#### Test Coverage

**Backend Integration Tests** (Mocha + Chai + Supertest):
- Mini challenge enrollment → completion → conversion
- Second-chance offer issuance and redemption
- Subscription purchase and challenge retry
- Exit-intent offer acceptance flow
- Email sequence scheduler with mocked SMTP

**Frontend Integration Tests** (Vitest):
- Challenge progress tracking
- Notification display and management
- Transaction history
- User dashboard aggregations
- Offer validation and expiration

#### Seed Local Database

Populate your local Supabase instance with test data:

```bash
# Seed with sample data
npm run seed

# Reset and seed fresh data
npm run seed -- --reset

# Or use the shell script directly
./scripts/seed-local.sh
./scripts/seed-local.sh --reset
```

The seed script creates:
- 3 test users (2 regular users + 1 admin)
- Mini challenges (completed and in-progress)
- Standard challenges (active and breached)
- Second chance offers
- Subscriptions with retry credits
- Exit intent offers
- Notifications

**Test Credentials:**
- User 1: `testuser1@fund8r.com` / `TestPassword123!`
- User 2: `testuser2@fund8r.com` / `TestPassword123!`
- Admin: `admin@fund8r.com` / `AdminPassword123!`

#### Local Supabase with Docker

For complete local testing, run Supabase locally:

```bash
# Install Supabase CLI
npm install -g supabase

# Initialize Supabase (if not already done)
supabase init

# Start local Supabase instance
supabase start

# This will start:
# - PostgreSQL database
# - Supabase Studio (UI)
# - Auth server
# - Storage server
# - Edge Functions runtime

# Update .env with local credentials
SUPABASE_URL=http://localhost:54321
SUPABASE_ANON_KEY=<shown in output>
SUPABASE_SERVICE_ROLE_KEY=<shown in output>

# Apply migrations
supabase db push

# Seed test data
npm run seed

# Stop when done
supabase stop
```

#### Test Architecture

**Backend Tests** (`backend/tests/`):
- `helpers.js` - Test utilities and mocked services
- `fixtures.js` - Shared test data
- `miniChallenge.test.js` - Mini challenge flow
- `secondChance.test.js` - Second chance offers
- `subscription.test.js` - Subscription management
- `exitIntent.test.js` - Exit intent offers
- `emailSequence.test.js` - Email scheduler

**Frontend Tests** (`src/tests/`):
- `setup.ts` - Test configuration
- `fixtures.ts` - Mock data shapes
- `integration.test.ts` - Frontend integration tests

**Mocking Strategy:**
- External services (MT5, SMTP) are fully mocked
- No real network calls during tests
- Deterministic test data for consistent results
- Automatic cleanup after each test run

#### Continuous Integration

Tests are CI-ready and can be run in automated pipelines:
- All tests clean up created data
- Tests can run in parallel
- Environment-agnostic (works with remote or local Supabase)
- Comprehensive error reporting

### Manual Testing Workflows

Test these user workflows:
- User registration
- Login
- Dashboard access
- Challenge enrollment
- Challenge completion
- Rule monitoring (automatic)
- Email notifications
- Second chance offers
- Subscription management

## 🔮 Future Enhancements

**Phase 2:**
- Stripe payment integration
- Real SMTP email sending
- MT4/MT5 API connection
- Payout processing
- KYC verification

**Phase 3:**
- Admin panel
- Analytics dashboard
- Mobile app
- Copy trading
- Multi-language

## 📝 License

All rights reserved - FluxFunded 2024

---

**Built with ❤️ for traders worldwide**
