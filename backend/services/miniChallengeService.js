import { supabase } from '../config/supabase.js';
import emailService from './emailService.js';

/**
 * Mini Challenge Service
 * Handles free mini challenge enrollments, progress tracking, rule evaluation, and conversion offers
 */
class MiniChallengeService {
  constructor() {
    this.enabled = process.env.MINI_CHALLENGE_ENABLED !== 'false';
  }

  /**
   * Get all active mini challenge templates
   */
  async listTemplates() {
    const { data, error } = await supabase
      .from('mini_challenge_templates')
      .select('*')
      .eq('is_active', true)
      .order('duration_days', { ascending: true });

    if (error) throw error;
    return data;
  }

  /**
   * Get a specific template by ID
   */
  async getTemplate(templateId) {
    const { data, error } = await supabase
      .from('mini_challenge_templates')
      .select('*')
      .eq('id', templateId)
      .eq('is_active', true)
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Enroll a user in a mini challenge
   */
  async enrollUser(userId, templateId) {
    // Check if user already has an active run
    const { data: existingRun } = await supabase
      .from('mini_challenge_runs')
      .select('id, status')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle();

    if (existingRun) {
      throw new Error('You already have an active mini challenge. Complete it before starting a new one.');
    }

    // Get template details
    const template = await this.getTemplate(templateId);
    if (!template) {
      throw new Error('Mini challenge template not found');
    }

    // Calculate end date
    const startAt = new Date();
    const endAt = new Date(startAt);
    endAt.setDate(endAt.getDate() + template.duration_days);

    // Generate demo MT5 credentials (for simulation/demo purposes)
    const mt5Login = `MINI${Date.now()}`;
    const mt5Password = this.generatePassword();
    const mt5Server = 'MiniChallenge-Demo';

    // Create the run
    const { data: run, error } = await supabase
      .from('mini_challenge_runs')
      .insert({
        user_id: userId,
        template_id: templateId,
        status: 'active',
        start_at: startAt.toISOString(),
        end_at: endAt.toISOString(),
        mt5_login: mt5Login,
        mt5_password: mt5Password,
        mt5_server: mt5Server,
        initial_balance: template.initial_balance,
        current_balance: template.initial_balance,
        profit_loss: 0
      })
      .select()
      .single();

    if (error) throw error;

    // Create initial progress entry
    await supabase
      .from('mini_challenge_progress')
      .insert({
        run_id: run.id,
        balance: template.initial_balance,
        equity: template.initial_balance,
        profit_loss: 0,
        daily_drawdown_pct: 0,
        max_drawdown_pct: 0,
        trade_count: 0,
        trading_days: 0
      });

    // Send enrollment email
    try {
      await emailService.sendMiniChallengeStartEmail(userId, run, template);
    } catch (emailError) {
      console.warn('Failed to send enrollment email:', emailError);
    }

    return {
      run,
      template,
      credentials: {
        login: mt5Login,
        password: mt5Password,
        server: mt5Server
      }
    };
  }

  /**
   * Get active run for a user
   */
  async getActiveRun(userId) {
    const { data, error } = await supabase
      .from('mini_challenge_runs')
      .select(`
        *,
        mini_challenge_templates (*)
      `)
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  /**
   * Get run by ID with template details
   */
  async getRun(runId, userId = null) {
    let query = supabase
      .from('mini_challenge_runs')
      .select(`
        *,
        mini_challenge_templates (*)
      `)
      .eq('id', runId);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    return data;
  }

  /**
   * Get progress history for a run
   */
  async getProgress(runId, userId = null) {
    // Verify run belongs to user if userId provided
    if (userId) {
      const run = await this.getRun(runId, userId);
      if (!run) {
        throw new Error('Run not found or access denied');
      }
    }

    const { data, error } = await supabase
      .from('mini_challenge_progress')
      .select('*')
      .eq('run_id', runId)
      .order('timestamp', { ascending: true });

    if (error) throw error;
    return data;
  }

  /**
   * Submit trade update (for manual/log ingestion)
   */
  async submitTradeUpdate(runId, userId, tradeData) {
    const run = await this.getRun(runId, userId);
    if (!run) {
      throw new Error('Run not found or access denied');
    }

    if (run.status !== 'active') {
      throw new Error('This mini challenge is not active');
    }

    const template = run.mini_challenge_templates;

    // Calculate metrics
    const balance = tradeData.balance || run.current_balance;
    const equity = tradeData.equity || balance;
    const profitLoss = balance - run.initial_balance;
    const dailyDrawdownPct = tradeData.daily_drawdown_pct || 0;
    const maxDrawdownPct = tradeData.max_drawdown_pct || 0;

    // Insert progress entry
    const { data: progress, error: progressError } = await supabase
      .from('mini_challenge_progress')
      .insert({
        run_id: runId,
        balance,
        equity,
        profit_loss: profitLoss,
        daily_drawdown_pct: dailyDrawdownPct,
        max_drawdown_pct: maxDrawdownPct,
        trade_count: tradeData.trade_count || 0,
        trading_days: tradeData.trading_days || 0,
        metadata: tradeData.metadata || {}
      })
      .select()
      .single();

    if (progressError) throw progressError;

    // Update run's current state
    await supabase
      .from('mini_challenge_runs')
      .update({
        current_balance: balance,
        profit_loss: profitLoss,
        updated_at: new Date().toISOString()
      })
      .eq('id', runId);

    // Check rules
    const ruleCheckResult = await this.checkRules(runId, {
      balance,
      equity,
      profitLoss,
      dailyDrawdownPct,
      maxDrawdownPct,
      profitTargetPct: template.profit_target_pct,
      maxDailyLossPct: template.max_daily_loss_pct,
      maxTotalLossPct: template.max_total_loss_pct,
      profitTargetAmount: template.profit_target_amount
    });

    return {
      progress,
      ruleCheck: ruleCheckResult
    };
  }

  /**
   * Check rules for a mini challenge run
   * Reuses similar logic to monitoringService
   */
  async checkRules(runId, metrics) {
    const run = await this.getRun(runId);
    if (!run || run.status !== 'active') {
      return { passed: false, reason: 'Run not active' };
    }

    const violations = [];

    // Check profit target
    if (metrics.profitLoss >= metrics.profitTargetAmount) {
      await this.completeRun(runId, true);
      return { 
        passed: true, 
        completed: true, 
        reason: 'Profit target reached!' 
      };
    }

    // Check daily drawdown violation
    if (metrics.dailyDrawdownPct > metrics.maxDailyLossPct) {
      violations.push({
        rule: 'daily_drawdown',
        value: metrics.dailyDrawdownPct,
        limit: metrics.maxDailyLossPct,
        severity: 'critical'
      });
    }

    // Check max drawdown violation
    if (metrics.maxDrawdownPct > metrics.maxTotalLossPct) {
      violations.push({
        rule: 'max_drawdown',
        value: metrics.maxDrawdownPct,
        limit: metrics.maxTotalLossPct,
        severity: 'critical'
      });
    }

    // If critical violations, fail the run
    if (violations.length > 0) {
      const criticalViolations = violations.filter(v => v.severity === 'critical');
      if (criticalViolations.length > 0) {
        const failureReason = criticalViolations
          .map(v => `${v.rule}: ${v.value.toFixed(2)}% exceeds limit of ${v.limit}%`)
          .join('; ');
        
        await this.failRun(runId, failureReason);
        
        return {
          passed: false,
          failed: true,
          violations,
          reason: failureReason
        };
      }
    }

    return {
      passed: true,
      violations
    };
  }

  /**
   * Complete a mini challenge run
   */
  async completeRun(runId, profitTargetMet = false) {
    const run = await this.getRun(runId);
    if (!run) {
      throw new Error('Run not found');
    }

    const { error } = await supabase
      .from('mini_challenge_runs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        profit_target_met: profitTargetMet,
        updated_at: new Date().toISOString()
      })
      .eq('id', runId);

    if (error) throw error;

    // Generate offer if profit target was met
    if (profitTargetMet) {
      await this.generateOffer(runId);
    }

    // Send completion email
    try {
      await emailService.sendMiniChallengeCompleteEmail(run.user_id, run, profitTargetMet);
    } catch (emailError) {
      console.warn('Failed to send completion email:', emailError);
    }

    return { completed: true };
  }

  /**
   * Fail a mini challenge run
   */
  async failRun(runId, reason) {
    const run = await this.getRun(runId);
    if (!run) {
      throw new Error('Run not found');
    }

    const { error } = await supabase
      .from('mini_challenge_runs')
      .update({
        status: 'failed',
        failed_at: new Date().toISOString(),
        failure_reason: reason,
        updated_at: new Date().toISOString()
      })
      .eq('id', runId);

    if (error) throw error;

    // Send failure email
    try {
      await emailService.sendMiniChallengeFailedEmail(run.user_id, run, reason);
    } catch (emailError) {
      console.warn('Failed to send failure email:', emailError);
    }

    return { failed: true };
  }

  /**
   * Generate conversion offer for completed run
   */
  async generateOffer(runId) {
    const run = await this.getRun(runId);
    if (!run) {
      throw new Error('Run not found');
    }

    // Check if offer already exists
    const { data: existingOffer } = await supabase
      .from('mini_challenge_offers')
      .select('id')
      .eq('run_id', runId)
      .maybeSingle();

    if (existingOffer) {
      return existingOffer;
    }

    const template = run.mini_challenge_templates;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // Offer valid for 30 days

    const { data: offer, error } = await supabase
      .from('mini_challenge_offers')
      .insert({
        run_id: runId,
        user_id: run.user_id,
        offer_type: 'upgrade_discount',
        discount_pct: template.conversion_offer_pct,
        expires_at: expiresAt.toISOString()
      })
      .select()
      .single();

    if (error) throw error;

    // Send offer email
    try {
      await emailService.sendMiniChallengeOfferEmail(run.user_id, run, offer);
    } catch (emailError) {
      console.warn('Failed to send offer email:', emailError);
    }

    return offer;
  }

  /**
   * Get offers for a user
   */
  async getUserOffers(userId) {
    const { data, error } = await supabase
      .from('mini_challenge_offers')
      .select(`
        *,
        mini_challenge_runs (
          id,
          template_id,
          completed_at,
          profit_loss,
          mini_challenge_templates (
            template_name,
            description
          )
        )
      `)
      .eq('user_id', userId)
      .eq('is_redeemed', false)
      .gt('expires_at', new Date().toISOString())
      .order('issued_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  /**
   * Redeem a conversion offer (20% upgrade discount)
   */
  async redeemOffer(offerId, userId, challengeTypeId, accountSize) {
    // Get offer with locking to prevent double redemption
    const { data: offer, error: offerError } = await supabase
      .from('mini_challenge_offers')
      .select('*')
      .eq('id', offerId)
      .eq('user_id', userId)
      .eq('is_redeemed', false)
      .single();

    if (offerError || !offer) {
      throw new Error('Offer not found, already redeemed, or expired');
    }

    // Check expiration
    if (new Date(offer.expires_at) < new Date()) {
      throw new Error('This offer has expired');
    }

    // Get the challenge pricing
    const { data: pricing, error: pricingError } = await supabase
      .from('challenge_pricing')
      .select('*')
      .eq('challenge_type_id', challengeTypeId)
      .eq('account_size', accountSize)
      .single();

    if (pricingError || !pricing) {
      throw new Error('Challenge pricing not found');
    }

    // Calculate discounted price
    const discountMultiplier = (100 - offer.discount_pct) / 100;
    const discountedPrice = pricing.discount_price * discountMultiplier;

    // Create user challenge with discounted price
    const { data: userChallenge, error: challengeError } = await supabase
      .from('user_challenges')
      .insert({
        user_id: userId,
        challenge_type_id: challengeTypeId,
        account_size: accountSize,
        amount_paid: discountedPrice,
        status: 'active',
        start_date: new Date().toISOString(),
        purchase_date: new Date().toISOString()
      })
      .select()
      .single();

    if (challengeError) throw challengeError;

    // Mark offer as redeemed
    const { error: updateError } = await supabase
      .from('mini_challenge_offers')
      .update({
        is_redeemed: true,
        redeemed_at: new Date().toISOString(),
        redeemed_challenge_id: userChallenge.id,
        redemption_count: (offer.redemption_count || 0) + 1
      })
      .eq('id', offerId)
      .eq('is_redeemed', false); // Double-check to prevent race condition

    if (updateError) {
      // Rollback user challenge creation
      await supabase
        .from('user_challenges')
        .delete()
        .eq('id', userChallenge.id);
      throw new Error('Failed to redeem offer. Please try again.');
    }

    // Update mini challenge run status to converted
    await supabase
      .from('mini_challenge_runs')
      .update({
        status: 'converted',
        updated_at: new Date().toISOString()
      })
      .eq('id', offer.run_id);

    return {
      userChallenge,
      discountApplied: offer.discount_pct,
      amountPaid: discountedPrice,
      originalPrice: pricing.discount_price
    };
  }

  /**
   * Auto-complete expired runs (cron job)
   */
  async autoCompleteExpiredRuns() {
    // Call the database function
    const { error } = await supabase.rpc('expire_mini_challenge_runs');
    if (error) {
      console.error('Error expiring runs:', error);
      throw error;
    }

    // Generate offers for newly completed runs
    const { error: offerError } = await supabase.rpc('generate_completion_offers');
    if (offerError) {
      console.error('Error generating offers:', offerError);
      throw offerError;
    }

    return { success: true };
  }

  /**
   * Get run status with detailed info
   */
  async getRunStatus(runId, userId = null) {
    const run = await this.getRun(runId, userId);
    if (!run) {
      throw new Error('Run not found');
    }

    const progress = await this.getProgress(runId, userId);
    const latestProgress = progress.length > 0 ? progress[progress.length - 1] : null;

    // Check if there's an offer
    let offer = null;
    if (run.status === 'completed' && run.profit_target_met) {
      const { data: offerData } = await supabase
        .from('mini_challenge_offers')
        .select('*')
        .eq('run_id', runId)
        .eq('is_redeemed', false)
        .maybeSingle();
      offer = offerData;
    }

    return {
      run,
      template: run.mini_challenge_templates,
      latestProgress,
      progressHistory: progress,
      offer,
      daysRemaining: this.calculateDaysRemaining(run.end_at),
      isExpired: new Date(run.end_at) < new Date()
    };
  }

  /**
   * Calculate days remaining
   */
  calculateDaysRemaining(endAt) {
    const now = new Date();
    const end = new Date(endAt);
    const diffTime = end - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  }

  /**
   * Generate a random password
   */
  generatePassword(length = 12) {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return password;
  }
}

export default new MiniChallengeService();
