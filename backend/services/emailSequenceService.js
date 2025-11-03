import { supabase } from '../config/supabase.js';
import emailService from './emailService.js';

/**
 * Email Sequence Service
 * 
 * Manages automated email sequences including:
 * - Welcome sequence (on signup)
 * - During challenge sequence (on challenge start)
 * - Post failure sequence (on challenge failure)
 * - Post success sequence (on challenge success)
 * - Re-engagement sequence (on inactivity)
 * 
 * Features:
 * - Automatic enrollment on trigger events
 * - Scheduled sending based on delay_days
 * - Idempotency through logs
 * - Status tracking
 */

class EmailSequenceService {
  constructor() {
    this.sequenceTriggers = {
      'welcome': 'signup',
      'during_challenge': 'challenge_start',
      'post_failure': 'challenge_fail',
      'post_success': 'challenge_success',
      're_engagement': 'inactivity'
    };
  }

  /**
   * Enroll a user in an email sequence
   * @param {string} userId - User's UUID
   * @param {string} sequenceName - Name of the sequence (e.g., 'welcome')
   * @param {object} contextData - Additional context data (challenge_id, etc.)
   * @returns {Promise<object>} Enrollment record
   */
  async enrollUser(userId, sequenceName, contextData = {}) {
    try {
      console.log(`📧 Enrolling user ${userId} in sequence: ${sequenceName}`);

      // Get the sequence
      const { data: sequence, error: seqError } = await supabase
        .from('email_sequences')
        .select('id, name')
        .eq('name', sequenceName)
        .eq('is_active', true)
        .single();

      if (seqError || !sequence) {
        console.error(`❌ Sequence "${sequenceName}" not found or not active`);
        return null;
      }

      // Check if user is already enrolled
      const { data: existing } = await supabase
        .from('email_sequence_enrollments')
        .select('id, status')
        .eq('user_id', userId)
        .eq('sequence_id', sequence.id)
        .maybeSingle();

      if (existing) {
        // If enrollment exists and is completed, we can re-enroll
        if (existing.status === 'completed' || existing.status === 'cancelled') {
          console.log(`♻️  Re-enrolling user in ${sequenceName} (previous status: ${existing.status})`);
          
          // Delete old enrollment to start fresh
          await supabase
            .from('email_sequence_enrollments')
            .delete()
            .eq('id', existing.id);
        } else {
          console.log(`⚠️  User already enrolled in ${sequenceName} with status: ${existing.status}`);
          return existing;
        }
      }

      // Get the first step to calculate next_send_at
      const { data: firstStep } = await supabase
        .from('email_sequence_steps')
        .select('delay_days')
        .eq('sequence_id', sequence.id)
        .eq('step_number', 1)
        .single();

      const nextSendAt = new Date();
      if (firstStep) {
        nextSendAt.setDate(nextSendAt.getDate() + firstStep.delay_days);
      }

      // Create enrollment
      const { data: enrollment, error: enrollError } = await supabase
        .from('email_sequence_enrollments')
        .insert({
          user_id: userId,
          sequence_id: sequence.id,
          current_step: 0, // Will be incremented when first email is sent
          status: 'active',
          next_send_at: nextSendAt.toISOString(),
          context_data: contextData
        })
        .select()
        .single();

      if (enrollError) {
        console.error('❌ Error creating enrollment:', enrollError);
        throw enrollError;
      }

      console.log(`✅ User enrolled in ${sequenceName}, first email scheduled for ${nextSendAt.toISOString()}`);
      return enrollment;
    } catch (error) {
      console.error('❌ Error enrolling user:', error);
      throw error;
    }
  }

  /**
   * Process pending email sends
   * This should be called by a cron job or scheduler
   * @returns {Promise<object>} Summary of processed emails
   */
  async processPendingSends() {
    try {
      console.log('\n' + '='.repeat(60));
      console.log('📧 Processing pending email sequences...');
      console.log('='.repeat(60));

      // Get pending sends using the database function
      const { data: pendingSends, error: pendingError } = await supabase
        .rpc('get_pending_email_sends');

      if (pendingError) {
        console.error('❌ Error fetching pending sends:', pendingError);
        throw pendingError;
      }

      if (!pendingSends || pendingSends.length === 0) {
        console.log('✅ No pending emails to send');
        return { sent: 0, failed: 0, skipped: 0 };
      }

      console.log(`📬 Found ${pendingSends.length} pending email(s)`);

      let sent = 0;
      let failed = 0;
      let skipped = 0;

      // Process each pending send
      for (const send of pendingSends) {
        try {
          // Double-check idempotency (shouldn't be needed but adds safety)
          const { data: existingLog } = await supabase
            .from('email_sequence_logs')
            .select('id')
            .eq('enrollment_id', send.enrollment_id)
            .eq('step_id', send.step_id)
            .maybeSingle();

          if (existingLog) {
            console.log(`⏭️  Skipping already sent email: ${send.subject} to ${send.email}`);
            skipped++;
            continue;
          }

          // Send the email
          await this.sendSequenceEmail(send);
          
          // Log the send
          await supabase
            .from('email_sequence_logs')
            .insert({
              enrollment_id: send.enrollment_id,
              step_id: send.step_id,
              email_to: send.email,
              subject: send.subject,
              status: 'sent'
            });

          // Advance the enrollment
          await this.advanceEnrollment(send.enrollment_id, send.step_number);

          sent++;
          console.log(`✅ Sent: ${send.subject} to ${send.email}`);
        } catch (error) {
          console.error(`❌ Failed to send email to ${send.email}:`, error.message);
          
          // Log the failure
          await supabase
            .from('email_sequence_logs')
            .insert({
              enrollment_id: send.enrollment_id,
              step_id: send.step_id,
              email_to: send.email,
              subject: send.subject,
              status: 'failed',
              error_message: error.message
            });

          failed++;
        }
      }

      console.log('='.repeat(60));
      console.log(`📊 Summary: ${sent} sent, ${failed} failed, ${skipped} skipped`);
      console.log('='.repeat(60) + '\n');

      return { sent, failed, skipped };
    } catch (error) {
      console.error('❌ Error processing pending sends:', error);
      throw error;
    }
  }

  /**
   * Send a sequence email using the appropriate template
   * @param {object} send - Send data from get_pending_email_sends
   */
  async sendSequenceEmail(send) {
    // Generate email HTML based on template_key
    const html = await this.renderTemplate(send.template_key, send.context_data);
    
    // Use emailService to send
    await emailService.sendEmail(send.email, send.subject, html);
  }

  /**
   * Render email template based on template key
   * @param {string} templateKey - Template identifier
   * @param {object} contextData - Context data for template
   * @returns {Promise<string>} Rendered HTML
   */
  async renderTemplate(templateKey, contextData = {}) {
    // Map template keys to content
    const templates = {
      // Welcome sequence
      'welcome_day_0': {
        title: 'Welcome to Fund8r!',
        content: `
          <h2>Welcome to Fund8r - Your Trading Journey Starts Now!</h2>
          <p>Hi there,</p>
          <p>We're thrilled to have you join the Fund8r family! You're now part of a community of ambitious traders working towards their funded trading goals.</p>
          <h3>Here's what you can do next:</h3>
          <ul>
            <li><strong>Browse our challenges</strong> - Find the perfect evaluation program for your trading style</li>
            <li><strong>Complete your profile</strong> - Ensure your information is up to date</li>
            <li><strong>Explore resources</strong> - Check out our trading guides and tips</li>
          </ul>
          <p>Ready to get started? <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges" style="color: #3b82f6;">View Our Challenges</a></p>
          <p>If you have any questions, our support team is here to help!</p>
        `
      },
      'welcome_day_3': {
        title: 'Getting Started with Your Fund8r Challenge',
        content: `
          <h2>Getting Started with Your Fund8r Challenge</h2>
          <p>Hi there,</p>
          <p>It's been a few days since you joined Fund8r. Have you had a chance to explore our challenge options?</p>
          <h3>Quick Start Guide:</h3>
          <ol>
            <li><strong>Choose your challenge type</strong> - We offer 1-Step, 2-Step, and more</li>
            <li><strong>Select your account size</strong> - Start with what's comfortable for you</li>
            <li><strong>Complete your purchase</strong> - Get your MT5 credentials instantly</li>
            <li><strong>Start trading</strong> - Meet the profit targets while managing risk</li>
          </ol>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges" style="color: #3b82f6;">Browse Challenges</a></p>
        `
      },
      'welcome_day_7': {
        title: 'Pro Tips from Top Traders',
        content: `
          <h2>Pro Tips: How Top Traders Pass Their Challenges</h2>
          <p>Hi there,</p>
          <p>After working with thousands of traders, we've identified key strategies that successful traders use:</p>
          <h3>Top 5 Success Factors:</h3>
          <ol>
            <li><strong>Risk Management First</strong> - Never risk more than 1-2% per trade</li>
            <li><strong>Consistency Over Big Wins</strong> - Steady gains beat risky home runs</li>
            <li><strong>Stick to Your Plan</strong> - Have a trading plan and follow it</li>
            <li><strong>Review Your Trades</strong> - Learn from both wins and losses</li>
            <li><strong>Patience Pays Off</strong> - Don't rush to hit profit targets</li>
          </ol>
          <p>Ready to put these tips into action? <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges" style="color: #3b82f6;">Start Your Challenge</a></p>
        `
      },

      // During challenge sequence
      'challenge_day_1': {
        title: 'First Day Check-in',
        content: `
          <h2>You're Off to a Great Start!</h2>
          <p>Hi there,</p>
          <p>Congratulations on starting your Fund8r challenge! This is an exciting milestone, and we're here to support you every step of the way.</p>
          <h3>First Day Reminders:</h3>
          <ul>
            <li>Stay within your daily loss limit (${contextData.max_daily_loss || '5%'})</li>
            <li>Keep overall drawdown under control (${contextData.max_drawdown || '10%'})</li>
            <li>Trade with discipline - your plan is your best friend</li>
          </ul>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/dashboard" style="color: #3b82f6;">View Your Dashboard</a></p>
        `
      },
      'challenge_day_3': {
        title: 'Mid-Challenge Tips',
        content: `
          <h2>Stay on Track - You're Doing Great!</h2>
          <p>Hi there,</p>
          <p>You're a few days into your challenge now. How's it going?</p>
          <h3>Mid-Challenge Checklist:</h3>
          <ul>
            <li>Review your trades daily</li>
            <li>Check your progress toward profit targets</li>
            <li>Ensure you're maintaining proper risk management</li>
            <li>Stay patient - consistency is key</li>
          </ul>
          <p>Keep up the great work! <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/dashboard" style="color: #3b82f6;">Check Your Progress</a></p>
        `
      },
      'challenge_week_1': {
        title: 'Week 1 Complete',
        content: `
          <h2>Week 1 Complete - Your Progress Report</h2>
          <p>Hi there,</p>
          <p>Congratulations on completing your first week! That's a significant achievement.</p>
          <h3>Keep the Momentum Going:</h3>
          <ul>
            <li>Review what worked well this week</li>
            <li>Identify areas for improvement</li>
            <li>Maintain your risk management discipline</li>
            <li>Stay focused on your profit targets</li>
          </ul>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/dashboard" style="color: #3b82f6;">View Detailed Stats</a></p>
        `
      },
      'challenge_week_2': {
        title: 'Two Weeks In',
        content: `
          <h2>Keep Up the Momentum!</h2>
          <p>Hi there,</p>
          <p>Two weeks down! You're building great trading habits.</p>
          <h3>Final Push Tips:</h3>
          <ul>
            <li>Don't let emotions drive your decisions</li>
            <li>Stay patient - quality trades over quantity</li>
            <li>Review your risk parameters regularly</li>
            <li>You're closer to funded status than ever!</li>
          </ul>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/dashboard" style="color: #3b82f6;">Continue Trading</a></p>
        `
      },

      // Post failure sequence
      'failure_day_1': {
        title: 'Learn and Grow',
        content: `
          <h2>Learn from Every Trade - Your Next Attempt Awaits</h2>
          <p>Hi there,</p>
          <p>We know it's disappointing when a challenge doesn't go as planned. But here's the truth: every successful trader has faced setbacks. What sets them apart is how they respond.</p>
          <h3>Turn This into a Learning Experience:</h3>
          <ul>
            <li>Review what happened - was it risk management, strategy, or patience?</li>
            <li>Most traders succeed on their 2nd or 3rd attempt</li>
            <li>Take a short break, then come back stronger</li>
            <li>We're here to help you succeed</li>
          </ul>
          <p>Ready for another attempt? <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges" style="color: #3b82f6;">View Challenges</a></p>
        `
      },
      'failure_day_3': {
        title: 'Special Offer Inside',
        content: `
          <h2>Get Back in the Game with 20% Off</h2>
          <p>Hi there,</p>
          <p>We want to help you succeed. That's why we're offering you an exclusive 20% discount on your next challenge purchase.</p>
          <h3>Use code: <strong>COMEBACK20</strong></h3>
          <p>This is your chance to apply what you've learned and pass your challenge. Many of our funded traders succeeded after a failed attempt - you can too!</p>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges?coupon=COMEBACK20" style="color: #3b82f6;">Claim Your Discount</a></p>
          <p><em>Offer expires in 7 days</em></p>
        `
      },
      'failure_day_7': {
        title: 'Success Stories',
        content: `
          <h2>How Traders Bounced Back Stronger</h2>
          <p>Hi there,</p>
          <p>We wanted to share some inspiring stories from traders who failed their first challenge but went on to become consistently profitable with Fund8r.</p>
          <h3>Common Themes from Successful Traders:</h3>
          <ul>
            <li>"I focused on smaller, consistent wins instead of home runs"</li>
            <li>"I stuck to my risk management rules religiously"</li>
            <li>"I took my time and didn't rush the process"</li>
            <li>"I learned from my mistakes and adjusted my strategy"</li>
          </ul>
          <p>You have what it takes. <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges" style="color: #3b82f6;">Start Your Comeback</a></p>
        `
      },

      // Post success sequence
      'success_day_0': {
        title: 'Congratulations!',
        content: `
          <h2>🎉 Congratulations! You Passed Your Challenge!</h2>
          <p>Hi there,</p>
          <p>This is a HUGE achievement! You've demonstrated the discipline, skill, and consistency required to be a professional trader.</p>
          <h3>What Happens Next:</h3>
          <ol>
            <li>Our team will review your account (usually within 24-48 hours)</li>
            <li>You'll receive your funded account credentials</li>
            <li>Start trading with our capital and keep up to 80% of profits</li>
            <li>Request payouts according to your profit split</li>
          </ol>
          <p>Welcome to the funded trader club! 🎊</p>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/dashboard" style="color: #3b82f6;">View Your Dashboard</a></p>
        `
      },
      'success_day_7': {
        title: 'Funded Account Best Practices',
        content: `
          <h2>Your Funded Account: Next Steps & Best Practices</h2>
          <p>Hi there,</p>
          <p>Now that you're trading with our capital, here are some best practices to ensure long-term success:</p>
          <h3>Funded Trading Tips:</h3>
          <ul>
            <li><strong>Consistency is key</strong> - Continue the same disciplined approach that got you here</li>
            <li><strong>Respect the rules</strong> - Daily loss limits and max drawdown still apply</li>
            <li><strong>Regular payouts</strong> - You can request payouts bi-weekly or monthly</li>
            <li><strong>Keep learning</strong> - Markets evolve, and so should your skills</li>
          </ul>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/dashboard" style="color: #3b82f6;">Manage Your Account</a></p>
        `
      },
      'success_day_14': {
        title: 'Scale Your Trading',
        content: `
          <h2>Scale Your Trading: Increase Your Account Size</h2>
          <p>Hi there,</p>
          <p>Congratulations on your success with Fund8r! Have you thought about scaling up?</p>
          <h3>Benefits of Scaling:</h3>
          <ul>
            <li>Trade with more capital - same risk, higher rewards</li>
            <li>Increase your earning potential significantly</li>
            <li>Continue building your trading career</li>
            <li>Special rates for existing funded traders</li>
          </ul>
          <p>Ready to level up? <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges" style="color: #3b82f6;">Explore Larger Accounts</a></p>
        `
      },

      // Re-engagement sequence
      'reengagement_day_0': {
        title: 'We Miss You!',
        content: `
          <h2>We Miss You! Here's What You've Been Missing</h2>
          <p>Hi there,</p>
          <p>It's been a while since we've seen you at Fund8r. We hope everything is going well!</p>
          <h3>Recent Updates:</h3>
          <ul>
            <li>New challenge options with better profit splits</li>
            <li>Enhanced dashboard with detailed analytics</li>
            <li>New trading resources and educational content</li>
            <li>Improved support and faster account reviews</li>
          </ul>
          <p>We'd love to have you back! <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/dashboard" style="color: #3b82f6;">Return to Dashboard</a></p>
        `
      },
      'reengagement_day_7': {
        title: 'Exclusive Comeback Offer',
        content: `
          <h2>Exclusive Comeback Offer - Just for You</h2>
          <p>Hi there,</p>
          <p>We really want to see you succeed with Fund8r. That's why we're offering you an exclusive comeback discount.</p>
          <h3>Use code: <strong>WELCOME_BACK25</strong> for 25% off</h3>
          <p>This special offer is only available to valued members like you. Don't let this opportunity pass!</p>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges?coupon=WELCOME_BACK25" style="color: #3b82f6;">Claim Your Offer</a></p>
          <p><em>Limited time offer</em></p>
        `
      },
      'reengagement_day_14': {
        title: 'Last Chance',
        content: `
          <h2>Last Chance: Your Special Trading Opportunity</h2>
          <p>Hi there,</p>
          <p>This is our final email about your special comeback offer. We don't want you to miss out on this opportunity to restart your trading journey with Fund8r.</p>
          <h3>Why Choose Fund8r:</h3>
          <ul>
            <li>Industry-leading profit splits (up to 90%)</li>
            <li>Fast payouts and account reviews</li>
            <li>Flexible trading rules</li>
            <li>Supportive community of traders</li>
          </ul>
          <p>Your discount code <strong>WELCOME_BACK25</strong> expires soon!</p>
          <p><a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/challenges" style="color: #3b82f6;">Don't Miss Out</a></p>
        `
      }
    };

    const template = templates[templateKey] || {
      title: 'Fund8r Update',
      content: '<p>Thank you for being part of Fund8r!</p>'
    };

    // Basic HTML email wrapper
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${template.title}</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          h2 {
            color: #1f2937;
            margin-top: 0;
          }
          h3 {
            color: #374151;
            margin-top: 24px;
          }
          a {
            color: #3b82f6;
            text-decoration: none;
          }
          a:hover {
            text-decoration: underline;
          }
          ul, ol {
            padding-left: 24px;
          }
          li {
            margin-bottom: 8px;
          }
          .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #e5e7eb;
            font-size: 14px;
            color: #6b7280;
          }
        </style>
      </head>
      <body>
        ${template.content}
        <div class="footer">
          <p>Best regards,<br>The Fund8r Team</p>
          <p style="font-size: 12px;">
            <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}">Fund8r</a> | 
            <a href="${process.env.FRONTEND_URL || 'https://fund8r.com'}/support">Support</a>
          </p>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Advance enrollment to next step
   * @param {string} enrollmentId - Enrollment UUID
   * @param {number} currentStep - Current step number
   */
  async advanceEnrollment(enrollmentId, currentStep) {
    try {
      // Get enrollment details
      const { data: enrollment } = await supabase
        .from('email_sequence_enrollments')
        .select('sequence_id')
        .eq('id', enrollmentId)
        .single();

      if (!enrollment) {
        throw new Error('Enrollment not found');
      }

      // Get next step
      const nextStepNumber = currentStep + 1;
      const { data: nextStep } = await supabase
        .from('email_sequence_steps')
        .select('delay_days')
        .eq('sequence_id', enrollment.sequence_id)
        .eq('step_number', nextStepNumber)
        .maybeSingle();

      // Calculate next send time
      let updateData = {
        current_step: currentStep,
        updated_at: new Date().toISOString()
      };

      if (nextStep) {
        // There's another step
        const nextSendAt = new Date();
        nextSendAt.setDate(nextSendAt.getDate() + nextStep.delay_days);
        updateData.next_send_at = nextSendAt.toISOString();
      } else {
        // No more steps - mark as completed
        updateData.status = 'completed';
        updateData.completed_at = new Date().toISOString();
        updateData.next_send_at = null;
      }

      // Update enrollment
      await supabase
        .from('email_sequence_enrollments')
        .update(updateData)
        .eq('id', enrollmentId);

      console.log(`📈 Advanced enrollment ${enrollmentId} to step ${currentStep}${nextStep ? `, next send: ${updateData.next_send_at}` : ' (completed)'}`);
    } catch (error) {
      console.error('❌ Error advancing enrollment:', error);
      throw error;
    }
  }

  /**
   * Cancel a user's enrollment in a sequence
   * @param {string} userId - User's UUID
   * @param {string} sequenceName - Sequence name
   */
  async cancelEnrollment(userId, sequenceName) {
    try {
      const { data: sequence } = await supabase
        .from('email_sequences')
        .select('id')
        .eq('name', sequenceName)
        .single();

      if (!sequence) {
        throw new Error('Sequence not found');
      }

      await supabase
        .from('email_sequence_enrollments')
        .update({
          status: 'cancelled',
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .eq('sequence_id', sequence.id)
        .eq('status', 'active');

      console.log(`🚫 Cancelled ${sequenceName} enrollment for user ${userId}`);
    } catch (error) {
      console.error('❌ Error cancelling enrollment:', error);
      throw error;
    }
  }

  /**
   * Check for inactive users and enroll them in re-engagement sequence
   * A user is considered inactive if they haven't logged in for 30+ days
   * and don't have any active challenges
   */
  async checkInactiveUsers() {
    try {
      console.log('🔍 Checking for inactive users...');

      // Find users inactive for 30+ days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // Get user profiles with last login data
      const { data: inactiveUsers, error } = await supabase
        .from('user_profile')
        .select('user_id, email, last_login_at')
        .lt('last_login_at', thirtyDaysAgo.toISOString())
        .not('email', 'is', null);

      if (error) {
        console.error('❌ Error fetching inactive users:', error);
        return;
      }

      if (!inactiveUsers || inactiveUsers.length === 0) {
        console.log('✅ No inactive users found');
        return;
      }

      console.log(`📊 Found ${inactiveUsers.length} inactive user(s)`);

      let enrolled = 0;
      for (const user of inactiveUsers) {
        try {
          // Check if they have active challenges
          const { data: activeChallenges } = await supabase
            .from('user_challenges')
            .select('id')
            .eq('user_id', user.user_id)
            .in('status', ['active', 'in_progress'])
            .limit(1);

          if (activeChallenges && activeChallenges.length > 0) {
            // User has active challenges, skip
            continue;
          }

          // Check if already enrolled in re-engagement
          const { data: existing } = await supabase
            .from('email_sequence_enrollments')
            .select('id, status')
            .eq('user_id', user.user_id)
            .eq('sequence_id', (await supabase.from('email_sequences').select('id').eq('name', 're_engagement').single()).data.id)
            .in('status', ['active', 'completed'])
            .maybeSingle();

          if (existing && existing.status === 'active') {
            // Already enrolled and active
            continue;
          }

          // Check if completed recently (don't re-enroll within 60 days)
          if (existing && existing.status === 'completed') {
            const { data: lastLog } = await supabase
              .from('email_sequence_logs')
              .select('sent_at')
              .eq('enrollment_id', existing.id)
              .order('sent_at', { ascending: false })
              .limit(1)
              .single();

            if (lastLog) {
              const daysSinceCompletion = Math.floor((new Date() - new Date(lastLog.sent_at)) / (1000 * 60 * 60 * 24));
              if (daysSinceCompletion < 60) {
                continue; // Don't re-engage too soon
              }
            }
          }

          // Enroll in re-engagement sequence
          await this.enrollUser(user.user_id, 're_engagement', {
            last_login: user.last_login_at
          });
          enrolled++;
        } catch (error) {
          console.error(`❌ Error processing user ${user.user_id}:`, error.message);
        }
      }

      console.log(`✅ Enrolled ${enrolled} inactive user(s) in re-engagement sequence`);
    } catch (error) {
      console.error('❌ Error checking inactive users:', error);
    }
  }
}

// Export singleton instance
const emailSequenceService = new EmailSequenceService();
export default emailSequenceService;
