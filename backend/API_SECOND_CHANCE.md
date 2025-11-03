# Second Chance API Documentation

## Base URL
```
http://localhost:5000/api/second-chance
```

## Authentication
All endpoints require authentication. Pass the user's authentication token in the Authorization header:
```
Authorization: Bearer <token>
```

---

## User Endpoints

### Get User Offers

Get all offers available to a user.

**Endpoint:** `GET /offers/:userId`

**Query Parameters:**
- `status` (optional): Filter by status (pending, accepted, redeemed, expired)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "offer_type": "paid_retry",
      "discount_percentage": 50,
      "is_free": false,
      "status": "pending",
      "expires_at": "2024-11-10T00:00:00Z",
      "offer_reason": "Profit target missed by only 0.5%",
      "challenge_outcomes": {
        "outcome_status": "failed",
        "profit_percentage": 9.5,
        "profit_target": 10.0
      }
    }
  ]
}
```

### Accept Offer

Accept a pending offer.

**Endpoint:** `POST /offers/:offerId/accept`

**Request Body:**
```json
{
  "userId": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "accepted",
    "accepted_at": "2024-11-03T12:00:00Z"
  },
  "message": "Offer accepted successfully"
}
```

### Redeem Offer

Redeem an accepted offer by linking it to a new challenge.

**Endpoint:** `POST /offers/:offerId/redeem`

**Request Body:**
```json
{
  "userId": "uuid",
  "newChallengeId": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "redeemed",
    "redeemed_at": "2024-11-03T12:30:00Z",
    "new_challenge_id": "uuid"
  },
  "message": "Offer redeemed successfully"
}
```

### Pause Challenge

Request to pause an active challenge.

**Endpoint:** `POST /challenges/:challengeId/pause`

**Request Body:**
```json
{
  "userId": "uuid",
  "reason": "Need time to review strategy",
  "pauseFee": 50
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "challenge_id": "uuid",
    "pause_status": "active",
    "pause_start": "2024-11-03T12:00:00Z",
    "pause_end": "2024-11-05T12:00:00Z",
    "pause_duration_hours": 48,
    "pause_fee": 50,
    "fee_paid": false
  },
  "message": "Challenge paused successfully"
}
```

### Resume Challenge

Resume a paused challenge.

**Endpoint:** `POST /challenges/:challengeId/resume`

**Request Body:**
```json
{
  "userId": "uuid",
  "pauseId": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "pause_status": "completed",
    "resume_date": "2024-11-04T10:00:00Z",
    "auto_resumed": false
  },
  "message": "Challenge resumed successfully"
}
```

### Get Pause Status

Check if a challenge has an active pause.

**Endpoint:** `GET /challenges/:challengeId/pause-status`

**Response:**
```json
{
  "success": true,
  "data": {
    "hasPause": true,
    "pause": {
      "id": "uuid",
      "pause_status": "active",
      "pause_end": "2024-11-05T12:00:00Z"
    }
  }
}
```

### Purchase VIP Membership

Purchase a VIP membership.

**Endpoint:** `POST /vip/purchase`

**Request Body:**
```json
{
  "userId": "uuid",
  "tier": "premium",
  "purchasePrice": 299,
  "paymentTransactionId": "txn_123456",
  "expiryMonths": 12
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "tier": "premium",
    "status": "active",
    "quarterly_free_retries": 2,
    "modified_daily_loss_limit": 1.0,
    "modified_max_drawdown_limit": 2.0,
    "expiry_date": "2025-11-03T00:00:00Z"
  },
  "message": "VIP membership purchased successfully"
}
```

### Get VIP Status

Get user's VIP membership status.

**Endpoint:** `GET /vip/:userId`

**Response:**
```json
{
  "success": true,
  "data": {
    "hasVIP": true,
    "membership": {
      "id": "uuid",
      "tier": "premium",
      "status": "active",
      "quarterly_free_retries": 2,
      "retries_used_this_quarter": 1,
      "modified_daily_loss_limit": 1.0,
      "modified_max_drawdown_limit": 2.0,
      "expiry_date": "2025-11-03T00:00:00Z"
    }
  }
}
```

### Get Modified Limits

Get challenge limits with VIP benefits applied.

**Endpoint:** `GET /vip/:userId/limits`

**Query Parameters:**
- `baseLimits`: JSON string with base limits, e.g., `{"max_daily_loss":3.0,"max_drawdown":6.0}`

**Response:**
```json
{
  "success": true,
  "data": {
    "max_daily_loss": 4.0,
    "max_drawdown": 8.0,
    "vip_benefits_applied": true,
    "vip_tier": "premium"
  }
}
```

### Use VIP Free Retry

Use one of the quarterly free retries.

**Endpoint:** `POST /vip/:userId/use-retry`

**Response:**
```json
{
  "success": true,
  "message": "VIP free retry used successfully"
}
```

### Get Challenge Outcomes

Get challenge outcome history for a user.

**Endpoint:** `GET /outcomes/:userId`

**Query Parameters:**
- `limit` (optional): Number of results (default: 10)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "outcome_status": "failed",
      "profit_percentage": 9.5,
      "profit_target": 10.0,
      "near_miss_type": "profit_miss",
      "eligible_for_retry": true,
      "completion_date": "2024-11-03T10:00:00Z"
    }
  ]
}
```

---

## Admin Endpoints

All admin endpoints require admin authentication.

### List All Offers

**Endpoint:** `GET /admin/offers`

**Query Parameters:**
- `status` (optional): Filter by status
- `limit` (optional): Results per page (default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "offset": 0,
    "limit": 50,
    "total": 150
  }
}
```

### Update Offer

**Endpoint:** `PATCH /admin/offers/:offerId`

**Request Body:**
```json
{
  "status": "expired",
  "notes": "Manually expired by admin"
}
```

**Response:**
```json
{
  "success": true,
  "data": {...},
  "message": "Offer updated successfully"
}
```

### List VIP Members

**Endpoint:** `GET /admin/vip-members`

**Query Parameters:**
- `status` (optional): Filter by status
- `tier` (optional): Filter by tier
- `limit` (optional): Results per page (default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "offset": 0,
    "limit": 50,
    "total": 75
  }
}
```

### Update VIP Membership

**Endpoint:** `PATCH /admin/vip-members/:membershipId`

**Request Body:**
```json
{
  "tier": "elite",
  "expiry_date": "2026-11-03T00:00:00Z"
}
```

**Response:**
```json
{
  "success": true,
  "data": {...},
  "message": "VIP membership updated successfully"
}
```

### Get Statistics

**Endpoint:** `GET /admin/stats`

**Response:**
```json
{
  "success": true,
  "data": {
    "offers": {
      "byStatus": {
        "pending": 25,
        "accepted": 15,
        "redeemed": 10,
        "expired": 5
      },
      "byType": {
        "paid_retry": 30,
        "free_retry": 15,
        "extension": 10
      },
      "total": 55
    },
    "vip": {
      "byStatus": {
        "active": 50,
        "expired": 5
      },
      "byTier": {
        "basic": 20,
        "premium": 25,
        "elite": 10
      },
      "total": 55
    },
    "pauses": {
      "byStatus": {
        "active": 10,
        "completed": 30
      },
      "total": 40
    }
  }
}
```

---

## Error Responses

All endpoints return error responses in this format:

```json
{
  "success": false,
  "error": "Error message description"
}
```

### Common Error Codes

- `400` - Bad Request (missing required fields)
- `404` - Resource Not Found
- `500` - Internal Server Error

---

## Testing

### Using cURL

**Get offers:**
```bash
curl -X GET http://localhost:5000/api/second-chance/offers/USER_ID
```

**Accept offer:**
```bash
curl -X POST http://localhost:5000/api/second-chance/offers/OFFER_ID/accept \
  -H "Content-Type: application/json" \
  -d '{"userId":"USER_ID"}'
```

**Pause challenge:**
```bash
curl -X POST http://localhost:5000/api/second-chance/challenges/CHALLENGE_ID/pause \
  -H "Content-Type: application/json" \
  -d '{"userId":"USER_ID","reason":"Strategy review","pauseFee":50}'
```

**Purchase VIP:**
```bash
curl -X POST http://localhost:5000/api/second-chance/vip/purchase \
  -H "Content-Type: application/json" \
  -d '{"userId":"USER_ID","tier":"premium","purchasePrice":299,"paymentTransactionId":"txn_123"}'
```

### Using the Demo Script

Run the comprehensive demo:
```bash
node backend/demo-second-chance.js
```

---

## Integration Notes

1. **Checkout Flow**: See `backend/examples/checkout-integration.js` for examples of integrating offers into checkout
2. **VIP Benefits**: Use `secondChanceService.getModifiedLimits()` when checking challenge rules
3. **Auto-Resume**: Set up a cron job to call the `auto_resume_expired_pauses()` SQL function
4. **Quarterly Resets**: Call `reset_vip_quarterly_retries()` quarterly for VIP retry counter resets

---

## Rate Limits

All endpoints are subject to the global rate limit:
- 100 requests per 15 minutes per IP
