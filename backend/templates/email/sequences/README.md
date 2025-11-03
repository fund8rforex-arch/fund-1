# Email Sequence Templates

This directory contains Handlebars templates for automated email sequences sent to users throughout their trading journey.

## Structure

- **partials/**: Reusable components (header, footer, CTA button)
- **welcome/**: Onboarding emails (Days 1, 3, 5, 7, 10)
- **during-challenge/**: Active challenge updates (Days 1, 7, 14, 21, 28)
- **post-failure/**: Re-engagement after failed challenge (Immediate, Days 3, 7, 14)
- **post-success/**: Funded trader updates (Immediate, Weekly, Monthly)
- **re-engagement/**: Win-back inactive users (Days 30, 60, 90)

## Usage

Templates are automatically loaded by `emailService.js` on startup.

### Send a sequence email:
```javascript
await emailService.sendSequenceEmail(
  'user@example.com',
  'welcome',
  'day-1',
  { firstName: 'John', challengeType: 'Classic 2-Step', ... }
);
```

### Preview templates:
```bash
node backend/TestSequenceEmails.js preview
```

### Send test email:
```bash
node backend/TestSequenceEmails.js send test@example.com welcome day-1
```

## Documentation

See `backend/SEQUENCE_EMAILS.md` for complete documentation including:
- All available templates
- Required data fields
- Subject lines
- Usage examples

## Development

When creating or modifying templates:
1. Use partials for consistent branding
2. Test with preview mode before deploying
3. Ensure mobile responsiveness
4. Follow brand guidelines (colors, tone, style)
5. Update SEQUENCE_EMAILS.md documentation
