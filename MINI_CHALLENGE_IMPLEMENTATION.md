# Mini Challenge Backend Implementation

## Overview

This document describes the complete implementation of the Mini Challenge backend system, which provides free mini trading challenges that convert users to paid challenges through exclusive discount offers.

## Files Created/Modified

### New Files

1. **Database Migration**
   - `supabase/migrations/20251103000000_create_mini_challenges_schema.sql`
   - Creates tables: `mini_challenge_templates`, `mini_challenge_runs`, `mini_challenge_progress`, `mini_challenge_offers`
   - Includes RLS policies, indexes, and helper functions
   - Seeds 3 default templates (7-day, 3-day, 14-day challenges)

2. **Service Layer**
   - `backend/services/miniChallengeService.js`
   - Core business logic for mini challenges
   - Methods: enrollment, progress tracking, rule checking, offer generation, redemption
   - Integrates with existing rule monitoring patterns

3. **API Routes**
   - `backend/routes/miniChallenges.js`
   - RESTful endpoints for mini challenge operations
   - Full CRUD operations with proper error handling
   - Includes cron endpoint for scheduled jobs

4. **Documentation**
   - `backend/MINI_CHALLENGES_API.md` - Complete API documentation
   - `MINI_CHALLENGE_IMPLEMENTATION.md` - This file

5. **Testing**
   - `backend/test-mini-challenges.sh` - Comprehensive test script
   - Tests happy path, rule breaches, and edge cases

### Modified Files

1. **Server Configuration**
   - `backend/server.js` - Added mini challenge routes import and registration

2. **Email Service**
   - `backend/services/emailService.js` - Added 4 new email templates:
     - `sendMiniChallengeStartEmail()` - Welcome email with credentials
     - `sendMiniChallengeCompleteEmail()` - Success/completion notification
     - `sendMiniChallengeFailedEmail()` - Failure notification with tips
     - `sendMiniChallengeOfferEmail()` - Discount offer notification

3. **Environment Configuration**
   - `.env.example` - Added `MINI_CHALLENGE_ENABLED` feature flag

4. **Documentation**
   - `backend/README.md` - Updated with mini challenge endpoints

## Database Schema

### Tables

1. **mini_challenge_templates**
   - Stores challenge definitions (duration, targets, limits, offer %)
   - 3 default templates seeded
   - Fields: template_name, duration_days, initial_balance, profit_target_pct, max_daily_loss_pct, etc.

2. **mini_challenge_runs**
   - User enrollments and run lifecycle
   - Tracks status: active, completed, failed, expired, converted
   - Stores MT5 credentials, balances, P&L
   - Auto-expires based on end_at timestamp

3. **mini_challenge_progress**
   - Time-series trading progress data
   - Records balance, equity, drawdown metrics
   - Linked to runs via foreign key

4. **mini_challenge_offers**
   - Conversion offers for successful completions
   - Discount percentage (default 20%)
   - Expiration tracking (30 days)
   - Redemption tracking with concurrency protection

### Database Functions

1. **expire_mini_challenge_runs()**
   - Auto-expires runs past their end_at timestamp
   - Called by cron job

2. **generate_completion_offers()**
   - Creates offers for completed runs that don't have them yet
   - Called by cron job

## API Endpoints

All endpoints are under `/api/mini-challenges`:

### Public
- `GET /templates` - List all active templates
- `GET /templates/:id` - Get template details

### Authenticated
- `POST /enroll` - Enroll user in challenge
- `GET /active` - Get user's active run
- `GET /runs/:runId` - Get specific run
- `GET /progress/:runId` - Get progress history
- `POST /trades` - Submit trade update
- `GET /status/:runId` - Get detailed run status
- `GET /offers` - Get user's available offers
- `POST /redeem-offer` - Redeem discount offer
- `POST /complete/:runId` - Manually complete run (admin/testing)

### System/Cron
- `POST /cron/auto-complete` - Auto-complete expired runs

See `backend/MINI_CHALLENGES_API.md` for full documentation.

## Features Implemented

### 1. Template Management
- 3 pre-configured challenge templates
- Configurable duration, targets, and limits
- Easy to add new templates via database

### 2. User Enrollment
- One active challenge per user at a time
- Auto-generates demo MT5 credentials
- Sends welcome email with credentials and details

### 3. Progress Tracking
- Manual trade update submission
- Real-time balance and metric tracking
- Historical progress logging

### 4. Rule Monitoring
- **Profit Target**: Auto-completes when reached
- **Daily Drawdown**: Fails if exceeded (default 5%)
- **Max Drawdown**: Fails if exceeded (default 10%)
- Reuses logic patterns from existing `monitoringService.js`

### 5. Run Lifecycle
- **Active**: Challenge in progress
- **Completed**: Time expired or manually completed
- **Failed**: Rule violation occurred
- **Expired**: Auto-expired by cron job
- **Converted**: User redeemed offer

### 6. Conversion Offers
- 20% discount on first paid challenge (configurable per template)
- Auto-generated on successful completion
- 30-day expiration
- Concurrency-safe redemption
- Links to `user_challenges` table

### 7. Email Notifications
- **Start**: Welcome with credentials
- **Complete**: Success with offer details
- **Failed**: Failure with tips
- **Offer**: Exclusive discount notification

### 8. Scheduled Jobs
- Cron endpoint to auto-expire runs
- Generate offers for newly completed runs
- Recommended: Run hourly

## Integration Points

### 1. Existing Services
- **emailService**: Sends transactional emails
- **monitoringService**: Rule checking patterns reused
- **supabase**: Database client and RLS

### 2. Frontend Integration
- All endpoints return consistent JSON responses
- User ID based authentication (can be enhanced with JWT)
- CORS configured in server.js

### 3. Paid Challenges
- Offers link to `challenge_types` and `challenge_pricing` tables
- Redemption creates `user_challenges` record
- Discounted price calculated automatically

## Security

### Row Level Security (RLS)
- All tables have RLS enabled
- Users can only see their own data
- Public can view templates only
- Service role key bypasses RLS for backend operations

### Concurrency Protection
- Offer redemption includes race condition checks
- Database-level locking on updates
- Rollback on failure

### Input Validation
- Required fields validated in routes
- User ID verification on all authenticated endpoints
- Status checks before state changes

## Testing

### Manual Testing

Run the comprehensive test script:

```bash
cd backend
./test-mini-challenges.sh [optional-user-id]
```

This tests:
1. List templates
2. Enroll user (happy path)
3. Get active run
4. Submit normal trade update
5. Get progress history
6. Get run status
7. Submit trade update with profit target reached
8. Get offers
9. Attempt double enrollment (should fail)
10. Submit trade update with rule breach
11. Check failed run status

### API Testing

Use curl or Postman to test individual endpoints:

```bash
# List templates
curl http://localhost:5000/api/mini-challenges/templates

# Enroll user
curl -X POST http://localhost:5000/api/mini-challenges/enroll \
  -H "Content-Type: application/json" \
  -d '{"user_id":"test-user","template_id":"template-id"}'
```

See `backend/MINI_CHALLENGES_API.md` for more examples.

## Deployment Steps

### 1. Apply Database Migration

```bash
# Via Supabase CLI
supabase migration up

# Or apply manually via Supabase dashboard
# Copy contents of supabase/migrations/20251103000000_create_mini_challenges_schema.sql
```

### 2. Update Environment Variables

Add to `.env`:
```bash
MINI_CHALLENGE_ENABLED=true
```

### 3. Deploy Backend

```bash
cd backend
npm install
npm start
```

### 4. Set Up Cron Job

Option A - External cron:
```bash
# Add to crontab (runs every hour)
0 * * * * curl -X POST https://your-backend.com/api/mini-challenges/cron/auto-complete
```

Option B - Node-cron (add to server.js):
```javascript
import cron from 'node-cron';
import miniChallengeService from './services/miniChallengeService.js';

cron.schedule('0 * * * *', async () => {
  await miniChallengeService.autoCompleteExpiredRuns();
});
```

### 5. Verify Deployment

```bash
# Health check
curl https://your-backend.com/health

# Test mini challenges endpoint
curl https://your-backend.com/api/mini-challenges/templates
```

## Configuration

### Feature Flag

```bash
# Enable/disable mini challenges
MINI_CHALLENGE_ENABLED=true
```

### Template Configuration

Edit templates in database:
```sql
UPDATE mini_challenge_templates
SET 
  conversion_offer_pct = 25,  -- Change discount
  duration_days = 10,          -- Change duration
  profit_target_pct = 10.0     -- Change target
WHERE template_name = '7-Day Mini Challenge';
```

### Email Configuration

SMTP settings in `.env`:
```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

## Monitoring & Maintenance

### Monitor Active Runs

```sql
-- Check active runs
SELECT 
  r.id,
  r.user_id,
  t.template_name,
  r.start_at,
  r.end_at,
  r.current_balance,
  r.profit_loss
FROM mini_challenge_runs r
JOIN mini_challenge_templates t ON r.template_id = t.id
WHERE r.status = 'active';
```

### Monitor Offers

```sql
-- Check unredeemed offers
SELECT 
  o.*,
  r.profit_loss,
  t.template_name
FROM mini_challenge_offers o
JOIN mini_challenge_runs r ON o.run_id = r.id
JOIN mini_challenge_templates t ON r.template_id = t.id
WHERE o.is_redeemed = false
  AND o.expires_at > now();
```

### Check Conversion Rate

```sql
-- Conversion metrics
SELECT 
  COUNT(DISTINCT CASE WHEN status = 'converted' THEN user_id END) as conversions,
  COUNT(DISTINCT CASE WHEN status = 'completed' AND profit_target_met THEN user_id END) as eligible,
  ROUND(
    COUNT(DISTINCT CASE WHEN status = 'converted' THEN user_id END)::numeric / 
    NULLIF(COUNT(DISTINCT CASE WHEN status = 'completed' AND profit_target_met THEN user_id END), 0) * 100,
    2
  ) as conversion_rate_pct
FROM mini_challenge_runs;
```

## Troubleshooting

### Common Issues

1. **Migration fails**
   - Ensure Supabase connection is active
   - Check for table name conflicts
   - Verify service role key permissions

2. **Emails not sending**
   - Check SMTP configuration
   - Verify SMTP credentials
   - Check logs for detailed errors
   - Emails will log to console if SMTP not configured

3. **Offer redemption fails**
   - Check offer hasn't expired
   - Verify challenge_type_id exists
   - Ensure pricing exists for account_size
   - Check for concurrent redemption attempts

4. **Cron job not running**
   - Verify cron schedule syntax
   - Check server timezone
   - Test endpoint manually first
   - Check server logs for errors

## Future Enhancements

Potential improvements:
1. Real MT5 integration (instead of demo credentials)
2. WebSocket for real-time progress updates
3. Admin dashboard for template management
4. Advanced analytics and reporting
5. Multiple concurrent mini challenges per user
6. Social features (leaderboards, sharing)
7. A/B testing different offer percentages
8. Email reminder before expiration
9. Retry discounts for failed challenges
10. Integration with affiliate system

## Support

For questions or issues:
- Review API documentation: `backend/MINI_CHALLENGES_API.md`
- Check test script: `backend/test-mini-challenges.sh`
- Review migration: `supabase/migrations/20251103000000_create_mini_challenges_schema.sql`
- Check backend logs for errors
- Verify environment variables are set

## Summary

The mini challenge system is now fully implemented with:
- ✅ Database schema with 4 tables and helper functions
- ✅ Service layer with complete business logic
- ✅ RESTful API with 11 endpoints
- ✅ Email notifications for all events
- ✅ Rule monitoring and automatic failure detection
- ✅ Conversion offer system with 20% discount
- ✅ Concurrency-safe offer redemption
- ✅ Scheduled job support for auto-expiration
- ✅ Comprehensive test suite
- ✅ Full documentation

The system is production-ready and can be deployed immediately after applying the database migration.
