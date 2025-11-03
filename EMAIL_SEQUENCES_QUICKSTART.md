# Email Sequences - Quick Start Guide

## 🚀 Get Started in 5 Minutes

### Step 1: Apply Migration (2 minutes)

1. Open your Supabase Dashboard: https://supabase.com/dashboard
2. Go to SQL Editor
3. Copy the entire content from:
   ```
   supabase/migrations/20251104000000_add_email_sequence_system.sql
   ```
4. Paste and run in SQL Editor
5. Wait for "Success" message

### Step 2: Test Installation (1 minute)

```bash
cd backend
npm run test:sequences
```

You should see:
```
✅ Tables exist
✅ All 5 sequences present
✅ All steps verified
✅ ALL TESTS PASSED
```

### Step 3: View Current State (1 minute)

```bash
npm run demo:sequences
```

Shows:
- Active enrollments
- Pending sends
- Sequence statistics
- Recent sent emails

### Step 4: Run Scheduler (1 minute)

```bash
npm run sequences
```

This processes any pending email sends.

### Step 5: Set Up Automation (30 seconds)

**For Linux/Mac:**
```bash
crontab -e
# Add this line (update path):
*/15 * * * * cd /path/to/backend && npm run sequences >> /var/log/sequences.log 2>&1
```

**For Render:**
Add a Cron Job service with:
- Schedule: `*/15 * * * *`
- Command: `cd backend && npm run sequences`

**For Heroku:**
Add Heroku Scheduler with:
- Frequency: Every 10 minutes
- Command: `cd backend && npm run sequences`

---

## 📧 What's Included

### 5 Automated Sequences

1. **Welcome** - New user onboarding (3 emails)
2. **During Challenge** - Active challenge engagement (4 emails)
3. **Post Failure** - Re-engagement after failure (3 emails)
4. **Post Success** - Celebration & scaling (3 emails)
5. **Re-engagement** - Win back inactive users (3 emails)

### Automatic Triggers

Users are enrolled automatically when they:
- ✅ Verify their email → Welcome sequence
- ✅ Purchase a challenge → During Challenge sequence
- ✅ Pass a challenge → Post Success sequence
- ✅ Fail a challenge → Post Failure sequence
- ✅ Inactive 30+ days → Re-engagement sequence

### Built-in Guarantees

- ✅ **No duplicate sends** - Enforced by database
- ✅ **Non-blocking** - Won't break signup/purchase flows
- ✅ **Idempotent** - Safe to run scheduler multiple times
- ✅ **Self-recovering** - Automatically retries on next run

---

## 🛠️ Common Commands

```bash
# Test the system
npm run test:sequences

# View current state
npm run demo:sequences

# Run scheduler manually
npm run sequences

# Test email system
./quick-test.sh sequences
```

---

## 📊 Monitor Your Sequences

### Check Active Enrollments
```sql
SELECT 
  u.email,
  seq.name,
  e.current_step,
  e.next_send_at
FROM email_sequence_enrollments e
JOIN auth.users u ON u.id = e.user_id
JOIN email_sequences seq ON seq.id = e.sequence_id
WHERE e.status = 'active'
ORDER BY e.next_send_at;
```

### Check Pending Sends
```sql
SELECT * FROM get_pending_email_sends();
```

### Check Recent Sent Emails
```sql
SELECT 
  l.sent_at,
  l.email_to,
  l.subject,
  l.status
FROM email_sequence_logs l
ORDER BY l.sent_at DESC
LIMIT 20;
```

---

## 🔧 Troubleshooting

### No emails being sent?

**Check 1: SMTP Configuration**
```bash
# Verify .env has:
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**Check 2: Enrollments Exist**
```sql
SELECT COUNT(*) FROM email_sequence_enrollments WHERE status='active';
```

**Check 3: Pending Sends**
```sql
SELECT COUNT(*) FROM get_pending_email_sends();
```

**Check 4: Run Manually**
```bash
npm run sequences
# Look for errors in output
```

### Users not being enrolled?

**Check Integration Points:**

1. Verification route (`routes/Verification.js` line ~114)
2. Challenge purchase (`routes/challenges.js` line ~158)
3. Challenge status update (`routes/challenges.js` line ~333)

**Test Manual Enrollment:**
```javascript
import emailSequenceService from './services/emailSequenceService.js';
await emailSequenceService.enrollUser('user-uuid', 'welcome', {});
```

### Scheduler not running?

**Verify Cron:**
```bash
crontab -l  # List cron jobs
systemctl status cron  # Check cron service
grep CRON /var/log/syslog  # Check cron logs
```

**Test Manually:**
```bash
cd backend
npm run sequences
# Should complete without errors
```

---

## 📚 Full Documentation

- **Implementation Details**: `EMAIL_SEQUENCES_IMPLEMENTATION.md`
- **Migration Guide**: `APPLY_EMAIL_SEQUENCES_MIGRATION.md`
- **Complete Checklist**: `EMAIL_SEQUENCES_CHECKLIST.md`
- **Backend README**: `backend/README.md`
- **Scheduler README**: `backend/scripts/README.md`

---

## 🎯 Quick Reference

### Email Schedule

**Welcome Sequence**
- Day 0: Welcome message
- Day 3: Getting started
- Day 7: Pro tips

**During Challenge**
- Day 1: First check-in
- Day 3: Mid-challenge tips
- Day 7: Week 1 report
- Day 14: Week 2 motivation

**Post Failure**
- Day 1: Learn and grow
- Day 3: 20% off comeback offer
- Day 7: Success stories

**Post Success**
- Day 0: Congratulations
- Day 7: Best practices
- Day 14: Scale your account

**Re-engagement**
- Day 0: We miss you
- Day 7: 25% off comeback offer
- Day 14: Last chance

### Key Files

```
backend/
├── services/
│   └── emailSequenceService.js    ← Core service
├── scripts/
│   └── run-email-sequences.js     ← Scheduler script
├── routes/
│   ├── Verification.js            ← Welcome trigger
│   └── challenges.js              ← Challenge triggers
├── test-email-sequences.js        ← Test script
└── demo-email-sequences.js        ← Demo script

supabase/migrations/
└── 20251104000000_add_email_sequence_system.sql
```

### NPM Scripts

```bash
npm run sequences        # Run scheduler
npm run test:sequences   # Test system
npm run demo:sequences   # View demo
```

---

## ✅ You're All Set!

The email sequence engine is now running and will:
1. ✅ Automatically enroll users on key events
2. ✅ Send emails at the right time
3. ✅ Never send duplicates
4. ✅ Track everything in the database
5. ✅ Run reliably on schedule

**Questions?** Check the full documentation or run `npm run demo:sequences` to see it in action!
