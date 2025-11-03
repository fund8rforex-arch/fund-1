# Subscription Schema Documentation

## Overview
This document describes the subscription plan schema implemented for the Fund8r platform, supporting monthly, quarterly, and VIP subscription tiers with unlimited retry functionality.

## Database Migration
**File**: `supabase/migrations/20251103092104_create_subscription_offers.sql`

## Tables Created

### 1. subscription_products
Stores available subscription plan offerings.

**Columns**:
- `id` (UUID, PK): Unique product identifier
- `name` (TEXT): Product display name
- `plan_type` (TEXT): Enum of 'classic_monthly', 'classic_quarterly', 'vip'
- `account_size` (NUMERIC): Account size (constraint: ≥ $5,000)
- `duration_days` (INTEGER): Subscription duration in days
- `price_usd` (NUMERIC): Price in USD
- `retry_policy` (JSONB): Retry rules and limits
- `is_active` (BOOLEAN): Whether product is available for purchase
- `description` (TEXT): Product description
- `features` (JSONB): Array of feature strings
- `created_at`, `updated_at` (TIMESTAMPTZ): Timestamps

**Indexes**:
- `idx_subscription_products_plan_type` on `plan_type`
- `idx_subscription_products_account_size` on `account_size`
- `idx_subscription_products_active` on `is_active`
- `idx_subscription_products_price` on `price_usd`

### 2. subscription_enrollments
Tracks user subscription purchases and lifecycle.

**Columns**:
- `id` (UUID, PK): Unique enrollment identifier
- `user_id` (UUID, FK): References auth.users
- `product_id` (UUID, FK): References subscription_products
- `purchased_at` (TIMESTAMPTZ): Purchase timestamp
- `expires_at` (TIMESTAMPTZ): Auto-calculated expiration date
- `status` (TEXT): Enum of 'active', 'expired', 'cancelled', 'pending'
- `payment_reference` (TEXT): Payment transaction reference
- `payment_amount` (NUMERIC): Actual amount paid
- `payment_method` (TEXT): Payment method used
- `auto_renew` (BOOLEAN): Auto-renewal flag
- `cancelled_at` (TIMESTAMPTZ): Cancellation timestamp
- `cancellation_reason` (TEXT): Reason for cancellation
- `metadata` (JSONB): Additional enrollment data
- `created_at`, `updated_at` (TIMESTAMPTZ): Timestamps

**Indexes**:
- `idx_subscription_enrollments_user_id` on `user_id`
- `idx_subscription_enrollments_product_id` on `product_id`
- `idx_subscription_enrollments_status` on `status`
- `idx_subscription_enrollments_expires_at` on `expires_at`
- `idx_subscription_enrollments_purchased_at` on `purchased_at`

**Trigger**: `set_subscription_expiry_trigger` - Auto-calculates `expires_at` based on `purchased_at` + `duration_days`

### 3. subscription_benefits
Tracks usage of subscription benefits (retries, extended deadlines, etc.).

**Columns**:
- `id` (UUID, PK): Unique benefit identifier
- `enrollment_id` (UUID, FK): References subscription_enrollments
- `benefit_type` (TEXT): Enum of 'unlimited_retries', 'extended_deadline', 'priority_support', 'vip_coaching', 'advanced_analytics', 'custom_rules'
- `usage_limit` (INTEGER): Max uses (NULL = unlimited)
- `used_count` (INTEGER): Current usage count
- `metadata` (JSONB): Additional benefit data
- `created_at`, `updated_at` (TIMESTAMPTZ): Timestamps

**Indexes**:
- `idx_subscription_benefits_enrollment_id` on `enrollment_id`
- `idx_subscription_benefits_benefit_type` on `benefit_type`

**Constraint**: Unique combination of `(enrollment_id, benefit_type)`

## Seeded Data

### Classic Monthly Plans (30 days)
| Account Size | Price | Features |
|--------------|-------|----------|
| $5,000 | $97 | Unlimited retries, Instant retry, Standard support |
| $10,000 | $147 | Unlimited retries, Instant retry, Standard support |
| $25,000 | $247 | Unlimited retries, Instant retry, Standard support |
| $50,000 | $347 | Unlimited retries, Instant retry, Standard support |
| $100,000 | $447 | Unlimited retries, Instant retry, Standard support |
| $200,000 | $597 | Unlimited retries, Instant retry, Standard support |

### Classic Quarterly Plans (90 days)
| Account Size | Price | Savings | Features |
|--------------|-------|---------|----------|
| $5,000 | $247 | 15% | Unlimited retries, Instant retry, Standard support |
| $10,000 | $347 | 21% | Unlimited retries, Instant retry, Standard support |
| $25,000 | $597 | 19% | Unlimited retries, Instant retry, Standard support |
| $50,000 | $847 | 18% | Unlimited retries, Instant retry, Standard support |
| $100,000 | $1,097 | 18% | Unlimited retries, Instant retry, Standard support |
| $200,000 | $1,497 | 16% | Unlimited retries, Instant retry, Standard support |

### VIP Plans (30 days)
| Account Size | Price | Features |
|--------------|-------|----------|
| $25,000 | $997 | Unlimited retries, Priority support, VIP coaching, Extended deadlines, Advanced analytics |
| $50,000 | $1,497 | Unlimited retries, Priority support, VIP coaching, Extended deadlines, Advanced analytics |
| $100,000 | $1,997 | Unlimited retries, Priority support, VIP coaching, Extended deadlines, Advanced analytics, Custom rules |
| $200,000 | $2,997 | Unlimited retries, Priority support, VIP coaching, Extended deadlines, Advanced analytics, Custom rules, Dedicated account manager |

## Row Level Security (RLS)

### subscription_products
- **Public Read**: Anyone can view active products
- **Service Role**: Full access

### subscription_enrollments
- **User Read**: Users can view their own enrollments
- **User Insert**: Users can create their own enrollments
- **User Update**: Users can update their own enrollments
- **Admin Read**: Admins can view all enrollments
- **Service Role**: Full access

### subscription_benefits
- **User Read**: Users can view benefits for their enrollments
- **User Update**: Users can update benefits for their enrollments
- **Admin Read**: Admins can view all benefits
- **Service Role**: Full access

## Helper Functions

### 1. `get_user_active_subscriptions(p_user_id UUID)`
Returns active subscriptions for a specific user with days remaining.

**Returns**: enrollment_id, product_name, plan_type, account_size, purchased_at, expires_at, days_remaining, status

### 2. `get_all_subscription_enrollments_for_admin()`
Admin-only function to retrieve all subscription enrollments.

**Returns**: enrollment_id, user_id, user_email, product_name, plan_type, account_size, price_usd, purchased_at, expires_at, status, payment_reference, auto_renew

**Access**: Requires admin role via `admin_roles` table

### 3. `check_user_subscription_for_account_size(p_user_id UUID, p_account_size NUMERIC)`
Checks if user has an active subscription for a specific account size.

**Returns**: BOOLEAN

### 4. `get_billing_summary_with_subscriptions(p_user_id UUID)`
Extended version of billing summary including subscription data.

**Returns**: total_spent, total_payouts, total_refunds, transaction_count, last_transaction_date, active_subscriptions_count, total_subscription_spend

## Admin Reporting Views

### 1. `active_subscription_enrollments`
View of all active subscriptions with user details and days remaining.

### 2. `subscription_revenue_summary`
Aggregated revenue data grouped by plan type and account size.

**Columns**: plan_type, account_size, enrollment_count, total_revenue, avg_payment, active_count, expired_count, cancelled_count

## Integration Points

### Existing Billing System
- Compatible with existing `transactions` table
- Transaction type 'SUBSCRIPTION' already exists in enum
- Can be used to track subscription purchases alongside challenge purchases

### Future Integration with checkout_addons
- Product IDs can be referenced for bundling subscriptions with addons
- Ready for second-chance schema integration

## Usage Examples

### Query active subscriptions for a user
```sql
SELECT * FROM get_user_active_subscriptions('user-uuid-here');
```

### Check if user has subscription for specific account size
```sql
SELECT check_user_subscription_for_account_size('user-uuid-here', 25000);
```

### Admin: View all active enrollments
```sql
SELECT * FROM active_subscription_enrollments;
```

### Admin: View revenue summary
```sql
SELECT * FROM subscription_revenue_summary;
```

### Create a subscription enrollment
```sql
INSERT INTO subscription_enrollments (user_id, product_id, payment_amount, payment_method, payment_reference)
VALUES (
  'user-uuid-here',
  (SELECT id FROM subscription_products WHERE plan_type = 'classic_monthly' AND account_size = 25000 LIMIT 1),
  247.00,
  'stripe',
  'pi_xxxxxxxxxxxxxx'
);
-- expires_at is automatically calculated by trigger
```

### Track benefit usage
```sql
-- Create benefit entry
INSERT INTO subscription_benefits (enrollment_id, benefit_type, usage_limit, used_count)
VALUES ('enrollment-uuid-here', 'unlimited_retries', NULL, 0);

-- Increment usage
UPDATE subscription_benefits
SET used_count = used_count + 1
WHERE enrollment_id = 'enrollment-uuid-here' AND benefit_type = 'unlimited_retries';
```

## Constraints and Validations

1. **Account Size**: Must be ≥ $5,000
2. **Duration**: Must be > 0 days
3. **Price**: Must be ≥ 0
4. **Plan Type**: Must be one of: 'classic_monthly', 'classic_quarterly', 'vip'
5. **Status**: Must be one of: 'active', 'expired', 'cancelled', 'pending'
6. **Benefit Type**: Must be one of: 'unlimited_retries', 'extended_deadline', 'priority_support', 'vip_coaching', 'advanced_analytics', 'custom_rules'
7. **Expiry Calculation**: Automatically derived from purchase date + duration
8. **Unique Benefits**: One benefit type per enrollment

## Monitoring and Maintenance

### Check expired subscriptions
```sql
UPDATE subscription_enrollments
SET status = 'expired'
WHERE status = 'active' AND expires_at < NOW();
```

### View expiring soon (within 7 days)
```sql
SELECT * FROM active_subscription_enrollments
WHERE days_remaining <= 7
ORDER BY days_remaining ASC;
```

### Revenue analysis
```sql
SELECT 
  DATE_TRUNC('month', purchased_at) as month,
  plan_type,
  COUNT(*) as enrollment_count,
  SUM(payment_amount) as revenue
FROM subscription_enrollments
WHERE status != 'cancelled'
GROUP BY month, plan_type
ORDER BY month DESC, plan_type;
```
