/**
 * Rule Monitoring Service with VIP Integration
 * 
 * This service demonstrates how to integrate VIP benefits
 * into challenge rule monitoring
 */

import { supabase } from '../config/supabase.js';
import secondChanceService from './secondChanceService.js';

class RuleMonitoringService {
  /**
   * Check if challenge metrics violate rules
   * Applies VIP benefits if user has active membership
   * 
   * @param {String} userId - User ID
   * @param {String} challengeId - Challenge ID
   * @param {Object} metrics - Current challenge metrics
   * @param {Object} rules - Base challenge rules
   * @returns {Array} List of violations
   */
  async checkRules(userId, challengeId, metrics, rules) {
    const violations = [];

    // Get VIP-modified limits if applicable
    const effectiveLimits = await secondChanceService.getModifiedLimits(userId, {
      max_daily_loss: rules.max_daily_loss_percent,
      max_drawdown: rules.max_drawdown_percent
    });

    console.log(`Checking rules for challenge ${challengeId}`);
    if (effectiveLimits.vip_benefits_applied) {
      console.log(`  VIP benefits applied (${effectiveLimits.vip_tier} tier)`);
    }

    // Check daily loss limit
    if (metrics.daily_loss_percent > effectiveLimits.max_daily_loss) {
      violations.push({
        rule: 'daily_loss',
        limit: effectiveLimits.max_daily_loss,
        actual: metrics.daily_loss_percent,
        breach_amount: metrics.daily_loss_percent - effectiveLimits.max_daily_loss,
        severity: 'critical',
        vip_applied: effectiveLimits.vip_benefits_applied
      });
    }

    // Check max drawdown
    if (metrics.max_drawdown_percent > effectiveLimits.max_drawdown) {
      violations.push({
        rule: 'max_drawdown',
        limit: effectiveLimits.max_drawdown,
        actual: metrics.max_drawdown_percent,
        breach_amount: metrics.max_drawdown_percent - effectiveLimits.max_drawdown,
        severity: 'critical',
        vip_applied: effectiveLimits.vip_benefits_applied
      });
    }

    // Check minimum trading days (not affected by VIP)
    if (rules.min_trading_days && metrics.trading_days < rules.min_trading_days) {
      violations.push({
        rule: 'min_trading_days',
        limit: rules.min_trading_days,
        actual: metrics.trading_days,
        breach_amount: rules.min_trading_days - metrics.trading_days,
        severity: 'warning',
        vip_applied: false
      });
    }

    // Check consistency requirements (not affected by VIP)
    if (rules.consistency_threshold && metrics.consistency_score < rules.consistency_threshold) {
      violations.push({
        rule: 'consistency',
        limit: rules.consistency_threshold,
        actual: metrics.consistency_score,
        breach_amount: rules.consistency_threshold - metrics.consistency_score,
        severity: 'warning',
        vip_applied: false
      });
    }

    return violations;
  }

  /**
   * Apply discipline-based adjustments
   * Used for progress preservation discount/education flagging
   * 
   * @param {String} userId - User ID
   * @param {Object} analytics - Trading analytics/heuristics
   * @returns {Object} Recommended adjustments
   */
  async applyDisciplineAdjustments(userId, analytics) {
    const adjustments = {
      pause_discount: 0,
      requires_education: false,
      recommendations: []
    };

    // Analyze trading patterns for discipline issues
    if (analytics.revenge_trading_detected) {
      adjustments.requires_education = true;
      adjustments.recommendations.push('Complete risk management course');
      adjustments.pause_discount = 25; // 25% off pause fee for education commitment
    }

    if (analytics.over_leveraging_detected) {
      adjustments.requires_education = true;
      adjustments.recommendations.push('Review position sizing guidelines');
    }

    if (analytics.inconsistent_strategy) {
      adjustments.recommendations.push('Develop and document a trading plan');
      adjustments.pause_discount = 15;
    }

    // Check if user has good discipline score
    if (analytics.discipline_score > 80) {
      adjustments.pause_discount = 10; // Good traders get discount
      adjustments.recommendations.push('Excellent discipline - keep it up!');
    }

    return adjustments;
  }

  /**
   * Send early warning when approaching limits
   * VIP users get warnings at 75% of limit, others at 80%
   * 
   * @param {String} userId - User ID
   * @param {String} challengeId - Challenge ID
   * @param {Object} metrics - Current metrics
   * @param {Object} limits - Effective limits (with VIP if applicable)
   */
  async sendWarningIfNeeded(userId, challengeId, metrics, limits) {
    const vipMembership = await secondChanceService.getActiveVIPMembership(userId);
    const warningThreshold = vipMembership ? 0.75 : 0.80;

    const warnings = [];

    // Check daily loss warning
    const dailyLossUsage = metrics.daily_loss_percent / limits.max_daily_loss;
    if (dailyLossUsage >= warningThreshold && dailyLossUsage < 1.0) {
      warnings.push({
        type: 'daily_loss_warning',
        message: `Daily loss at ${(dailyLossUsage * 100).toFixed(1)}% of limit`,
        current: metrics.daily_loss_percent,
        limit: limits.max_daily_loss
      });
    }

    // Check drawdown warning
    const drawdownUsage = metrics.max_drawdown_percent / limits.max_drawdown;
    if (drawdownUsage >= warningThreshold && drawdownUsage < 1.0) {
      warnings.push({
        type: 'drawdown_warning',
        message: `Drawdown at ${(drawdownUsage * 100).toFixed(1)}% of limit`,
        current: metrics.max_drawdown_percent,
        limit: limits.max_drawdown
      });
    }

    if (warnings.length > 0) {
      // Log warnings
      await supabase.from('warning_log').insert(
        warnings.map(w => ({
          challenge_id: challengeId,
          warning_key: w.type,
          sent_at: new Date().toISOString()
        }))
      );

      console.log(`⚠️  Warnings sent for challenge ${challengeId}:`, warnings.length);
    }

    return warnings;
  }
}

export default new RuleMonitoringService();
