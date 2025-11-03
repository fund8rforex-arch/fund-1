# Subscription System Guide

## Overview

The subscription system allows users to purchase monthly, annual, or lifetime subscriptions that provide benefits such as:
- Challenge fee waivers
- Unlimited or capped retry attempts
- VIP tier access with extended deadlines and increased loss limits
- Priority support

## Architecture

### Database Tables

#### 1. `subscription_products`
Defines available subscription products (SKUs) with pricing and benefits.

**Fields:**
- `sku`: Unique product identifier
- `name`: Display name
- `plan_type`: basic, pro, vip, unlimited
- `billing_period`: monthly, annual, lifetime
- `price`: Product price
- `benefits`: JSON configuration of included benefits
- `applicable_challenge_types`: Filter by challenge type (null = all)
- `applicable_account_sizes`: Filter by account size (null = all)

#### 2. `subscription_enrollments`
Tracks user subscriptions.

**Fields:**
- `user_id`: User who owns the subscription
- `product_id`: Reference to subscription product
- `transaction_id`: Reference to payment transaction
- `status`: active, expired, cancelled, suspended
- `start_date`: Subscription start date
- `expires_at`: Subscription expiration date
- `auto_renew`: Whether subscription auto-renews

#### 3. `subscription_benefits`
Tracks benefit usage for each enrollment.

**Fields:**
- `enrollment_id`: Reference to enrollment
- `user_challenge_id`: Challenge where benefit was used
- `benefit_type`: fee_waiver, retry, vip_access, priority_support
- `usage_count`: Number of times benefit has been used
- `usage_limit`: Maximum uses (null = unlimited)

#### 4. `vip_memberships`
VIP tier memberships with additional perks.

**Fields:**
- `user_id`: User with VIP status
- `enrollment_id`: Reference to subscription
- `tier`: gold, platinum, diamond
- `extended_deadline_days`: Additional days for challenge completion
- `increased_loss_limit_percent`: Additional loss limit percentage
- `priority_support`: Boolean flag
- `dedicated_account_manager`: Boolean flag

### Additional Fields on `user_challenges`
- `enrollment_id`: Links challenge to subscription enrollment
- `retry_attempt`: Tracks which retry attempt this is (0 = first attempt)
- `benefit_applied`: Whether subscription benefit was applied

## API Endpoints

### Product Management

#### GET `/api/subscriptions/products`
List all active subscription products.

**Query Parameters:**
- `plan_type` (optional): Filter by plan type
- `challenge_type` (optional): Filter by applicable challenge type
- `account_size` (optional): Filter by applicable account size

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "sku": "SUB-PRO-MONTHLY",
      "name": "Pro Monthly",
      "description": "Monthly subscription with unlimited retries",
      "plan_type": "pro",
      "billing_period": "monthly",
      "price": 99.99,
      "currency": "USD",
      "benefits": {
        "fee_waiver": true,
        "retries": "unlimited"
      }
    }
  ]
}
```

#### GET `/api/subscriptions/products/:sku`
Get a specific product by SKU.

### Purchasing

#### POST `/api/subscriptions/purchase`
Initiate a subscription purchase.

**Request Body:**
```json
{
  "user_id": "uuid",
  "product_id": "uuid",
  "payment_method": "stripe"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "enrollment": { ... },
    "transaction": { ... },
    "product": { ... },
    "payment_required": true,
    "amount": 99.99,
    "currency": "USD"
  }
}
```

#### POST `/api/subscriptions/confirm-payment`
Confirm payment for a subscription.

**Request Body:**
```json
{
  "transaction_id": "uuid",
  "payment_gateway_id": "pi_xxx",
  "payment_gateway_response": { ... }
}
```

### User Subscriptions

#### GET `/api/subscriptions/enrollments/:userId`
Get all enrollments for a user.

**Query Parameters:**
- `status` (optional): Filter by status

#### GET `/api/subscriptions/active/:userId`
Get the active subscription for a user.

**Query Parameters:**
- `challenge_type` (optional): Filter by challenge type
- `account_size` (optional): Filter by account size

**Response:**
```json
{
  "success": true,
  "has_active": true,
  "data": {
    "enrollment_id": "uuid",
    "product_id": "uuid",
    "plan_type": "pro",
    "benefits": { ... },
    "expires_at": "2024-12-31T23:59:59Z"
  }
}
```

### Benefit Management

#### POST `/api/subscriptions/consume-benefit`
Consume a subscription benefit.

**Request Body:**
```json
{
  "enrollment_id": "uuid",
  "user_challenge_id": "uuid",
  "benefit_type": "fee_waiver"
}
```

#### GET `/api/subscriptions/benefits/:enrollmentId`
Get all benefit usage records for an enrollment.

### Cancellation

#### POST `/api/subscriptions/cancel`
Cancel a subscription.

**Request Body:**
```json
{
  "enrollment_id": "uuid",
  "cancellation_reason": "User requested cancellation"
}
```

### VIP Management

#### GET `/api/subscriptions/vip/:userId`
Get VIP membership for a user.

**Response:**
```json
{
  "success": true,
  "is_vip": true,
  "data": {
    "tier": "gold",
    "extended_deadline_days": 7,
    "increased_loss_limit_percent": 1.0,
    "priority_support": true,
    "expires_at": "2024-12-31T23:59:59Z"
  }
}
```

### Admin Endpoints

#### GET `/api/subscriptions/admin/metrics`
Get subscription metrics (admin only).

#### POST `/api/subscriptions/admin/expire-subscriptions`
Manually trigger subscription expiry check (admin only).

## Challenge Purchase Integration

When a user purchases a challenge, the system automatically:

1. Checks for active subscriptions matching the challenge type and account size
2. Applies fee waiver if included in subscription benefits
3. Tracks retry attempts and applies retry benefits if available
4. Links the challenge to the subscription enrollment
5. Consumes the benefit and updates usage counters
6. Logs the benefit usage in audit logs
7. Checks for VIP membership and applies extended perks

**Example: Challenge Purchase with Subscription**

```javascript
// Request
POST /api/challenges/purchase
{
  "user_id": "uuid",
  "challenge_code": "2STEP",
  "account_size": 10000,
  "is_retry": false
}

// Response with active subscription
{
  "success": true,
  "data": { ... },
  "subscription_applied": true,
  "amount_charged": 0,
  "original_amount": 199.99,
  "vip_tier": "gold"
}
```

## Automated Expiry System

The subscription service runs scheduled jobs to:

### Expiry Check (every 60 minutes)
- Finds subscriptions where `expires_at <= now()`
- Updates status to 'expired'
- Expires associated VIP memberships
- Sends expiry notification emails

### Upcoming Expiry Notifications (every 24 hours)
- Finds subscriptions expiring within 7 days
- Sends reminder emails with renewal links

## Database Functions

### `get_active_subscription(user_id, challenge_type, account_size)`
Returns the active subscription for a user, optionally filtered by challenge type and account size.

### `consume_subscription_benefit(enrollment_id, user_challenge_id, benefit_type)`
Consumes a benefit and updates usage counters. Returns success/failure with usage details.

### `expire_subscriptions()`
Expires all subscriptions past their expiration date. Returns count and IDs of expired subscriptions.

## Default Products

The system comes with 5 default products:

1. **Basic Monthly** - $49.99/month - 3 retries per account size
2. **Pro Monthly** - $99.99/month - Unlimited retries
3. **VIP Gold Annual** - $999.99/year - Unlimited retries + 7 day deadline extension + 1% increased loss limit
4. **VIP Platinum Annual** - $1,999.99/year - Unlimited retries + 14 day deadline extension + 2% increased loss limit
5. **Unlimited Lifetime** - $2,999.99 one-time - Lifetime unlimited retries

## Testing

Run the test script:
```bash
cd backend
node test-subscription-system.js
```

This will:
1. Create a test user
2. Fetch products
3. Simulate a purchase
4. Test benefit consumption
5. Test expiry logic
6. Verify all functionality

## Integration Examples

### Frontend: Check for Active Subscription
```javascript
const response = await fetch(`/api/subscriptions/active/${userId}`);
const { has_active, data } = await response.json();

if (has_active) {
  console.log(`User has ${data.plan_type} subscription`);
  console.log(`Expires: ${data.expires_at}`);
}
```

### Frontend: Purchase Subscription
```javascript
const response = await fetch('/api/subscriptions/purchase', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    user_id: userId,
    product_id: productId,
    payment_method: 'stripe'
  })
});

const { data } = await response.json();
// Process payment with Stripe using data.amount
// Then confirm payment
await fetch('/api/subscriptions/confirm-payment', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    transaction_id: data.transaction.id,
    payment_gateway_id: stripePaymentId,
    payment_gateway_response: stripeResponse
  })
});
```

### Frontend: Display VIP Badge
```javascript
const response = await fetch(`/api/subscriptions/vip/${userId}`);
const { is_vip, data } = await response.json();

if (is_vip) {
  displayVIPBadge(data.tier); // gold, platinum, diamond
}
```

## Security

- All endpoints use Row Level Security (RLS)
- Users can only view/modify their own subscriptions
- Admin endpoints check for admin role in user metadata
- Benefit consumption is tracked and validated
- All actions are logged in audit_logs table

## Email Notifications

The system sends emails for:
- Subscription purchased (with receipt/invoice)
- Subscription expiring soon (7 days before)
- Subscription expired
- VIP membership activated

## Audit Logging

All subscription actions are logged:
- `subscription_payment_confirmed`
- `subscription_benefit_consumed`
- `subscription_benefit_used` (in challenge purchase)
- `subscription_cancelled`

## Future Enhancements

- Auto-renewal with payment method on file
- Proration for plan upgrades/downgrades
- Gift subscriptions
- Referral bonuses for subscription purchases
- Usage analytics dashboard
- Custom benefit packages
