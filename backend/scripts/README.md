# Backend Scripts

This directory contains standalone scripts for backend operations.

## Email Sequence Scheduler

### run-email-sequences.js

Processes automated email sequences on a schedule.

**Purpose**: 
- Sends pending emails from active sequences
- Enrolls inactive users in re-engagement campaigns
- Ensures no duplicate sends (idempotency)

**Usage**:
```bash
# From backend directory
npm run sequences

# Or directly
node scripts/run-email-sequences.js
```

**Schedule Recommendations**:
- Development: Run manually as needed
- Production: Every 15 minutes via cron

**Cron Setup**:
```bash
# Edit crontab
crontab -e

# Add this line (replace path)
*/15 * * * * cd /path/to/backend && npm run sequences >> /var/log/sequences.log 2>&1
```

**What It Does**:

1. **Process Pending Sends**
   - Queries `get_pending_email_sends()` database function
   - Sends emails using emailService
   - Logs each send to prevent duplicates
   - Advances enrollments to next step

2. **Check Inactive Users** (once daily at 10 AM)
   - Finds users not logged in for 30+ days
   - Excludes users with active challenges
   - Enrolls in re_engagement sequence
   - Won't re-enroll within 60 days of completion

**Exit Codes**:
- 0: Success
- 1: Error occurred

**Output Example**:
```
================================================================================
📧 EMAIL SEQUENCE SCHEDULER - 2024-11-04T10:15:00.000Z
================================================================================

📬 Step 1: Processing pending email sends...

📬 Found 3 pending email(s)
✅ Sent: Welcome to Fund8r to user@example.com
✅ Sent: Mid-Challenge Tips to trader@example.com
✅ Sent: Special Offer to inactive@example.com

================================================================================

🔍 Step 2: Checking for inactive users...
📊 Found 2 inactive user(s)
✅ Enrolled 2 inactive user(s) in re-engagement sequence

================================================================================
✅ EMAIL SEQUENCE SCHEDULER COMPLETED SUCCESSFULLY
   Sent: 3
   Failed: 0
   Skipped: 0
================================================================================
```

**Monitoring**:
```bash
# View recent logs
tail -f /var/log/sequences.log

# Check for errors
grep "ERROR" /var/log/sequences.log

# Count processed emails today
grep "Sent:" /var/log/sequences.log | grep "$(date +%Y-%m-%d)" | wc -l
```

**Troubleshooting**:

*No emails being sent?*
1. Check SMTP configuration in .env
2. Verify enrollments exist: `SELECT * FROM email_sequence_enrollments WHERE status='active';`
3. Check pending: `SELECT * FROM get_pending_email_sends();`
4. Run manually to see errors: `npm run sequences`

*Script not running on schedule?*
1. Verify cron service: `systemctl status cron`
2. Check crontab: `crontab -l`
3. Check cron logs: `grep CRON /var/log/syslog`
4. Verify script path is correct

*Scheduler runs but no action?*
- This is normal if no enrollments are due
- Check `next_send_at` in enrollments table
- System only sends emails when `next_send_at <= now()`

## Related Files

- `backend/services/emailSequenceService.js` - Core service logic
- `backend/test-email-sequences.js` - Test system functionality
- `backend/demo-email-sequences.js` - Demo script for sequences
- `supabase/migrations/20251104000000_add_email_sequence_system.sql` - Database schema

## Development

**Test the scheduler without sending emails**:
Temporarily disable SMTP in `.env` to see what would be sent:
```bash
# .env
SMTP_HOST=
SMTP_USER=
SMTP_PASS=
```

The scheduler will log "EMAIL SIMULATION" instead of actually sending.

**Manually trigger enrollments**:
```javascript
import emailSequenceService from '../services/emailSequenceService.js';

// Enroll a user
await emailSequenceService.enrollUser(
  'user-uuid',
  'welcome',
  { email: 'user@example.com' }
);

// Process immediately
await emailSequenceService.processPendingSends();
```

## Production Deployment

### Platform-Specific Setup

**Render Cron Job**:
```yaml
services:
  - type: cron
    name: email-sequences
    env: node
    schedule: "*/15 * * * *"
    buildCommand: cd backend && npm install
    startCommand: cd backend && npm run sequences
```

**Heroku Scheduler**:
1. Add Heroku Scheduler add-on
2. Create job: `cd backend && npm run sequences`
3. Frequency: Every 10 minutes

**Vercel Cron**:
Create API route wrapper:
```javascript
// pages/api/cron/sequences.js
import emailSequenceService from '../../../backend/services/emailSequenceService.js';

export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  const result = await emailSequenceService.processPendingSends();
  res.json(result);
}
```

Then in `vercel.json`:
```json
{
  "crons": [{
    "path": "/api/cron/sequences",
    "schedule": "*/15 * * * *"
  }]
}
```

**AWS EventBridge**:
1. Create Lambda function that runs the script
2. Create EventBridge rule with cron expression: `cron(0/15 * * * ? *)`
3. Target the Lambda function

### Monitoring in Production

**Set up alerts** for:
- Failed sends (> 10% failure rate)
- No emails sent in 24 hours (possible system issue)
- Scheduler hasn't run in 30 minutes
- High queue size (> 100 pending)

**Metrics to track**:
- Emails sent per day
- Success/failure rate
- Average processing time
- Active enrollments
- Completion rate per sequence

**Logs to archive**:
- Keep 30 days of logs minimum
- Rotate logs daily
- Monitor disk usage

## Support

For issues:
1. Check logs: `npm run sequences` manually
2. Review documentation: `backend/README.md`
3. Test system: `npm run test:sequences`
4. View demo: `npm run demo:sequences`
