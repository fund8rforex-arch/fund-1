# Admin Console - New Features Documentation

This document describes the new admin features for managing mini challenges, second-chance offers, subscriptions, and exit-intent analytics.

## Table of Contents

1. [Mini Challenges Management](#mini-challenges-management)
2. [Second Chance Offers](#second-chance-offers)
3. [Subscriptions Management](#subscriptions-management)
4. [Exit Intent Analytics](#exit-intent-analytics)
5. [Access Control](#access-control)

## Mini Challenges Management

### Overview
Mini Challenges are quick evaluation challenges that allow users to test their trading skills in a shorter timeframe with smaller account sizes.

### Access
Navigate to: **Admin Dashboard → Mini Challenges** or visit `/admin/mini-challenges`

### Features

#### Dashboard Metrics
- **Total Challenges**: Total number of mini challenges created
- **Active Challenges**: Currently running challenges
- **Total Revenue**: Revenue generated from mini challenge fees
- **Pass Rate**: Percentage of challenges that were successfully completed

#### Challenge List
View all mini challenges with the following information:
- User email and name
- Challenge type and status
- Account size and fee paid
- Current balance and phase
- Pass/fail status
- Creation and start dates

#### Challenge Details
Click on any challenge to view detailed information:
- User information (email, name)
- Challenge configuration (type, account size, fee, profit target)
- Performance metrics (status, phase, current balance)
- Timeline (created, started, ended dates)

#### Search & Filter
Use the search bar to find challenges by:
- User email
- User name
- Challenge status

### Workflows

#### Monitoring Active Challenges
1. Navigate to Mini Challenges page
2. Active challenges are displayed prominently
3. Monitor pass rates and performance metrics
4. Click on individual challenges for detailed analysis

---

## Second Chance Offers

### Overview
Second Chance Offers are automated recovery campaigns that send discounted retry offers to users who failed their challenges.

### Access
Navigate to: **Admin Dashboard → Second Chance** or visit `/admin/offers`

### Features

#### Dashboard Metrics
- **Total Offers**: All offers sent
- **Redeemed**: Successfully redeemed offers
- **Conversion Rate**: Percentage of offers that were redeemed
- **Revenue Generated**: Total revenue from redeemed offers
- **Email Open Rate**: Percentage of emails opened
- **Email Click Rate**: Percentage of emails where users clicked the offer link

#### Offer Categories
Offers are organized into three sections:
- **Active Offers**: Pending offers that haven't expired
- **Redeemed Offers**: Successfully used offers
- **Expired Offers**: Offers that expired without being used

#### Offer Details
Each offer displays:
- User information
- Discount percentage
- Original vs. offered price
- Status and expiration date
- Email engagement metrics (sent, opened, clicked)

#### Actions
- **Resend Email**: Manually resend the offer email to a user
- **View Details**: See complete offer information and timeline

### Workflows

#### Monitoring Conversion Campaigns
1. Navigate to Second Chance Offers page
2. Review conversion rate and email performance metrics
3. Identify offers with high engagement but no conversion
4. Resend emails to users who opened but didn't click

#### Resending Offer Emails
1. Locate the offer in the list
2. Click the "Resend" button
3. System will mark email as sent and trigger email delivery
4. Monitor engagement metrics after resend

---

## Subscriptions Management

### Overview
Manage VIP memberships and recurring subscription enrollments.

### Access
Navigate to: **Admin Dashboard → Subscriptions** or visit `/admin/subscriptions`

### Features

#### Dashboard Metrics
- **Total Subscriptions**: All subscription records
- **Active Subscriptions**: Currently active subscriptions
- **Monthly Revenue**: Revenue from monthly subscriptions
- **Churn Rate**: Monthly cancellation rate
- **VIP Members**: Number of active VIP subscribers
- **Cancellations**: Count of cancelled subscriptions
- **Expired**: Count of expired subscriptions

#### Subscription List
View all subscriptions organized by status:
- **Active Subscriptions**: Currently active
- **Cancelled Subscriptions**: User-cancelled or admin-cancelled

#### Subscription Details
Each subscription displays:
- User information (email, name)
- Plan details (name, type, billing cycle)
- Price and status
- Next billing date or cancellation date
- VIP status indicator

#### Actions
- **Cancel Subscription**: Manually cancel an active subscription with optional reason
- **Reactivate Subscription**: Restore a cancelled subscription
- **View Details**: See complete subscription history and timeline

### Workflows

#### Cancelling a Subscription
1. Navigate to Subscriptions page
2. Find the subscription to cancel
3. Click "Cancel" button
4. Enter optional cancellation reason
5. Confirm cancellation
6. Subscription status updates to "cancelled"

#### Reactivating a Subscription
1. Find cancelled subscription
2. Click "Reactivate" button
3. Subscription status updates to "active"
4. User regains access to subscription benefits

#### Monitoring Churn
1. Review churn rate metric on dashboard
2. Check cancelled subscriptions section
3. Analyze cancellation reasons
4. Identify patterns and take action to reduce churn

---

## Exit Intent Analytics

### Overview
Track and analyze user exit behavior to optimize conversion and user retention.

### Access
Navigate to: **Admin Dashboard → Exit Intent** or visit `/admin/exit-intent`

### Features

#### Date Range Selection
Select time period for analysis:
- Last 7 days
- Last 14 days
- Last 30 days (default)
- Last 90 days

#### Dashboard Metrics
- **Total Events**: Number of exit intent triggers detected
- **Unique Sessions**: Number of unique user sessions
- **Conversion Rate**: Percentage of users who took action after exit intent
- **Events per Session**: Average exit events per session

#### Analytics Sections

##### Top Exit Pages
- Lists pages with highest exit intent triggers
- Shows conversion rate for each page
- Helps identify problematic pages

##### Actions Taken
- Breakdown of user actions after exit intent trigger
- Visual progress bars showing distribution
- Helps measure effectiveness of exit intent campaigns

##### Device Breakdown
- Desktop vs. mobile vs. tablet distribution
- Percentage breakdown by device type
- Helps optimize exit intent for different devices

##### Daily Trend
- Day-by-day view of exit events
- Shows events and conversions per day
- Helps identify patterns and trends

#### Key Insights
Automatic insights highlighting:
- Total exit intent activity
- Conversion success rate
- Top exit pages requiring attention

### Workflows

#### Analyzing Exit Behavior
1. Navigate to Exit Intent Analytics page
2. Select appropriate date range
3. Review overall conversion rate
4. Identify top exit pages
5. Analyze device and action breakdowns

#### Optimizing Problem Pages
1. Review "Top Exit Pages" section
2. Identify pages with low conversion rates
3. Check device breakdown for those pages
4. Implement exit intent improvements
5. Monitor daily trends for improvement

---

## Access Control

### Admin Authentication
All admin pages are protected by the AdminAuth component, which requires:
- Valid admin PIN (default: 1806)
- Session expires after 4 hours of inactivity

### Accessing Admin Features
1. Navigate to any `/admin/*` route
2. Enter admin PIN when prompted
3. Access granted for 4 hours
4. Use "Logout Admin" button in top-right to end session early

### Navigation
- Access all admin features from the Admin Dashboard
- Direct URL navigation available for all admin pages
- Breadcrumb navigation maintained across admin sections

### Security Considerations
- Admin PIN should be changed in production
- Consider implementing role-based access control (RBAC)
- Admin actions should be logged for audit purposes
- Session timeout should be adjusted based on security requirements

---

## API Endpoints

All admin features are powered by backend API endpoints:

### Mini Challenges
- `GET /api/admin/mini-challenges` - List all mini challenges
- `GET /api/admin/mini-challenges/stats` - Get statistics
- `PATCH /api/admin/mini-challenges/:id/status` - Update challenge status

### Second Chance Offers
- `GET /api/admin/second-chance-offers` - List all offers
- `GET /api/admin/second-chance-offers/stats` - Get statistics
- `POST /api/admin/second-chance-offers/:id/force-redeem` - Force redeem offer
- `POST /api/admin/second-chance-offers/:id/resend-email` - Resend offer email

### Subscriptions
- `GET /api/admin/subscriptions` - List all subscriptions
- `GET /api/admin/subscriptions/stats` - Get statistics
- `POST /api/admin/subscriptions/:id/cancel` - Cancel subscription
- `PATCH /api/admin/subscriptions/:id/reactivate` - Reactivate subscription

### Exit Intent Analytics
- `GET /api/admin/exit-intent/metrics` - Get analytics metrics
- `GET /api/admin/exit-intent/events` - List exit intent events

---

## Database Functions

The following Supabase RPC functions support the admin features:

### Mini Challenges
- `get_mini_challenges_admin_view()` - Returns all mini challenges with user data
- `get_mini_challenge_stats()` - Returns aggregate statistics

### Second Chance Offers
- `get_second_chance_offers_admin()` - Returns all offers with user data
- `get_second_chance_offer_stats()` - Returns aggregate statistics
- `create_second_chance_offer()` - Creates a new offer
- `redeem_second_chance_offer()` - Marks offer as redeemed

### Subscriptions
- `get_subscriptions_admin()` - Returns all subscriptions with user data
- `get_subscription_stats()` - Returns aggregate statistics
- `cancel_subscription()` - Cancels a subscription

### Exit Intent
- `get_exit_intent_metrics()` - Returns analytics for date range
- `track_exit_intent_event()` - Records a new exit intent event

---

## Support & Troubleshooting

### Common Issues

#### "No data available"
- Check that database migrations have been applied
- Verify API endpoint connectivity
- Check browser console for errors

#### "Access denied"
- Verify admin PIN is correct
- Check that session hasn't expired
- Clear browser cache and retry

#### Stats not updating
- Refresh the page to reload data
- Check that backend server is running
- Verify Supabase connection

### Getting Help
For technical support or questions about admin features:
1. Check error logs in browser console
2. Review backend server logs
3. Verify database connection and migrations
4. Contact development team with specific error messages

---

## Future Enhancements

Planned improvements for admin features:
- Advanced filtering and sorting options
- Export data to CSV/Excel
- Automated email campaigns for second chance offers
- Real-time notifications for admin events
- Custom date range selectors
- Role-based permissions (viewer, editor, admin)
- Audit log for all admin actions
- Bulk actions (cancel multiple subscriptions, resend multiple emails)
- Advanced analytics dashboards with charts and graphs
- Email template customization
