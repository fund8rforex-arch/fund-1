/**
 * Email Sequence Service Example
 * 
 * This is an example implementation showing how to integrate
 * the sequence email templates into an automated system.
 * 
 * To use:
 * 1. Rename to emailSequenceService.js
 * 2. Implement database logging
 * 3. Set up scheduling system (cron/queue)
 * 4. Add user preference checking
 * 5. Integrate with your user tracking system
 */

import emailService from './emailService.js';
import { createClient } from '@supabase/supabase-js';

// Supabase client (adjust based on your setup)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

class EmailSequenceService {
  constructor() {
    this.emailService = emailService;
  }

  /**
   * Send welcome email - Day 1
   * Triggered: Immediately after user registration
   */
  async sendWelcomeDay1(user) {
    try {
      // Check if user has opted out
      if (await this.hasOptedOut(user.id)) {
        console.log(`User ${user.id} has opted out, skipping email`);
        return;
      }

      // Check if already sent
      if (await this.wasAlreadySent(user.id, 'welcome', 'day-1')) {
        console.log(`Welcome day-1 already sent to user ${user.id}`);
        return;
      }

      // Prepare data
      const data = {
        firstName: user.first_name || user.email?.split('@')[0],
        challengeType: user.challenge?.type || 'Challenge',
        accountSize: this.formatNumber(user.challenge?.size || 10000),
        profitSplit: user.challenge?.profit_split || '80',
        headerTitle: 'WELCOME TO FUND8R',
        headerSubtitle: 'Your Trading Journey Begins'
      };

      // Send email
      await this.emailService.sendSequenceEmail(
        user.email,
        'welcome',
        'day-1',
        data
      );

      // Log in database
      await this.logSequenceEmail(user.id, 'welcome', 'day-1');

      console.log(`✅ Welcome day-1 sent to ${user.email}`);
    } catch (error) {
      console.error(`Error sending welcome day-1 to ${user.id}:`, error);
      // Log error but don't throw (email failures shouldn't break app)
    }
  }

  /**
   * Send during challenge email - Day 7
   * Triggered: 7 days after first trade
   */
  async sendChallengeDay7(user, stats) {
    try {
      if (await this.hasOptedOut(user.id)) return;
      if (await this.wasAlreadySent(user.id, 'during-challenge', 'day-7')) return;

      // Calculate progress indicators
      const isProfitable = stats.pnl > 0;
      const progressPercent = (stats.pnl / stats.profitTarget) * 100;
      const isAheadOfPace = progressPercent > 50; // At day 7, >50% is ahead
      const isBehindPace = progressPercent < 20;

      const data = {
        firstName: user.first_name || user.email?.split('@')[0],
        currentPnL: this.formatCurrency(stats.pnl),
        progressPercent: Math.round(progressPercent),
        tradeCount: stats.tradeCount,
        winRate: Math.round(stats.winRate),
        isProfitable,
        isAheadOfPace,
        isBehindPace,
        headerTitle: 'WEEK 1 COMPLETE',
        headerSubtitle: 'Your Progress Report'
      };

      await this.emailService.sendSequenceEmail(
        user.email,
        'during-challenge',
        'day-7',
        data
      );

      await this.logSequenceEmail(user.id, 'during-challenge', 'day-7', {
        progress: progressPercent,
        pnl: stats.pnl
      });

      console.log(`✅ Challenge day-7 sent to ${user.email}`);
    } catch (error) {
      console.error(`Error sending challenge day-7 to ${user.id}:`, error);
    }
  }

  /**
   * Send post-failure email - Immediate
   * Triggered: Immediately after challenge breach
   */
  async sendPostFailureImmediate(user, breach) {
    try {
      if (await this.hasOptedOut(user.id)) return;

      // Generate discount code
      const discountCode = await this.generateDiscountCode(user.id, 20);

      const data = {
        firstName: user.first_name || user.email?.split('@')[0],
        breachReason: breach.reason || 'Max Drawdown Exceeded',
        finalPnL: this.formatCurrency(breach.finalPnL),
        tradeCount: breach.tradeCount,
        discountPercent: '20',
        headerTitle: 'WE UNDERSTAND',
        headerSubtitle: 'Every Champion Has a Comeback'
      };

      await this.emailService.sendSequenceEmail(
        user.email,
        'post-failure',
        'immediate',
        data
      );

      await this.logSequenceEmail(user.id, 'post-failure', 'immediate', {
        breachReason: breach.reason,
        discountCode
      });

      console.log(`✅ Post-failure immediate sent to ${user.email}`);
    } catch (error) {
      console.error(`Error sending post-failure immediate to ${user.id}:`, error);
    }
  }

  /**
   * Send post-success email - Immediate
   * Triggered: When user passes challenge
   */
  async sendPostSuccessImmediate(user, passData) {
    try {
      if (await this.hasOptedOut(user.id)) return;

      const keepAmount = (passData.fundedAmount * passData.profitSplit) / 100;

      const data = {
        firstName: user.first_name || user.email?.split('@')[0],
        fundedAmount: this.formatNumber(passData.fundedAmount),
        profitSplit: passData.profitSplit,
        daysToPass: passData.daysToPass,
        winRate: Math.round(passData.winRate),
        keepAmount: this.formatNumber(keepAmount),
        headerTitle: 'CONGRATULATIONS',
        headerSubtitle: 'You\'re Now a Funded Trader!'
      };

      await this.emailService.sendSequenceEmail(
        user.email,
        'post-success',
        'immediate',
        data
      );

      await this.logSequenceEmail(user.id, 'post-success', 'immediate', {
        fundedAmount: passData.fundedAmount,
        daysToPass: passData.daysToPass
      });

      console.log(`✅ Post-success immediate sent to ${user.email}`);
    } catch (error) {
      console.error(`Error sending post-success immediate to ${user.id}:`, error);
    }
  }

  /**
   * Send re-engagement email - Day 30
   * Triggered: 30 days of inactivity
   */
  async sendReengagementDay30(user) {
    try {
      if (await this.hasOptedOut(user.id)) return;
      if (await this.wasAlreadySent(user.id, 're-engagement', 'day-30')) return;

      const data = {
        firstName: user.first_name || user.email?.split('@')[0],
        headerTitle: 'WE MISS YOU',
        headerSubtitle: 'Come Back and Finish Strong'
      };

      await this.emailService.sendSequenceEmail(
        user.email,
        're-engagement',
        'day-30',
        data
      );

      await this.logSequenceEmail(user.id, 're-engagement', 'day-30');

      console.log(`✅ Re-engagement day-30 sent to ${user.email}`);
    } catch (error) {
      console.error(`Error sending re-engagement day-30 to ${user.id}:`, error);
    }
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  /**
   * Check if user has opted out of emails
   */
  async hasOptedOut(userId) {
    try {
      const { data, error } = await supabase
        .from('user_preferences')
        .select('email_notifications')
        .eq('user_id', userId)
        .single();

      if (error) return false; // Default to allowing emails
      return data.email_notifications === false;
    } catch (error) {
      console.error('Error checking opt-out status:', error);
      return false; // Fail open
    }
  }

  /**
   * Check if sequence email was already sent
   */
  async wasAlreadySent(userId, sequenceName, step) {
    try {
      const { data, error } = await supabase
        .from('sequence_emails_log')
        .select('id')
        .eq('user_id', userId)
        .eq('sequence_name', sequenceName)
        .eq('step', step)
        .single();

      return !!data;
    } catch (error) {
      return false; // If error, assume not sent
    }
  }

  /**
   * Log sent email in database
   */
  async logSequenceEmail(userId, sequenceName, step, metadata = {}) {
    try {
      const { error } = await supabase
        .from('sequence_emails_log')
        .insert({
          user_id: userId,
          sequence_name: sequenceName,
          step: step,
          sent_at: new Date().toISOString(),
          metadata: metadata
        });

      if (error) {
        console.error('Error logging sequence email:', error);
      }
    } catch (error) {
      console.error('Error logging sequence email:', error);
    }
  }

  /**
   * Generate discount code for user
   */
  async generateDiscountCode(userId, percent) {
    // Implement your discount code generation logic
    return `COMEBACK${percent}`;
  }

  /**
   * Format number with commas
   */
  formatNumber(num) {
    return new Intl.NumberFormat('en-US').format(num);
  }

  /**
   * Format currency (with sign)
   */
  formatCurrency(num) {
    const sign = num >= 0 ? '+' : '';
    return `${sign}$${this.formatNumber(Math.abs(num))}`;
  }

  // ============================================================
  // Batch Processing (for cron jobs)
  // ============================================================

  /**
   * Process all pending welcome emails
   * Run this daily
   */
  async processWelcomeEmails() {
    try {
      console.log('🔄 Processing welcome sequence emails...');

      // Day 1: Users registered today
      const newUsers = await this.getUsersRegisteredDaysAgo(0);
      for (const user of newUsers) {
        await this.sendWelcomeDay1(user);
        await this.delay(1000); // Rate limiting
      }

      // Day 3: Users registered 3 days ago
      const day3Users = await this.getUsersRegisteredDaysAgo(3);
      for (const user of day3Users) {
        await this.sendSequenceIfNotSent(user, 'welcome', 'day-3');
        await this.delay(1000);
      }

      // Day 5, 7, 10 (similar logic)
      // ... implement for other days

      console.log('✅ Welcome sequence processing complete');
    } catch (error) {
      console.error('Error processing welcome emails:', error);
    }
  }

  /**
   * Process during-challenge emails
   * Run this daily
   */
  async processChallengeEmails() {
    try {
      console.log('🔄 Processing challenge sequence emails...');

      // Get active challenges
      const activeChallenges = await this.getActiveChallenges();

      for (const challenge of activeChallenges) {
        const daysActive = this.getDaysSince(challenge.started_at);
        
        // Send appropriate email based on days
        if (daysActive === 1) {
          await this.sendSequenceIfNotSent(challenge.user, 'during-challenge', 'day-1');
        } else if (daysActive === 7) {
          const stats = await this.getChallengeStats(challenge.id);
          await this.sendChallengeDay7(challenge.user, stats);
        }
        // ... handle other days

        await this.delay(1000);
      }

      console.log('✅ Challenge sequence processing complete');
    } catch (error) {
      console.error('Error processing challenge emails:', error);
    }
  }

  /**
   * Helper: Get users registered N days ago
   */
  async getUsersRegisteredDaysAgo(days) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - days);
    
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .gte('created_at', targetDate.toISOString())
      .lt('created_at', new Date(targetDate.getTime() + 86400000).toISOString());

    return data || [];
  }

  /**
   * Helper: Get active challenges
   */
  async getActiveChallenges() {
    const { data, error } = await supabase
      .from('challenges')
      .select('*, user:users(*)')
      .eq('status', 'active');

    return data || [];
  }

  /**
   * Helper: Calculate days since date
   */
  getDaysSince(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  /**
   * Helper: Delay execution
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default new EmailSequenceService();
