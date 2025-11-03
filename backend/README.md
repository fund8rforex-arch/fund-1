# Prop Firm Monitoring System - Backend

This is the backend monitoring system for the prop trading firm challenge platform. It provides real-time MT5 account monitoring, rule violation detection, email notifications, certificate generation, and affiliate program management.

## Features

- Real-time MT5/MT4 account monitoring via MetaAPI
- Sophisticated rule validation (drawdown, consistency, trading days)
- Email notification system with HTML templates
- PDF certificate generation for passed challenges
- Leaderboard and ranking system
- Complete affiliate program with tracking and payouts
- Copy trading detection
- RESTful API for frontend integration

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Update the values in `.env` with your credentials

3. Test connections:
```bash
npm test
```

4. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## API Endpoints

### Accounts
- `GET /api/accounts` - Get all accounts
- `GET /api/accounts/:id` - Get account by ID
- `POST /api/accounts` - Create new account
- `PUT /api/accounts/:id` - Update account
- `POST /api/accounts/:id/start-monitoring` - Start monitoring
- `POST /api/accounts/:id/stop-monitoring` - Stop monitoring
- `GET /api/accounts/:id/metrics` - Get account metrics
- `GET /api/accounts/:id/violations` - Get rule violations

### Leaderboard
- `GET /api/leaderboard` - Get leaderboard (query: period, limit)
- `GET /api/leaderboard/stats` - Get overall statistics

### Affiliates
- `POST /api/affiliates/create` - Create affiliate account
- `POST /api/affiliates/track-referral` - Track referral
- `GET /api/affiliates/stats/:user_id` - Get affiliate statistics
- `GET /api/affiliates/payouts/:user_id` - Get payout history
- `POST /api/affiliates/request-payout` - Request payout
- `GET /api/affiliates/validate-code/:code` - Validate affiliate code

### Certificates
- `GET /api/certificates/:account_id` - Download certificate
- `POST /api/certificates/generate/:account_id` - Generate certificate

### Notifications
- `GET /api/notifications` - Get notifications (query: user_id)
- `POST /api/notifications` - Create notification
- `PUT /api/notifications/:id/read` - Mark as read
- `PUT /api/notifications/mark-all-read/:user_id` - Mark all as read
- `DELETE /api/notifications/:id` - Delete notification

## Monitoring System

The monitoring system runs every 10 seconds and checks:

1. **Balance & Equity**: Real-time account metrics
2. **Daily Drawdown**: Tracks daily loss percentage
3. **Maximum Drawdown**: Tracks total drawdown from peak
4. **Profit Target**: Monitors progress toward profit goals
5. **Trading Days**: Counts active trading days
6. **Consistency Score**: Calculates trading consistency (0-100)
7. **Rule Violations**: Automatically detects and handles violations

## Email Notifications

The system sends automated emails for:

- Welcome email on signup
- Challenge started with credentials
- Rule violations (warnings and critical)
- Challenge passed congratulations
- Daily progress reports

## Email Sequence Engine

The email sequence engine provides automated, multi-step email campaigns triggered by user actions. Sequences are managed through the database and processed by a scheduler.

### Available Sequences

1. **Welcome Sequence** (trigger: signup)
   - Day 0: Welcome to Fund8r
   - Day 3: Getting started guide
   - Day 7: Pro tips from top traders

2. **During Challenge** (trigger: challenge start)
   - Day 1: First day check-in
   - Day 3: Mid-challenge tips
   - Week 1: Progress report
   - Week 2: Keep up momentum

3. **Post Failure** (trigger: challenge failure)
   - Day 1: Learn and grow
   - Day 3: Special comeback offer (20% off)
   - Day 7: Success stories

4. **Post Success** (trigger: challenge pass)
   - Day 0: Congratulations message
   - Day 7: Funded account best practices
   - Day 14: Scale your trading

5. **Re-engagement** (trigger: 30 days inactivity)
   - Day 0: We miss you message
   - Day 7: Exclusive comeback offer (25% off)
   - Day 14: Last chance offer

### Running the Email Sequence Scheduler

The scheduler processes pending emails and checks for inactive users. It should be run periodically via cron or a task scheduler.

**Manual execution:**
```bash
npm run sequences
```

**Recommended cron setup (every 15 minutes):**
```bash
*/15 * * * * cd /path/to/project/backend && npm run sequences >> logs/email-sequences.log 2>&1
```

**Alternative: Using node directly**
```bash
node scripts/run-email-sequences.js
```

### Integration Points

The email sequence service automatically enrolls users at these points:

1. **Signup/Email Verification** - `routes/Verification.js`
   - Enrolls in welcome sequence when email is verified

2. **Challenge Purchase** - `routes/challenges.js`
   - Enrolls in during_challenge sequence on challenge creation

3. **Challenge Status Update** - `routes/challenges.js`
   - Enrolls in post_success or post_failure sequences
   - Cancels during_challenge sequence

4. **Inactivity Check** - `scripts/run-email-sequences.js`
   - Runs daily at 10 AM
   - Enrolls users inactive for 30+ days in re-engagement sequence

### Idempotency

The system ensures emails are never sent twice through:
- Unique constraint on `email_sequence_logs` (enrollment_id, step_id)
- Database function `get_pending_email_sends()` excludes already-sent emails
- Enrollment status tracking (active, completed, cancelled)

### Managing Sequences

Sequences are configured in the database. To modify:

**View all sequences:**
```sql
SELECT * FROM email_sequences;
```

**View steps for a sequence:**
```sql
SELECT s.* FROM email_sequence_steps s
JOIN email_sequences seq ON s.sequence_id = seq.id
WHERE seq.name = 'welcome'
ORDER BY s.step_number;
```

**View active enrollments:**
```sql
SELECT e.*, u.email, seq.name as sequence_name
FROM email_sequence_enrollments e
JOIN auth.users u ON u.id = e.user_id
JOIN email_sequences seq ON seq.id = e.sequence_id
WHERE e.status = 'active'
ORDER BY e.next_send_at;
```

**Manually enroll a user:**
```javascript
import emailSequenceService from './services/emailSequenceService.js';

await emailSequenceService.enrollUser(
  'user-uuid',
  'welcome',
  { email: 'user@example.com' }
);
```

**Cancel a user's enrollment:**
```javascript
await emailSequenceService.cancelEnrollment('user-uuid', 'welcome');
```

## Environment Variables

Required variables:

- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_ANON_KEY` - Supabase anonymous key
- `METAAPI_TOKEN` - MetaAPI authentication token
- `SMTP_HOST` - Email server host
- `SMTP_PORT` - Email server port
- `SMTP_USER` - Email username
- `SMTP_PASS` - Email password
- `PORT` - Server port (default: 5000)
- `FRONTEND_URL` - Frontend application URL
- `JWT_SECRET` - JWT signing secret

## Database Schema

The system uses the following tables:

- `mt5_accounts` - MT5 account information
- `account_metrics` - Real-time trading metrics
- `rule_violations` - Detected violations
- `notifications` - User notifications
- `certificates` - Generated certificates
- `affiliates` - Affiliate accounts
- `referrals` - Referral tracking
- `commissions` - Commission records
- `payouts` - Payout requests

## Security

- All API endpoints should be protected with authentication
- Rate limiting is enabled (100 requests per 15 minutes)
- RLS (Row Level Security) is enabled on all database tables
- JWT tokens used for authentication
- CORS configured for frontend domain

## Development

The backend is built with:

- Node.js + Express
- Supabase for database
- MetaAPI for MT5 integration
- Nodemailer for emails
- PDFKit for certificate generation

## Production Deployment

<<<<<<< HEAD
1. Set `NODE_ENV=production` in environment
2. Use a process manager like PM2
3. Set up SSL/TLS certificates
4. Configure proper CORS origins
5. Enable all security headers
6. Set up monitoring and logging
7. Regular database backups
=======
### Quick Deploy to Render (Recommended)

1. **Sign up** at https://render.com

2. **Create New Web Service**
   - Click "New +" → "Web Service"
   - Connect your GitHub repository
   - Configure:
     - **Root Directory**: `backend`
     - **Build Command**: `npm install`
     - **Start Command**: `npm start`
     - **Environment**: Node

3. **Add Environment Variables**:
   ```
   NODE_ENV=production
   PORT=5000
   FRONTEND_URL=https://fund8r.com
   SUPABASE_URL=your_supabase_url
   SUPABASE_SERVICE_KEY=your_service_key
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=fund8r.forex@gmail.com
   SMTP_PASSWORD=your_gmail_app_password
   METAAPI_TOKEN=your_metaapi_token
   JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
   ```

4. **Deploy** - Render will automatically build and deploy

5. **Copy Backend URL** (e.g., `https://fund-backend-pbde.onrender.com`)

6. **Configure Frontend**:
   - In your frontend deployment platform (Bolt/Vercel/Netlify)
   - Add environment variable: `VITE_API_URL=https://fund-backend-pbde.onrender.com/api`
   - Redeploy frontend

**✅ PRODUCTION**: Backend deployed at https://fund-backend-pbde.onrender.com

### Alternative: Deploy to Railway

1. Go to https://railway.app
2. Create new project from GitHub
3. Select backend directory
4. Add same environment variables as above
5. Deploy

### Verify Deployment

Test the health endpoint:
```bash
curl https://your-backend-url.onrender.com/health
```

Should return:
```json
{"status":"ok","timestamp":"2024-..."}
```

### Production Checklist

- [ ] Backend deployed and accessible
- [ ] All environment variables configured
- [ ] Health endpoint responding
- [ ] Frontend VITE_API_URL set
- [ ] CORS configured for production domain
- [ ] Email service tested
- [ ] Database connection verified
- [ ] SSL/HTTPS enabled
- [ ] Monitoring/logging configured
>>>>>>> email-verification

## Support

For issues or questions, contact support or refer to the documentation.
