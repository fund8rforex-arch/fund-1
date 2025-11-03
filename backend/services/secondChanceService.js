import { supabase } from '../config/supabase.js';
import emailService from './emailService.js';

class SecondChanceService {
  constructor() {
    // Near-miss thresholds
    this.PROFIT_MISS_THRESHOLD = 1.0; // < 1% from target
    this.DAILY_LOSS_NEAR_MISS_THRESHOLD = 0.5; // < 0.5% over limit
    this.PAID_RETRY_DISCOUNT = 50; // 50% discount
    this.OFFER_EXPIRY_DAYS = 7; // Offers expire in 7 days
    this.EXTENSION_DAYS = 3; // Days to extend for last-day failure
    this.PAUSE_DURATION_HOURS = 48; // 48 hour pause window
    this.PAUSE_BASE_FEE = 50; // Base fee in USD
  }

  /**
   * Record challenge outcome and generate appropriate offers
   * @param {Object} challengeData - Challenge completion data
   * @returns {Object} Outcome record and any offers created
   */
  async recordOutcome(challengeData) {
    try {
      const {
        userId,
        challengeId,
        challengeTypeId,
        outcomeStatus,
        finalBalance,
        initialBalance,
        profitPercentage,
        profitTarget,
        maxDailyLossBreach = 0,
        maxDrawdownBreach = 0,
        consistencyScore = 0,
        tradingDaysCompleted = 0,
        tradingDaysRequired = 0,
        failureReason = null,
        failedOnLastDay = false
      } = challengeData;

      // Calculate profit metrics
      const profitMiss = profitTarget - profitPercentage;
      
      // Determine near-miss type
      let nearMissType = 'none';
      let eligibleForRetry = false;

      if (outcomeStatus === 'failed') {
        // Check for near-miss scenarios
        if (profitMiss > 0 && profitMiss < this.PROFIT_MISS_THRESHOLD) {
          nearMissType = 'profit_miss';
          eligibleForRetry = true;
        } else if (maxDailyLossBreach > 0 && maxDailyLossBreach < this.DAILY_LOSS_NEAR_MISS_THRESHOLD) {
          nearMissType = 'daily_loss_breach';
          eligibleForRetry = true;
        } else if (failedOnLastDay) {
          nearMissType = 'last_day_failure';
          eligibleForRetry = true;
        }
      }

      // Insert challenge outcome
      const { data: outcome, error: outcomeError } = await supabase
        .from('challenge_outcomes')
        .insert({
          user_id: userId,
          challenge_id: challengeId,
          challenge_type_id: challengeTypeId,
          outcome_status: outcomeStatus,
          final_balance: finalBalance,
          initial_balance: initialBalance,
          profit_percentage: profitPercentage,
          profit_target: profitTarget,
          profit_miss_percentage: profitMiss,
          max_daily_loss_breach: maxDailyLossBreach,
          max_drawdown_breach: maxDrawdownBreach,
          consistency_score: consistencyScore,
          trading_days_completed: tradingDaysCompleted,
          trading_days_required: tradingDaysRequired,
          failure_reason: failureReason,
          failed_on_last_day: failedOnLastDay,
          eligible_for_retry: eligibleForRetry,
          near_miss_type: nearMissType
        })
        .select()
        .single();

      if (outcomeError) {
        console.error('Error recording challenge outcome:', outcomeError);
        throw outcomeError;
      }

      console.log(`✅ Recorded challenge outcome for challenge ${challengeId}: ${outcomeStatus}, near-miss: ${nearMissType}`);

      // Generate offers for eligible near-misses
      let offers = [];
      if (eligibleForRetry) {
        offers = await this.generateNearMissOffers(outcome);
      }

      return {
        outcome,
        offers
      };
    } catch (error) {
      console.error('Error in recordOutcome:', error);
      throw error;
    }
  }

  /**
   * Generate near-miss offers based on outcome
   * @param {Object} outcome - Challenge outcome record
   * @returns {Array} Created offers
   */
  async generateNearMissOffers(outcome) {
    try {
      const offers = [];
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + this.OFFER_EXPIRY_DAYS);

      // Check VIP membership for enhanced benefits
      const vipMembership = await this.getActiveVIPMembership(outcome.user_id);

      switch (outcome.near_miss_type) {
        case 'profit_miss':
          // Profit miss < 1% → paid retry with 50% discount
          const paidRetryOffer = {
            user_id: outcome.user_id,
            challenge_outcome_id: outcome.id,
            challenge_type_id: outcome.challenge_type_id,
            offer_type: 'paid_retry',
            discount_percentage: this.PAID_RETRY_DISCOUNT,
            is_free: false,
            status: 'pending',
            expires_at: expiresAt.toISOString(),
            offer_reason: `Profit target missed by only ${outcome.profit_miss_percentage.toFixed(2)}%`,
            offer_details: {
              profit_achieved: outcome.profit_percentage,
              profit_target: outcome.profit_target,
              profit_miss: outcome.profit_miss_percentage
            }
          };
          
          const { data: paidOffer } = await supabase
            .from('near_miss_offers')
            .insert(paidRetryOffer)
            .select()
            .single();
          
          offers.push(paidOffer);
          console.log(`✅ Created paid retry offer with ${this.PAID_RETRY_DISCOUNT}% discount`);
          break;

        case 'daily_loss_breach':
          // Daily loss breach < 0.5% → free retry with stricter monitoring
          const freeRetryOffer = {
            user_id: outcome.user_id,
            challenge_outcome_id: outcome.id,
            challenge_type_id: outcome.challenge_type_id,
            offer_type: 'free_retry',
            discount_percentage: 100,
            is_free: true,
            stricter_monitoring: true,
            monitoring_payload: {
              enhanced_monitoring: true,
              reduced_daily_loss_threshold: 0.5, // Reduce threshold by 0.5%
              warning_at_75_percent: true
            },
            status: 'pending',
            expires_at: expiresAt.toISOString(),
            offer_reason: `Daily loss breach of only ${outcome.max_daily_loss_breach.toFixed(2)}%`,
            offer_details: {
              breach_amount: outcome.max_daily_loss_breach,
              will_apply_stricter_monitoring: true
            }
          };
          
          const { data: freeOffer } = await supabase
            .from('near_miss_offers')
            .insert(freeRetryOffer)
            .select()
            .single();
          
          offers.push(freeOffer);
          console.log(`✅ Created free retry offer with stricter monitoring`);
          break;

        case 'last_day_failure':
          // Failed on last day → extension offer
          const extensionOffer = {
            user_id: outcome.user_id,
            challenge_outcome_id: outcome.id,
            challenge_type_id: outcome.challenge_type_id,
            offer_type: 'extension',
            extension_days: this.EXTENSION_DAYS,
            discount_percentage: 0,
            is_free: true,
            status: 'pending',
            expires_at: expiresAt.toISOString(),
            offer_reason: 'Challenge failed on the last day',
            offer_details: {
              extension_days: this.EXTENSION_DAYS,
              trading_days_completed: outcome.trading_days_completed,
              trading_days_required: outcome.trading_days_required
            }
          };
          
          const { data: extOffer } = await supabase
            .from('near_miss_offers')
            .insert(extensionOffer)
            .select()
            .single();
          
          offers.push(extOffer);
          console.log(`✅ Created extension offer for ${this.EXTENSION_DAYS} days`);
          break;
      }

      // Send email notifications for offers (stub for now)
      for (const offer of offers) {
        try {
          await this.sendOfferNotificationEmail(outcome.user_id, offer);
        } catch (emailError) {
          console.error('Error sending offer email:', emailError);
          // Don't throw - email failure shouldn't block offer creation
        }
      }

      return offers;
    } catch (error) {
      console.error('Error generating near-miss offers:', error);
      throw error;
    }
  }

  /**
   * Get user's active VIP membership
   * @param {String} userId - User ID
   * @returns {Object|null} VIP membership or null
   */
  async getActiveVIPMembership(userId) {
    try {
      const { data, error } = await supabase
        .from('vip_memberships')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active')
        .gt('expiry_date', new Date().toISOString())
        .maybeSingle();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error fetching VIP membership:', error);
      return null;
    }
  }

  /**
   * Request challenge pause
   * @param {String} userId - User ID
   * @param {String} challengeId - Challenge ID
   * @param {Object} options - Pause options
   * @returns {Object} Pause record
   */
  async requestPause(userId, challengeId, options = {}) {
    try {
      const { reason = '', pauseFee = this.PAUSE_BASE_FEE } = options;

      // Check for existing active pause
      const { data: existingPause } = await supabase
        .from('progress_preservation')
        .select('*')
        .eq('challenge_id', challengeId)
        .eq('pause_status', 'active')
        .maybeSingle();

      if (existingPause) {
        throw new Error('Challenge already has an active pause');
      }

      // Calculate pause end time
      const pauseEnd = new Date();
      pauseEnd.setHours(pauseEnd.getHours() + this.PAUSE_DURATION_HOURS);

      // Create pause record
      const { data: pause, error } = await supabase
        .from('progress_preservation')
        .insert({
          user_id: userId,
          challenge_id: challengeId,
          pause_status: 'active',
          pause_end: pauseEnd.toISOString(),
          pause_duration_hours: this.PAUSE_DURATION_HOURS,
          pause_fee: pauseFee,
          fee_paid: false, // Will be updated by payment processor
          pause_reason: reason
        })
        .select()
        .single();

      if (error) throw error;

      console.log(`✅ Created pause for challenge ${challengeId}, expires at ${pauseEnd}`);

      // Send notification email (stub)
      try {
        await this.sendPauseNotificationEmail(userId, pause);
      } catch (emailError) {
        console.error('Error sending pause email:', emailError);
      }

      return pause;
    } catch (error) {
      console.error('Error requesting pause:', error);
      throw error;
    }
  }

  /**
   * Resume paused challenge
   * @param {String} userId - User ID
   * @param {String} pauseId - Pause ID
   * @returns {Object} Updated pause record
   */
  async resumeChallenge(userId, pauseId) {
    try {
      const { data: pause, error: fetchError } = await supabase
        .from('progress_preservation')
        .select('*')
        .eq('id', pauseId)
        .eq('user_id', userId)
        .single();

      if (fetchError) throw fetchError;

      if (pause.pause_status !== 'active') {
        throw new Error('Pause is not active');
      }

      // Update pause status
      const { data: updatedPause, error: updateError } = await supabase
        .from('progress_preservation')
        .update({
          pause_status: 'completed',
          resume_date: new Date().toISOString(),
          auto_resumed: false
        })
        .eq('id', pauseId)
        .select()
        .single();

      if (updateError) throw updateError;

      console.log(`✅ Resumed challenge from pause ${pauseId}`);

      // Send resume notification email (stub)
      try {
        await this.sendResumeNotificationEmail(userId, updatedPause);
      } catch (emailError) {
        console.error('Error sending resume email:', emailError);
      }

      return updatedPause;
    } catch (error) {
      console.error('Error resuming challenge:', error);
      throw error;
    }
  }

  /**
   * Accept and redeem an offer
   * @param {String} userId - User ID
   * @param {String} offerId - Offer ID
   * @returns {Object} Updated offer
   */
  async acceptOffer(userId, offerId) {
    try {
      const { data: offer, error: fetchError } = await supabase
        .from('near_miss_offers')
        .select('*')
        .eq('id', offerId)
        .eq('user_id', userId)
        .single();

      if (fetchError) throw fetchError;

      if (offer.status !== 'pending') {
        throw new Error('Offer is not available');
      }

      // Check if offer is expired
      if (new Date(offer.expires_at) < new Date()) {
        await supabase
          .from('near_miss_offers')
          .update({ status: 'expired' })
          .eq('id', offerId);
        throw new Error('Offer has expired');
      }

      // Update offer status
      const { data: updatedOffer, error: updateError } = await supabase
        .from('near_miss_offers')
        .update({
          status: 'accepted',
          accepted_at: new Date().toISOString()
        })
        .eq('id', offerId)
        .select()
        .single();

      if (updateError) throw updateError;

      console.log(`✅ User ${userId} accepted offer ${offerId}`);

      return updatedOffer;
    } catch (error) {
      console.error('Error accepting offer:', error);
      throw error;
    }
  }

  /**
   * Purchase VIP membership
   * @param {String} userId - User ID
   * @param {Object} vipData - VIP membership data
   * @returns {Object} VIP membership record
   */
  async purchaseVIPMembership(userId, vipData) {
    try {
      const {
        tier = 'basic',
        purchasePrice,
        paymentTransactionId,
        expiryMonths = 12
      } = vipData;

      // Define tier benefits
      const tierBenefits = {
        basic: {
          modified_daily_loss_limit: 0.5, // +0.5% buffer
          modified_max_drawdown_limit: 1.0, // +1% buffer
          quarterly_free_retries: 1
        },
        premium: {
          modified_daily_loss_limit: 1.0, // +1% buffer
          modified_max_drawdown_limit: 2.0, // +2% buffer
          quarterly_free_retries: 2
        },
        elite: {
          modified_daily_loss_limit: 1.5, // +1.5% buffer
          modified_max_drawdown_limit: 3.0, // +3% buffer
          quarterly_free_retries: 3
        }
      };

      const benefits = tierBenefits[tier] || tierBenefits.basic;

      const expiryDate = new Date();
      expiryDate.setMonth(expiryDate.getMonth() + expiryMonths);

      // Create VIP membership
      const { data: membership, error } = await supabase
        .from('vip_memberships')
        .insert({
          user_id: userId,
          tier,
          ...benefits,
          status: 'active',
          purchase_price: purchasePrice,
          payment_transaction_id: paymentTransactionId,
          expiry_date: expiryDate.toISOString(),
          benefits_payload: benefits
        })
        .select()
        .single();

      if (error) throw error;

      console.log(`✅ Created VIP membership (${tier}) for user ${userId}`);

      // Send VIP welcome email (stub)
      try {
        await this.sendVIPWelcomeEmail(userId, membership);
      } catch (emailError) {
        console.error('Error sending VIP welcome email:', emailError);
      }

      return membership;
    } catch (error) {
      console.error('Error purchasing VIP membership:', error);
      throw error;
    }
  }

  /**
   * Get modified challenge limits for VIP users
   * @param {String} userId - User ID
   * @param {Object} baseLimits - Base challenge limits
   * @returns {Object} Modified limits with VIP benefits applied
   */
  async getModifiedLimits(userId, baseLimits) {
    try {
      const vipMembership = await this.getActiveVIPMembership(userId);
      
      if (!vipMembership) {
        return baseLimits;
      }

      return {
        ...baseLimits,
        max_daily_loss: (baseLimits.max_daily_loss || 0) + (vipMembership.modified_daily_loss_limit || 0),
        max_drawdown: (baseLimits.max_drawdown || 0) + (vipMembership.modified_max_drawdown_limit || 0),
        vip_benefits_applied: true,
        vip_tier: vipMembership.tier
      };
    } catch (error) {
      console.error('Error getting modified limits:', error);
      return baseLimits;
    }
  }

  /**
   * Use VIP quarterly free retry
   * @param {String} userId - User ID
   * @returns {Boolean} Success status
   */
  async useVIPFreeRetry(userId) {
    try {
      const vipMembership = await this.getActiveVIPMembership(userId);
      
      if (!vipMembership) {
        throw new Error('No active VIP membership found');
      }

      if (vipMembership.retries_used_this_quarter >= vipMembership.quarterly_free_retries) {
        throw new Error('No free retries remaining this quarter');
      }

      // Increment retry counter
      const { error } = await supabase
        .from('vip_memberships')
        .update({
          retries_used_this_quarter: vipMembership.retries_used_this_quarter + 1
        })
        .eq('id', vipMembership.id);

      if (error) throw error;

      console.log(`✅ Used VIP free retry for user ${userId} (${vipMembership.retries_used_this_quarter + 1}/${vipMembership.quarterly_free_retries})`);

      return true;
    } catch (error) {
      console.error('Error using VIP free retry:', error);
      throw error;
    }
  }

  // Email notification stubs (to be completed in email sequence tickets)
  async sendOfferNotificationEmail(userId, offer) {
    console.log(`📧 [STUB] Send offer notification email to user ${userId} for offer ${offer.id}`);
    // TODO: Implement email template and sending logic
    return true;
  }

  async sendPauseNotificationEmail(userId, pause) {
    console.log(`📧 [STUB] Send pause notification email to user ${userId} for pause ${pause.id}`);
    // TODO: Implement email template and sending logic
    return true;
  }

  async sendResumeNotificationEmail(userId, pause) {
    console.log(`📧 [STUB] Send resume notification email to user ${userId} for pause ${pause.id}`);
    // TODO: Implement email template and sending logic
    return true;
  }

  async sendVIPWelcomeEmail(userId, membership) {
    console.log(`📧 [STUB] Send VIP welcome email to user ${userId} for ${membership.tier} membership`);
    // TODO: Implement email template and sending logic
    return true;
  }
}

export default new SecondChanceService();
