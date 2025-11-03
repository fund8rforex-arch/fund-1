# Mini Challenges API Documentation

## Overview

The Mini Challenges system provides free mini trading challenges that allow users to prove their trading skills. Upon successful completion, users receive exclusive discount offers for paid challenges.

**Base URL:** `/api/mini-challenges`

**Authentication:** All endpoints require authenticated user credentials (user_id)

---

## Endpoints

### 1. List Templates

Get all active mini challenge templates.

**Endpoint:** `GET /api/mini-challenges/templates`

**Access:** Public

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "template_name": "7-Day Mini Challenge",
      "description": "Prove your trading skills...",
      "duration_days": 7,
      "initial_balance": 10000.00,
      "profit_target_pct": 8.00,
      "profit_target_amount": 800.00,
      "max_daily_loss_pct": 5.00,
      "max_total_loss_pct": 10.00,
      "min_trading_days": 3,
      "conversion_offer_pct": 20,
      "is_active": true
    }
  ]
}
```

---

### 2. Get Template Details

Get a specific template by ID.

**Endpoint:** `GET /api/mini-challenges/templates/:id`

**Access:** Public

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "template_name": "7-Day Mini Challenge",
    "description": "...",
    "duration_days": 7,
    "initial_balance": 10000.00,
    "profit_target_pct": 8.00,
    "profit_target_amount": 800.00,
    "max_daily_loss_pct": 5.00,
    "max_total_loss_pct": 10.00,
    "min_trading_days": 3,
    "conversion_offer_pct": 20
  }
}
```

---

### 3. Enroll User

Enroll a user in a mini challenge.

**Endpoint:** `POST /api/mini-challenges/enroll`

**Access:** Authenticated

**Request Body:**
```json
{
  "user_id": "uuid",
  "template_id": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Successfully enrolled in mini challenge",
  "data": {
    "run": {
      "id": "uuid",
      "user_id": "uuid",
      "template_id": "uuid",
      "status": "active",
      "start_at": "2025-01-01T00:00:00Z",
      "end_at": "2025-01-08T00:00:00Z",
      "initial_balance": 10000.00,
      "current_balance": 10000.00,
      "profit_loss": 0
    },
    "template": { ... },
    "credentials": {
      "login": "MINI1234567890",
      "password": "generated_password",
      "server": "MiniChallenge-Demo"
    }
  }
}
```

**Error Responses:**
- `409 Conflict`: User already has an active mini challenge
- `404 Not Found`: Template not found

---

### 4. Get Active Run

Get the active mini challenge run for a user.

**Endpoint:** `GET /api/mini-challenges/active?user_id=uuid`

**Access:** Authenticated

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "user_id": "uuid",
    "template_id": "uuid",
    "status": "active",
    "start_at": "2025-01-01T00:00:00Z",
    "end_at": "2025-01-08T00:00:00Z",
    "mt5_login": "MINI1234567890",
    "mt5_password": "generated_password",
    "mt5_server": "MiniChallenge-Demo",
    "initial_balance": 10000.00,
    "current_balance": 10500.00,
    "profit_loss": 500.00,
    "mini_challenge_templates": { ... }
  }
}
```

---

### 5. Get Run Progress

Get progress history for a mini challenge run.

**Endpoint:** `GET /api/mini-challenges/progress/:runId?user_id=uuid`

**Access:** Authenticated

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "run_id": "uuid",
      "timestamp": "2025-01-01T12:00:00Z",
      "balance": 10500.00,
      "equity": 10500.00,
      "profit_loss": 500.00,
      "daily_drawdown_pct": 0.5,
      "max_drawdown_pct": 1.2,
      "trade_count": 15,
      "trading_days": 1
    }
  ]
}
```

---

### 6. Submit Trade Update

Submit trade update for manual/log ingestion.

**Endpoint:** `POST /api/mini-challenges/trades`

**Access:** Authenticated

**Request Body:**
```json
{
  "run_id": "uuid",
  "user_id": "uuid",
  "trade_data": {
    "balance": 10500.00,
    "equity": 10500.00,
    "daily_drawdown_pct": 0.5,
    "max_drawdown_pct": 1.2,
    "trade_count": 15,
    "trading_days": 1,
    "metadata": {}
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Trade update submitted successfully",
  "data": {
    "progress": { ... },
    "ruleCheck": {
      "passed": true,
      "completed": false,
      "violations": []
    }
  }
}
```

**Rule Check Results:**
- If profit target reached: `{ passed: true, completed: true, reason: "Profit target reached!" }`
- If rule violated: `{ passed: false, failed: true, violations: [...], reason: "..." }`
- Normal progress: `{ passed: true, violations: [] }`

---

### 7. Get Run Status

Get detailed status of a mini challenge run.

**Endpoint:** `GET /api/mini-challenges/status/:runId?user_id=uuid`

**Access:** Authenticated

**Response:**
```json
{
  "success": true,
  "data": {
    "run": { ... },
    "template": { ... },
    "latestProgress": { ... },
    "progressHistory": [ ... ],
    "offer": {
      "id": "uuid",
      "discount_pct": 20,
      "expires_at": "2025-02-01T00:00:00Z"
    },
    "daysRemaining": 5,
    "isExpired": false
  }
}
```

---

### 8. Get User Offers

Get available conversion offers for a user.

**Endpoint:** `GET /api/mini-challenges/offers?user_id=uuid`

**Access:** Authenticated

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "run_id": "uuid",
      "user_id": "uuid",
      "offer_type": "upgrade_discount",
      "discount_pct": 20,
      "issued_at": "2025-01-08T00:00:00Z",
      "expires_at": "2025-02-08T00:00:00Z",
      "is_redeemed": false,
      "mini_challenge_runs": {
        "id": "uuid",
        "completed_at": "2025-01-08T00:00:00Z",
        "profit_loss": 850.00,
        "mini_challenge_templates": {
          "template_name": "7-Day Mini Challenge",
          "description": "..."
        }
      }
    }
  ]
}
```

---

### 9. Redeem Offer

Redeem a 20% upgrade offer and create a paid challenge.

**Endpoint:** `POST /api/mini-challenges/redeem-offer`

**Access:** Authenticated

**Request Body:**
```json
{
  "offer_id": "uuid",
  "user_id": "uuid",
  "challenge_type_id": "uuid",
  "account_size": 10000
}
```

**Response:**
```json
{
  "success": true,
  "message": "Offer redeemed successfully",
  "data": {
    "userChallenge": {
      "id": "uuid",
      "user_id": "uuid",
      "challenge_type_id": "uuid",
      "account_size": 10000,
      "amount_paid": 80.00,
      "status": "active"
    },
    "discountApplied": 20,
    "amountPaid": 80.00,
    "originalPrice": 100.00
  }
}
```

**Error Responses:**
- `409 Conflict`: Offer already redeemed
- `404 Not Found`: Offer not found or expired

---

### 10. Complete Run (Admin/Testing)

Manually complete a mini challenge run.

**Endpoint:** `POST /api/mini-challenges/complete/:runId`

**Access:** Authenticated (Admin)

**Request Body:**
```json
{
  "profit_target_met": true
}
```

**Response:**
```json
{
  "success": true,
  "message": "Run completed successfully",
  "data": {
    "completed": true
  }
}
```

---

### 11. Auto-Complete Expired Runs (Cron)

Scheduled job to auto-complete expired runs and generate offers.

**Endpoint:** `POST /api/mini-challenges/cron/auto-complete`

**Access:** System/Cron (requires API key in production)

**Response:**
```json
{
  "success": true,
  "message": "Auto-completion job executed successfully",
  "data": {
    "success": true
  }
}
```

---

## Run Statuses

- `active` - Challenge is currently active
- `completed` - Challenge completed (may or may not have met profit target)
- `failed` - Challenge failed due to rule violation
- `expired` - Challenge time limit expired
- `converted` - User redeemed the offer and created a paid challenge

---

## Rules Enforced

1. **Profit Target**: User must reach the profit target amount
2. **Daily Drawdown**: Cannot exceed max daily loss percentage
3. **Max Drawdown**: Cannot exceed max total loss percentage
4. **Min Trading Days**: Must trade on minimum number of days (informational)

---

## Email Notifications

The system automatically sends emails for:

1. **Enrollment** - Welcome email with MT5 credentials and challenge details
2. **Completion** - Success email with offer details (if profit target met)
3. **Failure** - Failure notification with improvement tips
4. **Offer Issued** - Exclusive discount offer notification

---

## Typical Flow

1. User views available templates (`GET /templates`)
2. User enrolls in a challenge (`POST /enroll`)
3. User receives credentials and starts trading
4. System/User submits trade updates (`POST /trades`)
5. System checks rules on each update
6. If profit target reached: Run completes, offer generated
7. If rule violated: Run fails immediately
8. If time expires: Cron job marks as expired
9. User views offers (`GET /offers`)
10. User redeems offer for paid challenge (`POST /redeem-offer`)

---

## Integration Notes

### Monitoring Integration

The mini challenge service reuses the rule monitoring logic from `monitoringService.js`:
- Daily drawdown calculation
- Max drawdown calculation
- Rule violation detection
- Automatic failure on critical violations

### Scheduled Jobs

Set up a cron job to call the auto-complete endpoint periodically (recommended: every hour):

```bash
# Cron job example (runs every hour)
0 * * * * curl -X POST http://localhost:5000/api/mini-challenges/cron/auto-complete
```

Or use a task scheduler like node-cron in the backend:

```javascript
import cron from 'node-cron';
import miniChallengeService from './services/miniChallengeService.js';

// Run every hour
cron.schedule('0 * * * *', async () => {
  await miniChallengeService.autoCompleteExpiredRuns();
});
```

### Concurrency Protection

The `redeemOffer` endpoint includes concurrency protection to prevent double redemption:
- Uses database-level locking with `eq('is_redeemed', false)` check
- Rolls back user challenge creation if offer update fails
- Returns appropriate error if offer already redeemed

---

## Testing

### Manual Testing Script

```bash
# Set base URL
BASE_URL="http://localhost:5000/api/mini-challenges"
USER_ID="your-user-id-here"

# 1. List templates
curl "$BASE_URL/templates"

# 2. Enroll in challenge
TEMPLATE_ID="template-id-from-step-1"
curl -X POST "$BASE_URL/enroll" \
  -H "Content-Type: application/json" \
  -d '{"user_id":"'$USER_ID'","template_id":"'$TEMPLATE_ID'"}'

# 3. Get active run
curl "$BASE_URL/active?user_id=$USER_ID"

# 4. Submit trade update
RUN_ID="run-id-from-step-3"
curl -X POST "$BASE_URL/trades" \
  -H "Content-Type: application/json" \
  -d '{
    "run_id":"'$RUN_ID'",
    "user_id":"'$USER_ID'",
    "trade_data":{
      "balance":10800,
      "equity":10800,
      "daily_drawdown_pct":0.5,
      "max_drawdown_pct":1.0,
      "trade_count":20,
      "trading_days":3
    }
  }'

# 5. Get run status
curl "$BASE_URL/status/$RUN_ID?user_id=$USER_ID"

# 6. Get offers (after completion)
curl "$BASE_URL/offers?user_id=$USER_ID"
```

### Test Scenarios

#### Happy Path (Success)
1. Enroll user
2. Submit profitable trades
3. Reach profit target (e.g., 8% = $800)
4. Run auto-completes with offer
5. User views and redeems offer

#### Rule Breach Path (Failure)
1. Enroll user
2. Submit trade with high daily drawdown (> 5%)
3. Run fails immediately
4. User receives failure email

#### Expiration Path
1. Enroll user
2. Wait for duration to pass (or manually adjust end_at)
3. Run cron job
4. Run marked as expired

---

## Error Handling

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Error message here"
}
```

Common HTTP status codes:
- `200` - Success
- `400` - Bad request (missing parameters)
- `404` - Resource not found
- `409` - Conflict (e.g., already has active run, offer already redeemed)
- `500` - Server error

---

## Feature Flags

The mini challenge system can be disabled via environment variable:

```bash
MINI_CHALLENGE_ENABLED=false
```

When disabled, the service will still load but may return appropriate messages.

---

## Database Tables

The system uses four main tables:

1. **mini_challenge_templates** - Challenge definitions
2. **mini_challenge_runs** - User enrollments and run state
3. **mini_challenge_progress** - Trading progress history
4. **mini_challenge_offers** - Conversion offers

All tables have RLS (Row Level Security) enabled.

---

## Support

For issues or questions:
- Check the main backend README: `backend/README.md`
- Review database migration: `supabase/migrations/20251103000000_create_mini_challenges_schema.sql`
- Contact development team
