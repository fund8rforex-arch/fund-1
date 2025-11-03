# Admin Console Documentation

Welcome to the Fund8r Admin Console documentation.

## Quick Links

- [New Features Documentation](./new-features.md) - Comprehensive guide for mini challenges, second-chance offers, subscriptions, and exit-intent analytics

## Admin Pages

The admin console includes the following pages:

### Core Features
- **Admin Dashboard** (`/admin/dashboard`) - Overview and navigation hub
- **MT5 Accounts** (`/admin/mt5`) - Manage trading accounts
- **Challenges** (`/admin/challenges`) - Assign MT5 credentials to challenges
- **Support Tickets** (`/admin/support`) - Handle user support requests

### New Features
- **Mini Challenges** (`/admin/mini-challenges`) - Manage quick evaluation challenges
- **Second Chance Offers** (`/admin/offers`) - Monitor recovery offers and conversion campaigns
- **Subscriptions** (`/admin/subscriptions`) - Manage VIP memberships and recurring billing
- **Exit Intent Analytics** (`/admin/exit-intent`) - Track user exit behavior and optimize conversion

## Getting Started

### Access Requirements
- Admin PIN (required for all admin pages)
- Active session (4-hour timeout)

### First Time Setup
1. Navigate to any admin page (e.g., `/admin/dashboard`)
2. Enter admin PIN when prompted (default: 1806)
3. Access granted for 4 hours
4. Use navigation cards to access different admin features

### Navigation
- All admin features accessible from the Admin Dashboard
- Direct URL navigation supported
- Search and filter capabilities on most pages
- Click on items for detailed views

## Database Setup

Ensure the following migrations are applied:
- `20251103000001_add_mini_challenges_system.sql`
- `20251103000002_add_second_chance_offers_system.sql`
- `20251103000003_add_subscriptions_system.sql`
- `20251103000004_add_exit_intent_analytics_system.sql`

## Backend API

Admin endpoints are available at `/api/admin/`:
- Mini Challenges: `/api/admin/mini-challenges`
- Second Chance Offers: `/api/admin/second-chance-offers`
- Subscriptions: `/api/admin/subscriptions`
- Exit Intent: `/api/admin/exit-intent`

See [New Features Documentation](./new-features.md) for detailed API documentation.

## Security Notes

- Change default admin PIN in production
- Implement proper role-based access control
- Enable audit logging for admin actions
- Use HTTPS in production environments
- Regularly review admin access logs

## Support

For questions or issues:
1. Check browser console for errors
2. Review backend server logs
3. Verify database migrations are applied
4. Contact development team with specific error details
