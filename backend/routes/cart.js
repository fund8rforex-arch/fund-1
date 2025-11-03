import express from 'express';
import { supabase } from '../config/supabase.js';
import bundleDiscountService from '../services/bundleDiscountService.js';

const router = express.Router();

/**
 * POST /api/cart/validate
 * Validate cart items and check for bundle promotion eligibility
 */
router.post('/validate', async (req, res) => {
  try {
    const { cart_items } = req.body;

    if (!cart_items || !Array.isArray(cart_items)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid cart items'
      });
    }

    // Validate cart items
    const cartValidation = bundleDiscountService.validateCartItems(cart_items);
    if (!cartValidation.valid) {
      return res.status(400).json({
        success: false,
        error: cartValidation.message
      });
    }

    // Check bundle promotion eligibility
    const bundleValidation = await bundleDiscountService.validateBundlePromotion(cart_items);

    res.json({
      success: true,
      data: {
        cart_valid: true,
        bundle_promotion: bundleValidation
      }
    });
  } catch (error) {
    console.error('Error validating cart:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/cart/calculate
 * Calculate cart totals with bundle and coupon discounts
 */
router.post('/calculate', async (req, res) => {
  try {
    const { cart_items, coupon_code } = req.body;

    if (!cart_items || !Array.isArray(cart_items)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid cart items'
      });
    }

    // Validate cart items
    const cartValidation = bundleDiscountService.validateCartItems(cart_items);
    if (!cartValidation.valid) {
      return res.status(400).json({
        success: false,
        error: cartValidation.message
      });
    }

    // Validate coupon if provided
    let couponData = null;
    if (coupon_code) {
      const { data: couponValidation, error: couponError } = await supabase.rpc('validate_coupon', {
        p_coupon_code: coupon_code.toUpperCase(),
        p_challenge_type: cart_items[0]?.challenge_type || 'all'
      });

      if (couponError) {
        return res.status(400).json({
          success: false,
          error: 'Error validating coupon'
        });
      }

      if (couponValidation && couponValidation.valid) {
        couponData = {
          code: coupon_code.toUpperCase(),
          discount_percent: couponValidation.discount_percent
        };
      } else {
        return res.status(400).json({
          success: false,
          error: couponValidation?.message || 'Invalid coupon'
        });
      }
    }

    // Apply bundle discount and calculate totals
    const result = await bundleDiscountService.applyBundleDiscount(cart_items, couponData);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Error calculating cart:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/cart/purchase
 * Process cart purchase with bundle promotions and coupons
 */
router.post('/purchase', async (req, res) => {
  try {
    const { user_id, cart_items, coupon_code, payment_details } = req.body;

    if (!user_id || !cart_items || !Array.isArray(cart_items) || cart_items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    // Validate cart
    const cartValidation = bundleDiscountService.validateCartItems(cart_items);
    if (!cartValidation.valid) {
      return res.status(400).json({
        success: false,
        error: cartValidation.message
      });
    }

    // Validate coupon if provided
    let couponData = null;
    if (coupon_code) {
      const { data: couponValidation } = await supabase.rpc('validate_coupon', {
        p_coupon_code: coupon_code.toUpperCase(),
        p_challenge_type: 'all'
      });

      if (couponValidation && couponValidation.valid) {
        couponData = {
          code: coupon_code.toUpperCase(),
          discount_percent: couponValidation.discount_percent
        };
      }
    }

    // Calculate pricing with discounts
    const cartResult = await bundleDiscountService.applyBundleDiscount(cart_items, couponData);

    // Create billing transaction
    const orderId = crypto.randomUUID();
    const { data: billingTransaction, error: billingError } = await supabase
      .from('billing_transactions')
      .insert({
        id: orderId,
        user_id,
        transaction_type: 'challenge_purchase',
        amount: cartResult.pricing.final_total,
        description: `Purchase of ${cart_items.length} challenge(s)`,
        status: 'completed',
        promotion_id: cartResult.bundle_promotion?.promotion_id,
        metadata: {
          line_items: cartResult.line_items,
          pricing: cartResult.pricing,
          bundle_promotion: cartResult.bundle_promotion,
          coupon_code: couponData?.code,
          payment_details
        }
      })
      .select()
      .single();

    if (billingError) throw billingError;

    // Create order line items
    const lineItemsToInsert = cartResult.line_items.map(item => ({
      order_id: orderId,
      user_id,
      challenge_type: item.challenge_type,
      account_size: item.account_size,
      quantity: 1,
      unit_price: item.unit_price,
      discount_amount: item.discount_amount,
      final_price: item.final_price,
      is_free: item.is_free,
      promotion_id: item.is_free ? cartResult.bundle_promotion?.promotion_id : null,
      metadata: {
        promotion_applied: item.promotion_applied,
        coupon_applied: item.coupon_applied
      }
    }));

    const { error: lineItemsError } = await supabase
      .from('order_line_items')
      .insert(lineItemsToInsert);

    if (lineItemsError) {
      console.error('Error creating line items:', lineItemsError);
    }

    // Create user challenges for each item
    const userChallenges = [];
    for (const item of cartResult.line_items) {
      const { data: challenge, error: challengeError } = await supabase
        .from('user_challenges')
        .insert({
          user_id,
          challenge_type: item.challenge_type,
          account_size: item.account_size,
          status: 'active',
          promotion_id: item.is_free ? cartResult.bundle_promotion?.promotion_id : null,
          is_free: item.is_free,
          original_price: item.unit_price,
          final_price: item.final_price,
          discount_metadata: {
            bundle_discount: item.is_free,
            coupon_code: item.coupon_applied
          }
        })
        .select()
        .single();

      if (challengeError) {
        console.error('Error creating user challenge:', challengeError);
      } else {
        userChallenges.push(challenge);
      }
    }

    // Record promotion usage if applicable
    if (cartResult.bundle_promotion) {
      try {
        await bundleDiscountService.recordPromotionUsage(
          user_id,
          orderId,
          cartResult.bundle_promotion.promotion_id,
          cart_items.length,
          cartResult.bundle_promotion.free_items_count,
          cartResult.pricing.bundle_discount
        );
      } catch (error) {
        console.error('Error recording promotion usage:', error);
      }
    }

    // Increment coupon usage if applicable
    if (couponData) {
      try {
        await supabase.rpc('increment_coupon_usage', {
          coupon_code: couponData.code
        });
      } catch (error) {
        console.error('Error incrementing coupon usage:', error);
      }
    }

    res.json({
      success: true,
      data: {
        order_id: orderId,
        billing_transaction: billingTransaction,
        user_challenges: userChallenges,
        line_items: cartResult.line_items,
        pricing: cartResult.pricing,
        bundle_promotion: cartResult.bundle_promotion
      }
    });
  } catch (error) {
    console.error('Error processing cart purchase:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/cart/promotions
 * Get active bundle promotions
 */
router.get('/promotions', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('promotions')
      .select('*')
      .eq('promotion_type', 'bundle')
      .eq('is_active', true)
      .order('priority', { ascending: false });

    if (error) throw error;

    res.json({
      success: true,
      data: data || []
    });
  } catch (error) {
    console.error('Error fetching promotions:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/cart/user-promotions/:userId
 * Get user's promotion usage history
 */
router.get('/user-promotions/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const promotionUsage = await bundleDiscountService.getUserPromotionUsage(userId);

    res.json({
      success: true,
      data: promotionUsage
    });
  } catch (error) {
    console.error('Error fetching user promotions:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
