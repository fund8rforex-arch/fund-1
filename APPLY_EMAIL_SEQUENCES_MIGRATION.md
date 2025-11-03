# Applying Email Sequence Migration

The email sequence system has been implemented and is ready to use. To activate it, you need to apply the database migration.

## Quick Start

### Option 1: Using Supabase Dashboard (Recommended)

1. **Open Supabase SQL Editor**
   - Go to your Supabase project dashboard
   - Navigate to: SQL Editor (left sidebar)
   - Or direct link: `https://supabase.com/dashboard/project/YOUR_PROJECT_ID/sql`

2. **Copy Migration SQL**
   - Open the file: `supabase/migrations/20251104000000_add_email_sequence_system.sql`
   - Copy the entire contents

3. **Execute in SQL Editor**
   - Paste the SQL into the SQL Editor
   - Click "Run" or press Ctrl+Enter
   - Wait for execution to complete (~5-10 seconds)

4. **Verify Success**
   - You should see: "Success. No rows returned"
   - Or the final message: "Email sequence system created successfully!"

### Option 2: Using Supabase CLI (If installed)

```bash
# From project root
supabase db push

# Or apply specific migration
supabase migration up
```

### Option 3: Manual Table Creation

If the migration fails or you prefer manual setup, you can create tables individually:

```sql
-- See the migration file for the complete SQL
-- supabase/migrations/20251104000000_add_email_sequence_system.sql
```

## Testing the System

After applying the migration, test the system:

```bash
cd backend
node test-email-sequences.js
```

Expected output:
```
✅ Tables exist
✅ All 5 sequences present
✅ All steps verified
✅ ALL TESTS PASSED
```

## Activating the Scheduler

Once the migration is applied and tested, activate the email scheduler:

### Local Development

```bash
# Manual execution
npm run sequences

# Or with full path
node backend/scripts/run-email-sequences.js
```

### Production Deployment

Set up a cron job to run every 15 minutes:

```bash
# Add to crontab (crontab -e)
*/15 * * * * cd /path/to/project/backend && npm run sequences >> logs/email-sequences.log 2>&1
```

Or use a service like:
- **Render**: Add Cron Job service pointing to the script
- **Railway**: Use Railway Cron
- **Heroku**: Use Heroku Scheduler add-on
- **AWS**: Use EventBridge scheduled rules
- **Vercel**: Use Vercel Cron (in vercel.json)

Example for Render Cron Job:
```yaml
services:
  - type: cron
    name: email-sequences
    env: node
    schedule: "*/15 * * * *"
    buildCommand: cd backend && npm install
    startCommand: cd backend && npm run sequences
```

## Verification Checklist

After migration and setup:

- [ ] Migration applied successfully in Supabase
- [ ] Test script passes (`node test-email-sequences.js`)
- [ ] 5 sequences exist in database
- [ ] All sequence steps are present
- [ ] Scheduler runs without errors (`npm run sequences`)
- [ ] Cron job configured (production)
- [ ] Email SMTP is configured (optional for testing)

## Integration Points

The system automatically enrolls users at these events:

1. **Email Verification** (`routes/Verification.js`)
   - Enrolls in `welcome` sequence
   - Triggered when user verifies email

2. **Challenge Purchase** (`routes/challenges.js`)
   - Enrolls in `during_challenge` sequence
   - Triggered when user purchases a challenge

3. **Challenge Completion** (`routes/challenges.js`)
   - Enrolls in `post_success` or `post_failure` sequence
   - Triggered when challenge status is updated

4. **Inactivity** (`scripts/run-email-sequences.js`)
   - Enrolls in `re_engagement` sequence
   - Runs daily at 10 AM for users inactive 30+ days

## Troubleshooting

### Migration fails with "already exists"
This is normal if you've run the migration before. The system uses `IF NOT EXISTS` and `ON CONFLICT` clauses to be idempotent.

### Tables not found after migration
1. Refresh the Supabase schema cache
2. Check the SQL Editor output for errors
3. Verify the migration was applied to the correct project

### Scheduler not sending emails
1. Check SMTP configuration in `.env`
2. Run `npm run sequences` manually to see errors
3. Check logs for email sending errors
4. Verify users are enrolled: `SELECT * FROM email_sequence_enrollments;`

### No users being enrolled
1. Check that routes are correctly importing the service
2. Verify the enrollment code runs without errors (check server logs)
3. Manually test enrollment: `await emailSequenceService.enrollUser(userId, 'welcome', {});`

## Database Queries

Useful queries for monitoring and debugging:

```sql
-- View all sequences
SELECT * FROM email_sequences;

-- View all steps for a sequence
SELECT s.* 
FROM email_sequence_steps s
JOIN email_sequences seq ON s.sequence_id = seq.id
WHERE seq.name = 'welcome'
ORDER BY s.step_number;

-- View active enrollments
SELECT 
  e.*,
  u.email,
  seq.name as sequence_name
FROM email_sequence_enrollments e
JOIN auth.users u ON u.id = e.user_id
JOIN email_sequences seq ON seq.id = e.sequence_id
WHERE e.status = 'active'
ORDER BY e.next_send_at;

-- View pending sends
SELECT * FROM get_pending_email_sends();

-- View sent emails
SELECT 
  l.*,
  seq.name as sequence_name,
  s.step_number
FROM email_sequence_logs l
JOIN email_sequence_steps s ON s.id = l.step_id
JOIN email_sequences seq ON seq.id = s.sequence_id
ORDER BY l.sent_at DESC
LIMIT 50;

-- Cancel all enrollments for a user
UPDATE email_sequence_enrollments
SET status = 'cancelled'
WHERE user_id = 'USER_UUID' AND status = 'active';
```

## Support

For issues or questions:
1. Check the backend logs
2. Review `backend/README.md` for detailed documentation
3. Test with `node test-email-sequences.js`
4. Check Supabase logs for database errors
