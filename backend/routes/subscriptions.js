import express from 'express';
import { supabase } from '../config/supabase.js';

const router = express.Router();

// List subscription products (filtered by plan type/account size)
router.get('/products', async (req, res) => {
  try {
    const { plan_type, challenge_type, account_size } = req.query;

    let query = supabase
      .from('subscription_products')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (plan_type) {
      query = query.eq('plan_type', plan_type);
    }

    const { data, error } = await query;

    if (error) throw error;

    let filteredData = data;

    if (challenge_type || account_size) {
      filteredData = data.filter(product => {
        const challengeTypeMatch = !challenge_type || 
          !product.applicable_challenge_types || 
          product.applicable_challenge_types.includes(challenge_type);
        
        const accountSizeMatch = !account_size || 
          !product.applicable_account_sizes || 
          product.applicable_account_sizes.includes(parseFloat(account_size));

        return challengeTypeMatch && accountSizeMatch;
      });
    }

    res.json({ success: true, data: filteredData });
  } catch (error) {
    console.error('Error fetching subscription products:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get a specific subscription product
router.get('/products/:sku', async (req, res) => {
  try {
    const { sku } = req.params;

    const { data, error } = await supabase
      .from('subscription_products')
      .select('*')
      .eq('sku', sku)
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching subscription product:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Initiate subscription purchase
router.post('/purchase', async (req, res) => {
  try {
    const { user_id, product_id, payment_method = 'stripe' } = req.body;

    if (!user_id || !product_id) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: user_id, product_id'
      });
    }

    const { data: product, error: productError } = await supabase
      .from('subscription_products')
      .select('*')
      .eq('id', product_id)
      .eq('is_active', true)
      .maybeSingle();

    if (productError) throw productError;

    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    const expiresAt = calculateExpiryDate(product.billing_period);

    const transactionData = {
      user_id,
      transaction_type: 'SUBSCRIPTION',
      amount: product.price,
      currency: product.currency,
      payment_method,
      payment_status: 'pending',
      notes: `Subscription purchase: ${product.name}`
    };

    const { data: transaction, error: transactionError } = await supabase
      .from('transactions')
      .insert(transactionData)
      .select()
      .single();

    if (transactionError) throw transactionError;

    const enrollmentData = {
      user_id,
      product_id,
      transaction_id: transaction.id,
      status: 'active',
      expires_at: expiresAt,
      purchase_metadata: {
        product_name: product.name,
        plan_type: product.plan_type,
        billing_period: product.billing_period
      }
    };

    const { data: enrollment, error: enrollmentError } = await supabase
      .from('subscription_enrollments')
      .insert(enrollmentData)
      .select()
      .single();

    if (enrollmentError) throw enrollmentError;

    if (product.benefits.vip_tier) {
      await createVIPMembership(user_id, enrollment.id, product.benefits, expiresAt);
    }

    res.json({
      success: true,
      data: {
        enrollment,
        transaction,
        product,
        payment_required: true,
        amount: product.price,
        currency: product.currency
      }
    });
  } catch (error) {
    console.error('Error initiating subscription purchase:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Confirm subscription payment
router.post('/confirm-payment', async (req, res) => {
  try {
    const { transaction_id, payment_gateway_id, payment_gateway_response } = req.body;

    if (!transaction_id) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: transaction_id'
      });
    }

    const { data: transaction, error: txError } = await supabase
      .from('transactions')
      .update({
        payment_status: 'completed',
        payment_gateway_id,
        payment_gateway_response,
        completed_at: new Date().toISOString()
      })
      .eq('id', transaction_id)
      .select()
      .single();

    if (txError) throw txError;

    const { data: enrollment, error: enrollmentError } = await supabase
      .from('subscription_enrollments')
      .select(`
        *,
        subscription_products (*)
      `)
      .eq('transaction_id', transaction_id)
      .maybeSingle();

    if (enrollmentError) throw enrollmentError;

    const auditLog = {
      user_id: transaction.user_id,
      action: 'subscription_payment_confirmed',
      resource_type: 'subscription_enrollment',
      resource_id: enrollment.id,
      details: {
        transaction_id,
        product_id: enrollment.product_id,
        amount: transaction.amount
      }
    };

    await supabase.from('audit_logs').insert(auditLog);

    res.json({
      success: true,
      data: {
        enrollment,
        transaction
      }
    });
  } catch (error) {
    console.error('Error confirming subscription payment:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Fetch user enrollments
router.get('/enrollments/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.query;

    let query = supabase
      .from('subscription_enrollments')
      .select(`
        *,
        subscription_products (*),
        transactions (*)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching user enrollments:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get active subscription for user
router.get('/active/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { challenge_type, account_size } = req.query;

    const { data, error } = await supabase.rpc('get_active_subscription', {
      p_user_id: userId,
      p_challenge_type: challenge_type || null,
      p_account_size: account_size ? parseFloat(account_size) : null
    });

    if (error) throw error;

    if (!data || data.length === 0) {
      return res.json({
        success: true,
        data: null,
        has_active: false
      });
    }

    res.json({
      success: true,
      data: data[0],
      has_active: true
    });
  } catch (error) {
    console.error('Error fetching active subscription:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Consume a benefit
router.post('/consume-benefit', async (req, res) => {
  try {
    const { enrollment_id, user_challenge_id, benefit_type } = req.body;

    if (!enrollment_id || !benefit_type) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: enrollment_id, benefit_type'
      });
    }

    const { data, error } = await supabase.rpc('consume_subscription_benefit', {
      p_enrollment_id: enrollment_id,
      p_user_challenge_id: user_challenge_id || null,
      p_benefit_type: benefit_type
    });

    if (error) throw error;

    if (!data.success) {
      return res.status(400).json(data);
    }

    const { data: enrollment } = await supabase
      .from('subscription_enrollments')
      .select('user_id')
      .eq('id', enrollment_id)
      .single();

    if (enrollment) {
      const auditLog = {
        user_id: enrollment.user_id,
        action: 'subscription_benefit_consumed',
        resource_type: 'subscription_benefit',
        resource_id: data.benefit_id,
        details: {
          enrollment_id,
          benefit_type,
          usage_count: data.usage_count,
          user_challenge_id
        }
      };

      await supabase.from('audit_logs').insert(auditLog);
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error consuming benefit:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get benefit usage for enrollment
router.get('/benefits/:enrollmentId', async (req, res) => {
  try {
    const { enrollmentId } = req.params;

    const { data, error } = await supabase
      .from('subscription_benefits')
      .select('*')
      .eq('enrollment_id', enrollmentId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching subscription benefits:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Cancel subscription
router.post('/cancel', async (req, res) => {
  try {
    const { enrollment_id, cancellation_reason } = req.body;

    if (!enrollment_id) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: enrollment_id'
      });
    }

    const { data: enrollment, error } = await supabase
      .from('subscription_enrollments')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        cancellation_reason,
        auto_renew: false
      })
      .eq('id', enrollment_id)
      .select()
      .single();

    if (error) throw error;

    await supabase
      .from('vip_memberships')
      .update({ status: 'suspended' })
      .eq('enrollment_id', enrollment_id);

    const auditLog = {
      user_id: enrollment.user_id,
      action: 'subscription_cancelled',
      resource_type: 'subscription_enrollment',
      resource_id: enrollment_id,
      details: {
        cancellation_reason,
        cancelled_at: enrollment.cancelled_at
      }
    };

    await supabase.from('audit_logs').insert(auditLog);

    res.json({ success: true, data: enrollment });
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get VIP membership for user
router.get('/vip/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const { data, error } = await supabase
      .from('vip_memberships')
      .select(`
        *,
        subscription_enrollments (
          *,
          subscription_products (*)
        )
      `)
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .maybeSingle();

    if (error) throw error;

    res.json({
      success: true,
      data,
      is_vip: !!data
    });
  } catch (error) {
    console.error('Error fetching VIP membership:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Admin: Get subscription metrics
router.get('/admin/metrics', async (req, res) => {
  try {
    const { data: metrics, error } = await supabase.rpc('get_subscription_metrics');

    if (error) {
      const { data: activeCount } = await supabase
        .from('subscription_enrollments')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active');

      const { data: revenueData } = await supabase
        .from('transactions')
        .select('amount')
        .eq('transaction_type', 'SUBSCRIPTION')
        .eq('payment_status', 'completed');

      const totalRevenue = revenueData?.reduce((sum, t) => sum + parseFloat(t.amount), 0) || 0;

      return res.json({
        success: true,
        data: {
          active_subscriptions: activeCount || 0,
          total_revenue: totalRevenue,
          metrics_limited: true
        }
      });
    }

    res.json({ success: true, data: metrics });
  } catch (error) {
    console.error('Error fetching subscription metrics:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Admin: Expire subscriptions manually
router.post('/admin/expire-subscriptions', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('expire_subscriptions');

    if (error) throw error;

    res.json({
      success: true,
      data: {
        expired_count: data[0]?.expired_count || 0,
        expired_ids: data[0]?.expired_ids || []
      }
    });
  } catch (error) {
    console.error('Error expiring subscriptions:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Check eligibility for subscription benefits on a challenge
router.post('/check-eligibility', async (req, res) => {
  try {
    const { user_id, challenge_code, account_size, is_retry = false } = req.body;

    if (!user_id || !challenge_code || !account_size) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: user_id, challenge_code, account_size'
      });
    }

    const activeSubscription = await supabase.rpc('get_active_subscription', {
      p_user_id: user_id,
      p_challenge_type: challenge_code,
      p_account_size: parseFloat(account_size)
    });

    if (!activeSubscription.data || activeSubscription.data.length === 0) {
      return res.json({
        success: true,
        eligible: false,
        has_subscription: false,
        benefits: null
      });
    }

    const subscription = activeSubscription.data[0];
    const benefits = subscription.benefits || {};
    let eligibleBenefits = [];
    let discountAmount = 0;

    if (benefits.fee_waiver) {
      eligibleBenefits.push('fee_waiver');
      discountAmount = 100;
    }

    if (is_retry && benefits.retries) {
      const { data: previousChallenges } = await supabase
        .from('user_challenges')
        .select('retry_attempt')
        .eq('user_id', user_id)
        .eq('account_size', account_size)
        .order('retry_attempt', { ascending: false })
        .limit(1);

      const retryAttempt = previousChallenges && previousChallenges.length > 0 
        ? (previousChallenges[0].retry_attempt || 0) + 1 
        : 1;

      const isUnlimited = benefits.retries === 'unlimited';
      const isWithinLimit = typeof benefits.retries === 'number' && retryAttempt <= benefits.retries;

      if (isUnlimited || isWithinLimit) {
        eligibleBenefits.push('retry');
        discountAmount = 100;
      }
    }

    const vipMembership = await supabase
      .from('vip_memberships')
      .select('*')
      .eq('user_id', user_id)
      .eq('status', 'active')
      .maybeSingle();

    res.json({
      success: true,
      eligible: eligibleBenefits.length > 0,
      has_subscription: true,
      subscription: {
        plan_type: subscription.plan_type,
        expires_at: subscription.expires_at
      },
      eligible_benefits: eligibleBenefits,
      discount_percent: discountAmount,
      vip_status: vipMembership.data ? {
        tier: vipMembership.data.tier,
        extended_deadline_days: vipMembership.data.extended_deadline_days,
        increased_loss_limit_percent: vipMembership.data.increased_loss_limit_percent
      } : null
    });
  } catch (error) {
    console.error('Error checking eligibility:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Helper functions
function calculateExpiryDate(billingPeriod) {
  const now = new Date();
  let expiresAt;

  switch (billingPeriod) {
    case 'monthly':
      expiresAt = new Date(now.setMonth(now.getMonth() + 1));
      break;
    case 'annual':
      expiresAt = new Date(now.setFullYear(now.getFullYear() + 1));
      break;
    case 'lifetime':
      expiresAt = new Date('2099-12-31');
      break;
    default:
      expiresAt = new Date(now.setMonth(now.getMonth() + 1));
  }

  return expiresAt.toISOString();
}

async function createVIPMembership(userId, enrollmentId, benefits, expiresAt) {
  const vipTier = benefits.vip_tier || 'gold';
  const extendedDeadlineDays = benefits.extended_deadline_days || 0;
  const increasedLossLimit = benefits.increased_loss_limit || 0;

  const vipData = {
    user_id: userId,
    enrollment_id: enrollmentId,
    tier: vipTier,
    extended_deadline_days: extendedDeadlineDays,
    increased_loss_limit_percent: increasedLossLimit,
    priority_support: true,
    dedicated_account_manager: vipTier === 'platinum' || vipTier === 'diamond',
    status: 'active',
    expires_at: expiresAt
  };

  const { error } = await supabase
    .from('vip_memberships')
    .insert(vipData);

  if (error) {
    console.error('Error creating VIP membership:', error);
  }
}

export default router;
