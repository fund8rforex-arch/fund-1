import express from 'express';
import { supabase } from '../config/supabase.js';
import subscriptionService from '../services/subscriptionService.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('challenge_types')
      .select('*')
      .eq('is_active', true)
      .order('recommended', { ascending: false });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching challenges:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/:code', async (req, res) => {
  try {
    const { code } = req.params;

    const { data, error } = await supabase
      .from('challenge_types')
      .select('*')
      .eq('challenge_code', code)
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({ success: false, error: 'Challenge not found' });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching challenge:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/:code/pricing', async (req, res) => {
  try {
    const { code } = req.params;

    const { data: challenge } = await supabase
      .from('challenge_types')
      .select('id')
      .eq('challenge_code', code)
      .maybeSingle();

    if (!challenge) {
      return res.status(404).json({ success: false, error: 'Challenge not found' });
    }

    const { data, error } = await supabase
      .from('challenge_pricing')
      .select('*')
      .eq('challenge_type_id', challenge.id)
      .order('account_size', { ascending: true });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching pricing:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/:code/rules', async (req, res) => {
  try {
    const { code } = req.params;

    const { data: challenge } = await supabase
      .from('challenge_types')
      .select('id')
      .eq('challenge_code', code)
      .maybeSingle();

    if (!challenge) {
      return res.status(404).json({ success: false, error: 'Challenge not found' });
    }

    const { data, error } = await supabase
      .from('challenge_rules')
      .select('*')
      .eq('challenge_type_id', challenge.id);

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching rules:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/purchase', async (req, res) => {
  try {
    const { user_id, challenge_code, account_size, discount_code, is_retry = false } = req.body;

    if (!user_id || !challenge_code || !account_size) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    const { data: challenge } = await supabase
      .from('challenge_types')
      .select('id, challenge_code')
      .eq('challenge_code', challenge_code)
      .maybeSingle();

    if (!challenge) {
      return res.status(404).json({ success: false, error: 'Challenge not found' });
    }

    const { data: pricing } = await supabase
      .from('challenge_pricing')
      .select('*')
      .eq('challenge_type_id', challenge.id)
      .eq('account_size', account_size)
      .maybeSingle();

    if (!pricing) {
      return res.status(404).json({ success: false, error: 'Pricing not found' });
    }

    let amount = pricing.discount_price;
    let enrollmentId = null;
    let benefitApplied = false;
    let retryAttempt = 0;

    if (challenge_code === 'PAYG_2STEP') {
      amount = pricing.phase_1_price / 2;
    }

    const activeSubscription = await subscriptionService.checkActiveSubscription(
      user_id,
      challenge_code,
      account_size
    );

    if (activeSubscription) {
      const benefits = activeSubscription.benefits || {};
      
      if (benefits.fee_waiver) {
        amount = 0;
        benefitApplied = true;
        enrollmentId = activeSubscription.enrollment_id;
        console.log(`✅ Fee waiver applied from subscription ${enrollmentId}`);
      }

      if (is_retry && benefits.retries) {
        const { data: previousChallenges } = await supabase
          .from('user_challenges')
          .select('retry_attempt')
          .eq('user_id', user_id)
          .eq('challenge_type_id', challenge.id)
          .eq('account_size', account_size)
          .order('retry_attempt', { ascending: false })
          .limit(1);

        retryAttempt = previousChallenges && previousChallenges.length > 0 
          ? (previousChallenges[0].retry_attempt || 0) + 1 
          : 1;

        if (benefits.retries === 'unlimited') {
          amount = 0;
          benefitApplied = true;
          enrollmentId = activeSubscription.enrollment_id;
          console.log(`✅ Unlimited retry benefit applied (attempt ${retryAttempt})`);
        } else if (typeof benefits.retries === 'number' && retryAttempt <= benefits.retries) {
          amount = 0;
          benefitApplied = true;
          enrollmentId = activeSubscription.enrollment_id;
          console.log(`✅ Retry benefit applied (${retryAttempt}/${benefits.retries})`);
        }
      }
    }

    const challengeData = {
      user_id,
      challenge_type_id: challenge.id,
      account_size,
      amount_paid: amount,
      status: 'active',
      start_date: new Date().toISOString(),
      enrollment_id: enrollmentId,
      retry_attempt: retryAttempt,
      benefit_applied: benefitApplied
    };

    const { data: userChallenge, error } = await supabase
      .from('user_challenges')
      .insert(challengeData)
      .select()
      .single();

    if (error) throw error;

    if (benefitApplied && enrollmentId) {
      const benefitType = is_retry ? 'retry' : 'fee_waiver';
      await subscriptionService.consumeBenefit(enrollmentId, userChallenge.id, benefitType);
      
      await supabase.from('audit_logs').insert({
        user_id,
        action: 'subscription_benefit_used',
        resource_type: 'user_challenge',
        resource_id: userChallenge.id,
        details: {
          enrollment_id: enrollmentId,
          benefit_type: benefitType,
          retry_attempt: retryAttempt,
          amount_saved: pricing.discount_price
        }
      });
    }

    const vipMembership = await subscriptionService.getVIPMembership(user_id);
    if (vipMembership) {
      console.log(`👑 VIP ${vipMembership.tier} tier perks available`);
    }

    res.json({
      success: true,
      data: userChallenge,
      subscription_applied: benefitApplied,
      amount_charged: amount,
      original_amount: pricing.discount_price,
      vip_tier: vipMembership?.tier || null
    });
  } catch (error) {
    console.error('Error creating challenge:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const { data, error } = await supabase
      .from('user_challenges')
      .select(`
        *,
        challenge_types (
          challenge_code,
          challenge_name,
          description
        )
      `)
      .eq('user_id', userId)
      .order('purchase_date', { ascending: false });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching user challenges:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/challenge/:challengeId/stats', async (req, res) => {
  try {
    const { challengeId } = req.params;

    const { data: dailyStats, error: statsError } = await supabase
      .from('daily_stats')
      .select('*')
      .eq('user_challenge_id', challengeId)
      .order('trading_date', { ascending: true });

    if (statsError) throw statsError;

    const { data: trades, error: tradesError } = await supabase
      .from('trading_activity')
      .select('*')
      .eq('user_challenge_id', challengeId)
      .order('open_time', { ascending: false })
      .limit(10);

    if (tradesError) throw tradesError;

    res.json({
      success: true,
      data: {
        dailyStats,
        recentTrades: trades
      }
    });
  } catch (error) {
    console.error('Error fetching challenge stats:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Coupon validation endpoint
router.post('/coupons/validate', async (req, res) => {
  try {
    const { coupon_code, challenge_type } = req.body;

    if (!coupon_code) {
      return res.status(400).json({
        success: false,
        error: 'Coupon code is required'
      });
    }

    // Call Supabase RPC function
    const { data, error } = await supabase.rpc('validate_coupon', {
      p_coupon_code: coupon_code.toUpperCase(),
      p_challenge_type: challenge_type || 'all'
    });

    if (error) {
      console.error('Coupon validation error:', error);
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    res.json({
      success: true,
      data: data
    });
  } catch (error) {
    console.error('Error validating coupon:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Increment coupon usage
router.post('/coupons/increment-usage', async (req, res) => {
  try {
    const { coupon_code } = req.body;

    if (!coupon_code) {
      return res.status(400).json({
        success: false,
        error: 'Coupon code is required'
      });
    }

    const { data, error } = await supabase.rpc('increment_coupon_usage', {
      coupon_code: coupon_code.toUpperCase()
    });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error incrementing coupon usage:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
