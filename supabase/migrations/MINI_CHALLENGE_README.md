# Mini Challenge System Migration

## Overview
Migration `20251103130100_create_mini_challenge_system.sql` creates a comprehensive data model for 3-7 day free mini challenges with $1k-$3k virtual capital.

## Created Tables

### 1. mini_challenge_templates
Template definitions for mini challenges
- Configurable rules (daily loss, max loss, profit targets)
- Conversion discount percentages (20% default)
- Display ordering for UI
- Active/inactive status

**Default Seeds:**
- Mini Starter 1K (3 days, $1,000)
- Mini Pro 2K (5 days, $2,000)
- Mini Elite 3K (7 days, $3,000)

### 2. mini_challenge_runs
Individual user runs of mini challenges
- Status tracking: pending → active → completed/failed/converted
- Balance tracking (current, highest, lowest)
- MT5 account integration fields
- Links to paid challenges via `linked_paid_challenge_id`

### 3. mini_challenge_progress
Daily progress snapshots for each run
- Starting/ending balance per trading day
- P&L tracking (amount and percentage)
- Trade counts and win/loss ratios
- Rule violations stored as JSONB array

### 4. mini_challenge_offers
Conversion offers with discount codes
- Auto-generated offer codes
- Expiration tracking
- Redemption status and source
- Links to redeemed paid challenges

## Schema Extensions

### user_challenges table
Added column: `mini_challenge_run_id` (UUID, nullable)
- Links paid challenges to originating mini challenge runs
- Foreign key with ON DELETE SET NULL
- Indexed for performance

## Security (RLS Policies)

All tables have Row Level Security enabled:
- Templates: Public read access for active templates
- Runs: Users can CRUD their own runs
- Progress: Users can read/insert their run progress
- Offers: Users can view their offers

Service role bypasses all RLS policies.

## Indexes

Performance indexes created on:
- `mini_challenge_runs`: user_id, template_id, status, end_at, linked_paid_challenge_id
- `mini_challenge_progress`: run_id, trading_date
- `mini_challenge_offers`: run_id, offer_code, redemption_status, expires_at
- `user_challenges`: mini_challenge_run_id

## Helper Functions

### generate_mini_offer_code(run_id)
Generates unique offer codes in format: `MINI2PAID-{run_id_prefix}`

### user_has_active_mini_challenge(user_id)
Returns boolean indicating if user has pending or active mini challenges

## Triggers

Automatic timestamp updates on:
- `mini_challenge_runs.updated_at`
- `mini_challenge_templates.updated_at`

## Testing Migration

To verify the migration:

```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_name LIKE 'mini_challenge%';

-- Verify default templates
SELECT name, account_size, duration_days, conversion_discount_percent 
FROM mini_challenge_templates 
WHERE is_active = true;

-- Check foreign key constraints
SELECT
  tc.table_name, 
  kcu.column_name,
  ccu.table_name AS foreign_table_name
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
  AND tc.table_name LIKE 'mini_challenge%';

-- Verify RLS policies
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE tablename LIKE 'mini_challenge%';
```

## Backend Integration Notes

When implementing backend services:
1. Use service role key to bypass RLS for system operations
2. Validate mini challenge status transitions (pending→active→completed/failed/converted)
3. Generate offers when runs complete successfully
4. Link paid challenges via `user_challenges.mini_challenge_run_id`
5. Track daily progress in `mini_challenge_progress` table
6. Store rule violations as JSONB array: `[{type: "daily_loss", amount: 123.45, timestamp: "..."}]`

## Conversion Flow

1. User completes mini challenge → status = 'completed'
2. System generates offer in `mini_challenge_offers`
3. User redeems offer → creates entry in `user_challenges`
4. `user_challenges.mini_challenge_run_id` links to original mini run
5. `mini_challenge_runs.linked_paid_challenge_id` links to paid challenge
6. Run status updates to 'converted'
