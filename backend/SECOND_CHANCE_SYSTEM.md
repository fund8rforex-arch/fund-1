# Second Chance System Documentation

## Overview

The Second Chance System provides traders with opportunities to retry challenges, pause progress, and access VIP benefits based on their performance and circumstances.

## Features

### 1. Near-Miss Retry Offers

Automatically generated offers for traders who come close to passing:

#### Profit Miss (<1% from target)
- **Offer**: Paid retry with 50% discount
- **Trigger**: Profit percentage within 1% of target
- **Example**: 9.5% achieved when 10% target → 50% off retry

#### Daily Loss Breach (<0.5% over limit)
- **Offer**: Free retry with stricter monitoring
- **Trigger**: Daily loss breach less than 0.5% over limit
- **Monitoring**: Reduced thresholds and early warnings

#### Last Day Failure
- **Offer**: 3-day extension (free)
- **Trigger**: Challenge fails on the last required trading day
- **Benefit**: Extra days to reach profit target

### 2. Progress Preservation (Pause)

Allows traders to pause their challenge for a 48-hour window:

- **Duration**: 48 hours
- **Fee**: Base fee (configurable, default $50)
- **Restrictions**: Only one active pause per challenge
- **Auto-resume**: Automatically resumes after 48 hours

### 3. VIP Memberships

Premium memberships with enhanced trading limits and benefits:

#### Tiers

**Basic Tier**
- Daily Loss Buffer: +0.5%
- Max Drawdown Buffer: +1.0%
- Quarterly Free Retries: 1

**Premium Tier**
- Daily Loss Buffer: +1.0%
- Max Drawdown Buffer: +2.0%
- Quarterly Free Retries: 2

**Elite Tier**
- Daily Loss Buffer: +1.5%
- Max Drawdown Buffer: +3.0%
- Quarterly Free Retries: 3

## Database Schema

### Tables

#### `challenge_outcomes`
Tracks challenge completion with detailed metrics for second chance evaluation.

```sql
- id: uuid
- user_id: uuid
- challenge_id: uuid
- outcome_status: text (passed, failed, abandoned)
- profit_percentage: numeric
- profit_target: numeric
- near_miss_type: text
- eligible_for_retry: boolean
```

#### `near_miss_offers`
Stores retry and discount offers for eligible challenges.

```sql
- id: uuid
- user_id: uuid
- offer_type: text (paid_retry, free_retry, extension, discount)
- discount_percentage: numeric
- status: text (pending, accepted, redeemed, expired)
- expires_at: timestamptz
```

#### `progress_preservation`
Manages challenge pauses.

```sql
- id: uuid
- user_id: uuid
- challenge_id: uuid
- pause_status: text (active, completed, cancelled)
- pause_duration_hours: int
- pause_fee: numeric
```

#### `vip_memberships`
Tracks VIP membership details and benefits.

```sql
- id: uuid
- user_id: uuid
- tier: text (basic, premium, elite)
- quarterly_free_retries: int
- modified_daily_loss_limit: numeric
- status: text (active, expired, cancelled)
```

## API Endpoints

### User Endpoints

#### Get User Offers
```
GET /api/second-chance/offers/:userId?status=pending
```

#### Accept Offer
```
POST /api/second-chance/offers/:offerId/accept
Body: { userId }
```

#### Redeem Offer
```
POST /api/second-chance/offers/:offerId/redeem
Body: { userId, newChallengeId }
```

#### Pause Challenge
```
POST /api/second-chance/challenges/:challengeId/pause
Body: { userId, reason, pauseFee }
```

#### Resume Challenge
```
POST /api/second-chance/challenges/:challengeId/resume
Body: { userId, pauseId }
```

#### Get Pause Status
```
GET /api/second-chance/challenges/:challengeId/pause-status
```

#### Purchase VIP
```
POST /api/second-chance/vip/purchase
Body: { userId, tier, purchasePrice, paymentTransactionId }
```

#### Get VIP Status
```
GET /api/second-chance/vip/:userId
```

#### Get Modified Limits
```
GET /api/second-chance/vip/:userId/limits?baseLimits={"max_daily_loss":3.0}
```

### Admin Endpoints

#### List All Offers
```
GET /api/second-chance/admin/offers?status=pending&limit=50
```

#### Update Offer
```
PATCH /api/second-chance/admin/offers/:offerId
Body: { status, ... }
```

#### List VIP Members
```
GET /api/second-chance/admin/vip-members?tier=premium
```

#### Update VIP Membership
```
PATCH /api/second-chance/admin/vip-members/:membershipId
Body: { status, tier, ... }
```

#### Get Statistics
```
GET /api/second-chance/admin/stats
```

## Service Integration

### Recording Challenge Outcomes

The `secondChanceService.recordOutcome()` method is called automatically when:
- A challenge fails (triggered by `monitoringService.handleRuleViolations`)
- A challenge passes (triggered by `monitoringService.handleProfitTargetReached`)

Example:
```javascript
await secondChanceService.recordOutcome({
  userId: 'uuid',
  challengeId: 'uuid',
  outcomeStatus: 'failed',
  finalBalance: 10950,
  initialBalance: 10000,
  profitPercentage: 9.5,
  profitTarget: 10.0,
  maxDailyLossBreach: 0,
  maxDrawdownBreach: 0,
  consistencyScore: 85,
  tradingDaysCompleted: 5,
  tradingDaysRequired: 5,
  failureReason: 'Did not reach profit target',
  failedOnLastDay: false
});
```

### VIP Limit Modifications

When checking challenge rules, call `getModifiedLimits()` for VIP users:

```javascript
const baseLimits = {
  max_daily_loss: 3.0,
  max_drawdown: 6.0
};

const limits = await secondChanceService.getModifiedLimits(userId, baseLimits);
// Returns modified limits if user has active VIP membership
```

## Email Notifications

Email stubs are implemented for:
- Offer creation notifications
- Pause start/end notifications
- VIP welcome emails
- VIP benefit usage confirmations

These will be completed in separate email sequence tickets.

## Testing

### Run Unit Tests
```bash
npm test backend/tests/secondChance.test.js
```

### Run Demo Script
```bash
node backend/demo-second-chance.js
```

The demo script demonstrates:
- All three near-miss scenarios
- Pause creation and validation
- VIP membership creation and limit modifications
- Offer acceptance flow

## Configuration

Service configuration constants in `secondChanceService.js`:

```javascript
PROFIT_MISS_THRESHOLD = 1.0          // Percent
DAILY_LOSS_NEAR_MISS_THRESHOLD = 0.5 // Percent
PAID_RETRY_DISCOUNT = 50             // Percent
OFFER_EXPIRY_DAYS = 7                // Days
EXTENSION_DAYS = 3                   // Days
PAUSE_DURATION_HOURS = 48            // Hours
PAUSE_BASE_FEE = 50                  // USD
```

## Automated Maintenance

### Auto-resume Expired Pauses
Call this function periodically (e.g., via cron job):
```sql
SELECT auto_resume_expired_pauses();
```

### Reset Quarterly VIP Retries
Call this function quarterly:
```sql
SELECT reset_vip_quarterly_retries();
```

## Future Enhancements

- [ ] Complete email notification templates
- [ ] Integrate with payment processing for pause fees
- [ ] Add analytics dashboard for second chance metrics
- [ ] Implement A/B testing for offer types
- [ ] Add user preference settings for offer notifications
- [ ] Create admin UI for manual offer adjustments
- [ ] Add referral bonuses for VIP members
- [ ] Implement tiered discount structures

## Error Handling

The system includes comprehensive error handling:
- Duplicate pause prevention
- Offer expiration checks
- VIP retry limit enforcement
- Transaction isolation for offer acceptance
- Graceful degradation if email sending fails

All errors are logged with context for debugging.

## Security Considerations

- RLS policies enforce user data isolation
- Admin endpoints should be protected with authentication middleware
- Payment transaction IDs should be validated
- Offer redemption should verify user ownership
- VIP modifications require admin privileges

## Support

For questions or issues with the Second Chance System:
1. Check this documentation
2. Review test files for usage examples
3. Run the demo script to see the system in action
4. Check logs for detailed error messages
