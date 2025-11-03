# Second Chance System Migration

## Overview
This migration adds comprehensive support for:
- Near-miss retry offers
- Challenge pause functionality
- VIP membership tiers with benefits
- Educational reviews tied to failed challenges
- Progress preservation for retries

## Migration File
`20251103132836_create_second_chance_system.sql`

## Tables Created

### 1. challenge_outcomes
Records the final state when a user challenge concludes.

**Key Fields:**
- `user_challenge_id` - References user_challenges (unique)
- `concluded_at` - When the challenge ended
- `profit_percent` - Profit achieved at conclusion
- `max_daily_loss_percent` - Maximum daily loss during challenge
- `ended_reason` - Why it ended (profit_target_reached, daily_loss_breach, etc.)
- `reviewed_by_admin` - Admin review flag

**Relationships:**
- One outcome per user_challenge
- Parent table for second_chance_offers

### 2. second_chance_offers
Personalized offers for users who failed challenges.

**Key Fields:**
- `outcome_id` - References challenge_outcomes
- `offer_type` - Type of offer: near_miss, daily_breach, last_day, progress_preserve, discipline_discount
- `discount_percent` - Discount amount (0-100)
- `stricter_monitoring` - JSONB config for additional monitoring on retry
- `extension_days` - Extra days granted for retry
- `expires_at` - Offer expiration
- `status` - pending, viewed, accepted, declined, expired
- `redemption_code` - Auto-generated unique code

**Features:**
- Auto-generates redemption codes
- Tracks offer lifecycle (viewed → accepted/declined/expired)
- Can reference new challenge created from redemption

### 3. challenge_pauses
Allows users to temporarily pause active challenges.

**Key Fields:**
- `user_challenge_id` - References user_challenges
- `requested_at` - When pause was requested
- `resumed_at` - When challenge resumed
- `expires_at` - Auto-resume time
- `fee_amount` - Fee for pausing
- `status` - pending, active, resumed, expired, cancelled

**Constraints:**
- Only ONE active pause per challenge at a time (unique index)

### 4. vip_memberships
Premium membership tiers with enhanced benefits.

**Key Fields:**
- `user_id` - References user_profile
- `tier` - baseline, enhanced, elite
- `purchased_at` / `expires_at` - Membership period
- `included_benefits` - JSONB configuration of features
- `free_retry_quota` - Number of free retries included
- `loss_limit_modifier` - Percentage adjustment to loss limits

**VIP Tiers Seeded:**
1. **Baseline** (3 months, $99)
   - Priority support
   - Educational content
   - 1 free retry
   - +0.5% loss limit bonus

2. **Enhanced** (6 months, $249)
   - All baseline features
   - Advanced analytics
   - Custom rule requests
   - 2 free retries
   - +1.0% loss limit bonus

3. **Elite** (12 months, $499)
   - All enhanced features
   - Dedicated mentor
   - 5 free retries
   - +2.0% loss limit bonus

### 5. vip_usage_logs
Tracks VIP benefit consumption per quarter.

**Key Fields:**
- `vip_membership_id` - References vip_memberships
- `benefit_type` - Type of benefit used (free_retry, priority_support, etc.)
- `used_at` - Timestamp of usage
- `quarter` / `year` - For quarterly reporting
- `related_challenge_id` - Optional link to challenge

### 6. checkout_addons
VIP membership SKUs and add-ons available during checkout.

**Key Fields:**
- `sku` - Unique product identifier
- `name` / `description` - Product details
- `addon_type` - vip_membership, pause_package, retry_bundle, etc.
- `price` - Cost in USD (default)
- `vip_tier` - If vip_membership type
- `duration_months` - Membership duration
- `benefits` - JSONB configuration
- `is_active` - Product availability

## Helper Functions

### has_active_vip_membership(p_user_id)
Returns boolean indicating if user has an active, non-expired VIP membership.

### get_available_free_retries(p_user_id)
Returns integer count of remaining free retries for user across all active VIP memberships.

### create_second_chance_offer(...)
Convenience function to create a second chance offer with all necessary linkages.

## Admin Views

### admin_challenge_outcomes
Combines challenge_outcomes with user_challenges and user_profile for admin dashboard.

### active_second_chance_offers
Shows all pending/viewed offers that haven't expired yet.

### vip_membership_summary
Aggregates VIP membership data with usage statistics.

## Row Level Security

All tables have RLS enabled:
- **Users**: Can only view/modify their own data
- **Service Role**: Full access to all data
- **Public**: Can view active checkout_addons only

## Indexes

Performance indexes added on:
- All foreign keys
- Status fields
- Date fields (concluded_at, expires_at, requested_at)
- Redemption codes
- Quarter/year for reporting

## Constraints

1. **Single Active Pause**: Unique index ensures only one active/pending pause per challenge
2. **Valid Enums**: CHECK constraints on all enum fields
3. **Discount Range**: 0-100% validation
4. **Cascading Deletes**: Proper cleanup when parent records deleted

## Integration Points

### Existing Tables Referenced
- `user_challenges` - Main parent table for outcomes and pauses
- `user_profile` - For VIP memberships
- `auth.users` - For authentication context in RLS

### Expected Usage
1. When challenge fails → Create challenge_outcome
2. If near-miss → Generate second_chance_offer
3. User views offer → Update status to 'viewed'
4. User redeems → Create new user_challenge, link to offer
5. User can pause challenge → Create challenge_pause record
6. User purchases VIP → Create vip_membership + checkout_addons record
7. User uses VIP benefit → Log in vip_usage_logs

## Testing Queries

```sql
-- Check default VIP tiers were seeded
SELECT sku, name, vip_tier, price FROM checkout_addons WHERE addon_type = 'vip_membership';

-- Verify RLS policies exist
SELECT tablename, policyname FROM pg_policies WHERE tablename IN (
  'challenge_outcomes', 'second_chance_offers', 'challenge_pauses', 
  'vip_memberships', 'vip_usage_logs', 'checkout_addons'
);

-- Test single active pause constraint
-- This should work:
INSERT INTO challenge_pauses (user_challenge_id, expires_at, status) 
VALUES ('some-challenge-id', now() + interval '7 days', 'active');

-- This should fail (duplicate active pause):
INSERT INTO challenge_pauses (user_challenge_id, expires_at, status) 
VALUES ('some-challenge-id', now() + interval '7 days', 'active');
```

## Migration Checklist

- [x] All 6 tables created
- [x] Foreign keys properly defined
- [x] Indexes on commonly queried fields
- [x] RLS policies for all tables
- [x] Auto-update timestamp triggers
- [x] Auto-generate redemption code trigger
- [x] Single active pause constraint
- [x] Default VIP tiers seeded
- [x] Helper functions created
- [x] Admin views created
- [x] Service role permissions granted
