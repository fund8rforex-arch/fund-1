# Email Sequences Quick Start Guide

## 🚀 Getting Started in 5 Minutes

### 1. Preview All Templates
```bash
cd backend
node TestSequenceEmails.js preview
```
This generates HTML files in `backend/email-previews/` that you can open in a browser.

### 2. List Available Sequences
```bash
node TestSequenceEmails.js list
```

### 3. Send a Test Email
```bash
node TestSequenceEmails.js send your-email@example.com welcome day-1
```

## 📧 Using in Your Code

### Import the Service
```javascript
import emailService from './services/emailService.js';
```

### Send a Welcome Email
```javascript
await emailService.sendSequenceEmail(
  'user@example.com',
  'welcome',
  'day-1',
  {
    firstName: 'John',
    challengeType: 'Classic 2-Step Challenge',
    accountSize: '10,000',
    profitSplit: '80'
  }
);
```

### Send a Progress Update
```javascript
await emailService.sendSequenceEmail(
  'user@example.com',
  'during-challenge',
  'day-7',
  {
    firstName: 'Sarah',
    currentPnL: '+$1,200',
    progressPercent: 60,
    tradeCount: 15,
    winRate: 73,
    isProfitable: true,
    isAheadOfPace: true
  }
);
```

### Send Success Notification
```javascript
await emailService.sendSequenceEmail(
  'user@example.com',
  'post-success',
  'immediate',
  {
    firstName: 'Emma',
    fundedAmount: '50,000',
    profitSplit: '80',
    daysToPass: 23,
    winRate: 72,
    keepAmount: '8,000'
  }
);
```

## 📂 Available Sequences

### Welcome (Days 1-10)
- `day-1` - Welcome message
- `day-3` - Trading tips
- `day-5` - Psychology guide
- `day-7` - Progress check
- `day-10` - Milestone message

### During Challenge (Days 1-28)
- `day-1` - Challenge start
- `day-7` - Week 1 report
- `day-14` - Halfway point
- `day-21` - Week 3 push
- `day-28` - Month review

### Post-Failure (Immediate + Days 3-14)
- `immediate` - Breach support
- `day-3` - Learning tips
- `day-7` - Success stories
- `day-14` - Final offer

### Post-Success (Ongoing)
- `immediate` - Congratulations
- `weekly` - Weekly report
- `monthly` - Monthly report

### Re-engagement (Days 30-90)
- `day-30` - We miss you
- `day-60` - Address concerns
- `day-90` - Final appeal

## 🔧 Common Data Fields

Every template accepts these:
- `firstName` - User's first name *(required)*
- `ctaText` - Button text (default: "Go to Dashboard")
- `ctaUrl` - Button URL (default: dashboard URL)
- `headerTitle` - Email header (default: "FUND8R")
- `headerSubtitle` - Header subtitle (default: "Elite Trading Program")

Plus sequence-specific fields (see SEQUENCE_EMAILS.md for details).

## 🎨 Customization

### Change Button Text/URL
```javascript
{
  firstName: 'John',
  ctaText: 'View My Progress',
  ctaUrl: 'https://fund8r.com/dashboard/stats'
}
```

### Custom Header
```javascript
{
  firstName: 'Sarah',
  headerTitle: 'CHALLENGE UPDATE',
  headerSubtitle: 'Week 1 Performance Report'
}
```

## 🧪 Testing

### Run Integration Tests
```bash
node test-sequence-integration.js
```

Should output:
```
✅ ALL TESTS PASSED
Templates Loaded: 20/20
```

## 📖 Full Documentation

- **Complete Reference:** `SEQUENCE_EMAILS.md` (70+ pages)
- **Implementation Details:** `EMAIL_SEQUENCES_IMPLEMENTATION.md`
- **Template Structure:** `templates/email/sequences/README.md`

## 🐛 Troubleshooting

### Templates Not Loading
1. Check that files exist in `templates/email/sequences/`
2. Verify no syntax errors in template files
3. Check console for error messages on startup

### Data Not Appearing
1. Ensure field names match exactly (case-sensitive)
2. Check template for required fields
3. Use preview mode to debug: `node TestSequenceEmails.js preview`

### Email Not Sending
1. Verify SMTP credentials in `.env`
2. Check `emailService.isConfigured` is `true`
3. Without SMTP, emails are logged to console (not sent)

## 💡 Pro Tips

1. **Use Preview Mode First** - Always preview before sending live emails
2. **Test with Real Data** - Use actual user stats for accurate testing
3. **Check Mobile** - Open previews on mobile devices
4. **Log Everything** - Track which emails are sent to which users
5. **Respect Opt-Outs** - Check user preferences before sending

## 🎯 Next Steps

1. ✅ Templates created (DONE)
2. ✅ Testing utilities ready (DONE)
3. ⏭️ Create `emailSequenceService.js` for automation
4. ⏭️ Set up scheduling system (cron jobs)
5. ⏭️ Add database tracking for sent emails
6. ⏭️ Implement analytics (open rates, clicks)

## 📞 Support

Questions? Issues?
- Check logs in `backend/nohup.out`
- Review `SEQUENCE_EMAILS.md` documentation
- Test with `TestSequenceEmails.js`

---

**Ready to send your first sequence email?** Run the test script now!
```bash
node TestSequenceEmails.js send your-email@example.com welcome day-1
```
