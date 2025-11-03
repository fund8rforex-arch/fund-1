# Mini Challenge - Testing Guide

## Overview
This document outlines the testing procedures for the Mini Challenge feature, including automated tests and manual QA steps.

## Feature Components

### Frontend Components
1. **MiniChallenge Page** (`src/pages/MiniChallenge.tsx`)
   - Template selection and enrollment
   - Benefits and "How It Works" sections
   - Responsive layout across all breakpoints

2. **MiniChallengeWidget** (`src/components/dashboard/MiniChallengeWidget.tsx`)
   - Active run display with countdown timer
   - Balance and profit tracking
   - Progress bars and rule breach indicators
   - Multiple states: no run, active, completed, failed, expired

3. **MiniChallengeConversionModal** (`src/components/dashboard/MiniChallengeConversionModal.tsx`)
   - 20% discount offer presentation
   - Challenge type selection
   - Redirect to checkout with pre-applied discount

### API Integration
- `getMiniChallengeTemplates()` - Fetch available templates
- `enrollMiniChallenge()` - Enroll user in selected template
- `getMiniChallengeRun()` - Get active/completed run data
- `redeemMiniChallengeOffer()` - Claim upgrade discount

## Automated Testing

### Unit Tests (React Testing Library)

#### MiniChallengeWidget Tests
```typescript
// Test file: src/components/dashboard/__tests__/MiniChallengeWidget.test.tsx

describe('MiniChallengeWidget', () => {
  test('displays "No Active Mini Challenge" when no run exists', () => {
    // Mock API to return null
    // Render component
    // Assert "No Active Mini Challenge" text is visible
    // Assert "Start Free Challenge" button is present
  });

  test('displays active run with countdown timer', () => {
    // Mock API with active run data
    // Render component
    // Assert countdown timer updates
    // Assert balance and profit are displayed
    // Assert progress bar reflects current profit percentage
  });

  test('shows rule breach indicators when rules are breached', () => {
    // Mock run with rules_breached array
    // Render component
    // Assert breach warning is displayed
    // Assert each breached rule is listed
  });

  test('displays completion state with upgrade button', () => {
    // Mock run with status='completed'
    // Render component
    // Assert congratulations message
    // Assert "Claim 20% Discount" button is present
    // Click button and verify onUpgradeClick is called
  });

  test('displays failed state with retry option', () => {
    // Mock run with status='failed'
    // Render component
    // Assert failure message
    // Assert "Try Again" button links to /mini-challenge
  });

  test('displays expired state', () => {
    // Mock run with status='expired'
    // Render component
    // Assert expired message
    // Assert retry option is available
  });
});
```

#### Countdown Logic Tests
```typescript
describe('Countdown Timer', () => {
  test('updates countdown every second', async () => {
    // Mock run with end_time 2 hours in future
    // Render widget
    // Wait 2 seconds
    // Assert countdown decreased by 2 seconds
  });

  test('displays "Expired" when time runs out', async () => {
    // Mock run with end_time in past
    // Render widget
    // Assert "Expired" is displayed
  });

  test('formats time correctly (hours, minutes, seconds)', () => {
    // Mock various time remaining scenarios
    // Assert format is "Xh Ym Zs"
  });
});
```

#### MiniChallengeConversionModal Tests
```typescript
describe('MiniChallengeConversionModal', () => {
  test('does not render when isOpen is false', () => {
    // Render with isOpen=false
    // Assert modal is not in document
  });

  test('displays discount percentage and offer details', () => {
    // Render with isOpen=true
    // Assert 20% discount is displayed
    // Assert offer explanation is visible
  });

  test('allows selecting a challenge type', () => {
    // Render modal
    // Click on a challenge option
    // Assert selection is visually indicated
  });

  test('navigates to checkout with discount when upgrade is clicked', () => {
    // Mock navigate function
    // Select challenge
    // Click "Claim Discount & Upgrade"
    // Assert navigate was called with correct state
  });

  test('closes modal when close button is clicked', () => {
    // Render modal with onClose mock
    // Click close button
    // Assert onClose was called
  });
});
```

## Manual QA Steps

### Test Case 1: New User Journey
**Steps:**
1. Visit home page as a logged-out user
2. Click "Try Free Mini Challenge" button in hero section
3. Verify redirect to /mini-challenge page
4. Click "Start Free Challenge" on any template
5. Verify redirect to /signup with returnTo state
6. Complete signup process
7. Verify redirect back to /mini-challenge after signup
8. Click "Start Free Challenge" again
9. Verify enrollment success and redirect to dashboard

**Expected Results:**
- All navigation flows work correctly
- User is prompted to sign up when not authenticated
- After signup, user can enroll successfully
- Dashboard shows newly enrolled mini challenge

### Test Case 2: Active Mini Challenge Display
**Steps:**
1. Log in as user with active mini challenge
2. Navigate to Dashboard
3. Verify Mini Challenge Widget displays:
   - Countdown timer (updating every second)
   - Current balance and profit
   - Progress bar toward profit target
   - Drawdown and daily loss limit stats
   - "Active" badge

**Expected Results:**
- All data displays correctly
- Countdown timer updates in real-time
- Progress bar reflects accurate percentage
- No console errors

### Test Case 3: Completion Flow
**Steps:**
1. Mock API to return completed run
2. Navigate to Dashboard
3. Verify widget shows:
   - "Completed" badge
   - Congratulations message
   - "Claim 20% Discount" button
4. Click "Claim 20% Discount"
5. Verify conversion modal opens
6. Select a challenge type
7. Click "Claim Discount & Upgrade"
8. Verify navigation to /challenge-types with discount state

**Expected Results:**
- Completion state displays correctly
- Modal opens on button click
- Discount is pre-applied in navigation state
- User can select any challenge type

### Test Case 4: Failed/Expired States
**Steps:**
1. Mock API to return failed run
2. Navigate to Dashboard
3. Verify "Failed" badge and retry option
4. Mock API to return expired run
5. Refresh Dashboard
6. Verify "Expired" badge and retry option

**Expected Results:**
- Both states display appropriate messaging
- Retry buttons link to /mini-challenge

### Test Case 5: Rule Breach Indicators
**Steps:**
1. Mock API to return run with breached rules
2. Navigate to Dashboard
3. Verify widget displays:
   - Red warning box
   - List of breached rules
   - Warning icon

**Expected Results:**
- Breach warnings are clearly visible
- Each breached rule is listed

### Test Case 6: Responsive Layout Testing
**Breakpoints to Test:**
- Mobile: ≤640px
- Tablet: 768px
- Desktop: 1024px
- Large Desktop: 1440px

**Steps for Each Breakpoint:**
1. Resize browser to target width
2. Visit /mini-challenge
3. Verify:
   - Template cards stack appropriately
   - All text is readable
   - Buttons are accessible
   - No horizontal overflow
4. Navigate to Dashboard
5. Verify Mini Challenge Widget:
   - Adjusts layout for small screens
   - Stats remain readable
   - Buttons are full-width on mobile

**Expected Results:**
- Layout remains usable at all breakpoints
- No overlapping elements
- Touch targets are at least 44x44px on mobile

### Test Case 7: Marketing Page Links
**Steps:**
1. Visit home page
2. Verify "Try Free Mini Challenge" button in hero
3. Click and verify navigation to /mini-challenge
4. Go back to home
5. Visit /challenge-types
6. Verify mini challenge promotional banner at top
7. Click banner and verify navigation to /mini-challenge

**Expected Results:**
- Links are present on both pages
- Navigation works correctly
- Visual styling matches design system

### Test Case 8: Loading and Error States
**Steps:**
1. Mock API to delay 3 seconds
2. Navigate to /mini-challenge
3. Verify loading spinner displays
4. Mock API to return error
5. Refresh page
6. Verify fallback templates are displayed
7. Navigate to Dashboard
8. Mock getMiniChallengeRun to return error
9. Verify widget displays "No Active Mini Challenge" state

**Expected Results:**
- Loading states prevent layout shift
- Error states fallback gracefully
- User can still interact with fallback data

### Test Case 9: Countdown Accuracy
**Steps:**
1. Start mini challenge with known end time
2. Monitor countdown for 5 minutes
3. Compare countdown with actual time remaining
4. Leave page for 2 minutes
5. Return and verify countdown adjusted correctly

**Expected Results:**
- Countdown is accurate within 1 second
- Countdown continues when page is backgrounded
- No drift over extended periods

### Test Case 10: No Active Challenge State
**Steps:**
1. Log in as user without active mini challenge
2. Navigate to Dashboard
3. Verify widget shows:
   - Empty state message
   - "Start Free Challenge" button
   - Link to /mini-challenge

**Expected Results:**
- Empty state is clear and actionable
- User is encouraged to start a challenge

## Performance Testing

### Metrics to Monitor
- Time to interactive on /mini-challenge page: < 2s
- Widget render time in Dashboard: < 500ms
- Countdown timer CPU usage: < 5% average
- Modal open/close animation: 60fps

### Tools
- Lighthouse (Chrome DevTools)
- React DevTools Profiler
- Chrome Performance tab

## Accessibility Testing

### Requirements
- All interactive elements keyboard accessible
- Proper ARIA labels on widgets and modals
- Color contrast ratio ≥ 4.5:1
- Screen reader compatible

### Manual Checks
1. Tab through all interactive elements
2. Verify focus indicators are visible
3. Test with screen reader (NVDA/JAWS)
4. Check color contrast with browser extension

## Browser Compatibility

### Supported Browsers
- Chrome (latest 2 versions)
- Firefox (latest 2 versions)
- Safari (latest 2 versions)
- Edge (latest 2 versions)

### Testing Checklist
- [ ] Countdown timer works in all browsers
- [ ] Modal animations perform smoothly
- [ ] API calls succeed with correct headers
- [ ] Layout renders consistently

## Known Issues & Edge Cases

### Edge Cases to Test
1. User enrolls in multiple templates (should only allow one active)
2. Challenge expires during active session
3. Network drops during enrollment
4. User navigates away during countdown
5. Multiple browser tabs open

### Workarounds
- Document any temporary workarounds here

## Regression Testing

When making changes to mini challenge feature, re-run:
1. All automated unit tests
2. Manual Test Cases 1, 2, 3, 6
3. Browser compatibility checks

## Test Data Requirements

### Mock Data Structures
```json
// Template
{
  "id": "quick-start",
  "name": "Quick Start Challenge",
  "duration_hours": 24,
  "starting_balance": 10000,
  "profit_target": 500,
  "max_drawdown_pct": 5,
  "daily_loss_limit_pct": 3
}

// Active Run
{
  "id": "run-123",
  "template_id": "quick-start",
  "template_name": "Quick Start Challenge",
  "status": "active",
  "start_time": "2024-01-01T00:00:00Z",
  "end_time": "2024-01-02T00:00:00Z",
  "duration_hours": 24,
  "starting_balance": 10000,
  "current_balance": 10250,
  "profit_target": 500,
  "current_profit": 250,
  "max_drawdown_pct": 5,
  "daily_loss_limit_pct": 3,
  "current_drawdown_pct": 1.2,
  "rules_breached": []
}
```

## Reporting Issues

When filing bugs related to mini challenge:
1. Include screenshot of issue
2. Browser and version
3. Steps to reproduce
4. Expected vs actual behavior
5. Console errors (if any)

## Sign-off

- [ ] All unit tests passing
- [ ] Manual QA completed
- [ ] Responsive testing completed
- [ ] Accessibility audit passed
- [ ] Performance benchmarks met
- [ ] Documentation reviewed
