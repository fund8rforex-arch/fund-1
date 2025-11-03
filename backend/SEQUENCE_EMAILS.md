# Email Sequence Templates Documentation

This document describes all email sequence templates available in Fund8r, their purposes, required data fields, and usage examples.

## Overview

Email sequences are automated email campaigns sent to users at specific times during their trading journey. All templates are stored in `backend/templates/email/sequences/` and use Handlebars templating with shared partials.

## Directory Structure

```
backend/templates/email/sequences/
├── partials/
│   ├── header.html          # Email header with branding
│   ├── footer.html          # Email footer with links
│   └── cta-button.html      # Call-to-action button
├── welcome/
│   ├── day-1.html
│   ├── day-3.html
│   ├── day-5.html
│   ├── day-7.html
│   └── day-10.html
├── during-challenge/
│   ├── day-1.html
│   ├── day-7.html
│   ├── day-14.html
│   ├── day-21.html
│   └── day-28.html
├── post-failure/
│   ├── immediate.html
│   ├── day-3.html
│   ├── day-7.html
│   └── day-14.html
├── post-success/
│   ├── immediate.html
│   ├── weekly.html
│   └── monthly.html
└── re-engagement/
    ├── day-30.html
    ├── day-60.html
    └── day-90.html
```

---

## Sequence Types

### 1. Welcome Sequence

**Purpose:** Onboard new users who have registered but not yet started a challenge.

**Duration:** Days 1-10 after registration

#### Templates

##### `welcome/day-1.html`
- **When:** Immediately after account creation
- **Subject:** 🚀 Welcome to Fund8r - Your Journey Begins!
- **Required Fields:**
  - `firstName` (string): User's first name
  - `challengeType` (string): e.g., "Classic 2-Step Challenge"
  - `accountSize` (string): e.g., "10,000"
  - `profitSplit` (string): e.g., "80"
- **Optional Fields:**
  - `headerTitle` (string): Custom header title
  - `headerSubtitle` (string): Custom header subtitle
  - `ctaText` (string): Button text (default: "Go to Dashboard")
  - `ctaUrl` (string): Button URL

##### `welcome/day-3.html`
- **When:** 3 days after registration
- **Subject:** 🎯 Essential Trading Tips for Your Success
- **Required Fields:**
  - `firstName` (string)
- **Content:** Top 5 trading tips, success statistics

##### `welcome/day-5.html`
- **When:** 5 days after registration
- **Subject:** 🧠 Master Your Trading Psychology
- **Required Fields:**
  - `firstName` (string)
- **Content:** Mental game checklist, psychology tips

##### `welcome/day-7.html`
- **When:** 7 days after registration
- **Subject:** 🎊 One Week In - How Are You Doing?
- **Required Fields:**
  - `firstName` (string)
  - `hasStartedTrading` (boolean)
- **Optional Fields (if hasStartedTrading = true):**
  - `tradeCount` (number)
  - `currentPnL` (string): e.g., "+$450"
  - `winRate` (number): 0-100
  - `daysActive` (number)
  - `isOnTrack` (boolean)
  - `isProfitable` (boolean)

##### `welcome/day-10.html`
- **When:** 10 days after registration
- **Subject:** 💪 10 Days Strong - Keep Crushing It!
- **Required Fields:**
  - `firstName` (string)
  - `hasStartedTrading` (boolean)
- **Optional Fields (if hasStartedTrading = true):**
  - `tradeCount` (number)
  - `progressPercent` (number): 0-100

---

### 2. During Challenge Sequence

**Purpose:** Motivate and guide users actively trading their challenge.

**Duration:** Throughout active challenge (Days 1, 7, 14, 21, 28)

#### Templates

##### `during-challenge/day-1.html`
- **When:** Challenge starts (first trade placed)
- **Subject:** 🚀 Challenge Started - Let's Do This!
- **Required Fields:**
  - `firstName` (string)
  - `challengeType` (string)
  - `accountSize` (string)
  - `profitTarget` (string): Percentage, e.g., "8"
  - `maxDrawdown` (string): Percentage, e.g., "6"
  - `profitSplit` (string): Percentage, e.g., "80"

##### `during-challenge/day-7.html`
- **When:** 7 days after challenge start
- **Subject:** 🎉 Week 1 Complete - Your Progress Report
- **Required Fields:**
  - `firstName` (string)
  - `currentPnL` (string): e.g., "+$1,200"
  - `progressPercent` (number): 0-100+
  - `tradeCount` (number)
  - `winRate` (number): 0-100
  - `isProfitable` (boolean)
- **Optional Fields:**
  - `isAheadOfPace` (boolean)
  - `isBehindPace` (boolean)

##### `during-challenge/day-14.html`
- **When:** 14 days after challenge start
- **Subject:** 💫 Halfway There - Keep Pushing!
- **Required Fields:**
  - `firstName` (string)
  - `currentPnL` (string)
  - `remainingToTarget` (string): e.g., "$150"
  - `tradeCount` (number)
  - `bestDay` (string): e.g., "+$320"
  - `consistencyScore` (number): 0-10
  - `riskManagementScore` (number): 0-10
  - `winRate` (number)
  - `avgWinLossRatio` (string): e.g., "2.1"
  - `isProfitable` (boolean)

##### `during-challenge/day-21.html`
- **When:** 21 days after challenge start
- **Subject:** 💪 3 Weeks Strong - Final Stretch!
- **Required Fields:**
  - `firstName` (string)
  - `progressPercent` (number)
  - `remainingToTarget` (string)
  - `winRate` (number)
  - `daysActive` (number)
- **Optional Fields:**
  - `isCloseToTarget` (boolean): Shows encouraging message if true

##### `during-challenge/day-28.html`
- **When:** 28 days after challenge start
- **Subject:** 🌟 4 Weeks In - Time for Review
- **Required Fields:**
  - `firstName` (string)
  - `currentPnL` (string)
  - `progressPercent` (number)
  - `tradeCount` (number)
  - `winRate` (number)
  - `hasPassed` (boolean)
  - `isProfitable` (boolean)
- **Optional Fields (if hasPassed = true):**
  - `profitSplit` (string)

---

### 3. Post-Failure Sequence

**Purpose:** Re-engage users who failed their challenge, offer support and discounts.

**Duration:** Immediate, then Days 3, 7, 14 after breach

#### Templates

##### `post-failure/immediate.html`
- **When:** Immediately after challenge breach
- **Subject:** 💙 It's Okay - Every Champion Has a Comeback Story
- **Required Fields:**
  - `firstName` (string)
  - `breachReason` (string): e.g., "Max Drawdown Exceeded"
  - `finalPnL` (string): e.g., "-$650"
  - `tradeCount` (number)
  - `discountPercent` (string): e.g., "20"

##### `post-failure/day-3.html`
- **When:** 3 days after breach
- **Subject:** 👋 Checking In - Learn & Grow Stronger
- **Required Fields:**
  - `firstName` (string)
  - `discountPercent` (string)
  - `daysRemaining` (number): Days until discount expires

##### `post-failure/day-7.html`
- **When:** 7 days after breach
- **Subject:** 💪 Your Comeback Story Starts Now
- **Required Fields:**
  - `firstName` (string)
  - `discountPercent` (string)
  - `daysRemaining` (number)
- **Content:** Success stories from traders who came back

##### `post-failure/day-14.html`
- **When:** 14 days after breach (final)
- **Subject:** ⏰ Final Reminder - Don't Miss This Opportunity
- **Required Fields:**
  - `firstName` (string)
  - `discountPercent` (string)
  - `daysRemaining` (number)
- **Content:** Urgent final offer message

---

### 4. Post-Success Sequence

**Purpose:** Celebrate success, guide funded traders, encourage continued performance.

**Duration:** Immediate, then weekly and monthly

#### Templates

##### `post-success/immediate.html`
- **When:** Immediately after passing challenge
- **Subject:** 🎉 CONGRATULATIONS! You're Now a Funded Trader!
- **Required Fields:**
  - `firstName` (string)
  - `fundedAmount` (string): e.g., "50,000"
  - `profitSplit` (string): e.g., "80"
  - `daysToPass` (number)
  - `winRate` (number)
  - `keepAmount` (string): Calculated share, e.g., "8,000"

##### `post-success/weekly.html`
- **When:** Every 7 days after funding
- **Subject:** 📊 Your Weekly Performance Report
- **Required Fields:**
  - `firstName` (string)
  - `weeklyPnL` (string): e.g., "+$850"
  - `yourShare` (string): e.g., "680"
  - `weeklyTrades` (number)
  - `winRate` (number)
  - `isProfitable` (boolean)
  - `daysUntilPayout` (number)

##### `post-success/monthly.html`
- **When:** Every 30 days after funding
- **Subject:** 📈 Monthly Report - Celebrating Your Success
- **Required Fields:**
  - `firstName` (string)
  - `monthlyPnL` (string): e.g., "+$3,200"
  - `yourEarnings` (string): e.g., "2,560"
  - `totalTrades` (number)
  - `winRate` (number)
  - `bestDay` (string): e.g., "+$420"
  - `avgDailyPnL` (string): e.g., "+$160"
  - `isProfitable` (boolean)
- **Optional Fields:**
  - `canRequestPayout` (boolean): Shows payout CTA if true

---

### 5. Re-engagement Sequence

**Purpose:** Win back inactive users, offer incentives to return.

**Duration:** Days 30, 60, 90 after last activity

#### Templates

##### `re-engagement/day-30.html`
- **When:** 30 days of inactivity
- **Subject:** 💙 We Miss You - Come Back and Finish Strong!
- **Required Fields:**
  - `firstName` (string)
- **Content:** What's new, gentle reminder

##### `re-engagement/day-60.html`
- **When:** 60 days of inactivity
- **Subject:** 🤝 Let's Talk - What's Holding You Back?
- **Required Fields:**
  - `firstName` (string)
  - `recentPassCount` (number): How many traders passed recently
  - `discountPercent` (string)
- **Content:** Addresses common concerns, offers discount

##### `re-engagement/day-90.html`
- **When:** 90 days of inactivity (final)
- **Subject:** 💔 Final Message - Your Last Chance
- **Required Fields:**
  - `firstName` (string)
  - `hasActiveChallenge` (boolean)
  - `discountPercent` (string)
- **Content:** Urgent final offer, emotional appeal

---

## Common Data Fields

These fields are available in ALL templates and have default values:

- `dashboardUrl` (string): Default from `process.env.DASHBOARD_URL`
- `supportUrl` (string): Default from `process.env.SUPPORT_URL`
- `unsubscribeUrl` (string): Generated per user
- `ctaUrl` (string): Button link URL
- `ctaText` (string): Button text
- `headerTitle` (string): Header main title
- `headerSubtitle` (string): Header subtitle

---

## Usage Examples

### In Code (emailSequenceService)

```javascript
import emailService from './services/emailService.js';

// Send a welcome email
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

// Send a progress update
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

// Render for preview without sending
const html = emailService.renderSequenceTemplate(
  'post-success',
  'immediate',
  { firstName: 'Emma', fundedAmount: '50,000', ... }
);
```

### Testing/Preview

```bash
# Generate HTML previews for all templates
node backend/TestSequenceEmails.js preview

# List all available sequences
node backend/TestSequenceEmails.js list

# Send a test email
node backend/TestSequenceEmails.js send test@example.com welcome day-1
```

---

## Template Development Guidelines

### 1. Tone & Voice
- **Professional but friendly:** Avoid overly formal language
- **Motivational:** Encourage users without being pushy
- **Action-oriented:** Clear CTAs in every email
- **Empathetic:** Understand user emotions (especially in failure sequence)

### 2. Personalization
- Always use `firstName` when available
- Show relevant stats (P&L, win rate, progress)
- Conditional content based on performance
- Dynamic subject lines with emojis

### 3. Mobile Responsiveness
- All templates include mobile-friendly CSS
- Buttons and text scale appropriately
- Grid layouts collapse on small screens
- Test on iPhone and Android before deploying

### 4. Brand Consistency
- Use Fund8r color scheme (gold #FFD700, purple #7C3AED, blue #3B82F6)
- Lion emoji 🦁 as brand icon
- Consistent header/footer across all emails
- Futuristic/premium design aesthetic

### 5. Performance
- Templates compile once on service startup
- Partials registered globally for reuse
- Minimal inline styles (scoped to `<head>`)

---

## Email Sending Best Practices

1. **Respect user preferences:** Check opt-out status before sending
2. **Rate limiting:** Don't send multiple sequences simultaneously
3. **Tracking:** Log all sent emails for analytics
4. **Fallbacks:** Handle missing data gracefully with default values
5. **Testing:** Always preview/test before deploying new templates

---

## Troubleshooting

### Template Not Found
```
Error: Template not found: sequences/welcome/day-1
```
**Solution:** Ensure template file exists at correct path and emailService loaded successfully

### Handlebars Compilation Error
```
Error: Parse error on line X
```
**Solution:** Check Handlebars syntax, ensure all `{{}}` are properly closed

### Partial Not Rendering
```
Missing partial: header
```
**Solution:** Ensure partials are registered before templates load (check `registerPartials()`)

### Missing Data Fields
**Solution:** Check required fields in this document, provide defaults or conditional rendering

---

## Future Enhancements

- **A/B Testing:** Multiple variants per template
- **Localization:** Multi-language support
- **Dynamic Timing:** Machine learning to optimize send times
- **User Segmentation:** Different content based on user behavior
- **Interactive Elements:** Polls, surveys, embedded widgets

---

## Support

For questions or issues with email templates:
- Check logs: `backend/nohup.out` or console output
- Test with preview mode: `node TestSequenceEmails.js preview`
- Contact: Development team or support@fund8r.com

---

**Last Updated:** 2025
**Version:** 1.0.0
