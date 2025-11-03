import { supabase } from '../config/supabase.js';

/**
 * Bundle Discount Service
 * Handles Buy 2 Get 1 Free promotion logic and cart operations
 */

export const bundleDiscountService = {
  /**
   * Validate if a cart qualifies for bundle discount
   * @param {Array} cartItems - Array of cart items [{challenge_type, account_size, price}]
   * @returns {Object} Validation result with eligibility status
   */
  async validateBundlePromotion(cartItems) {
    try {
      if (!cartItems || !Array.isArray(cartItems) || cartItems.length === 0) {
        return {
          eligible: false,
          message: 'Cart is empty'
        };
      }

      // Call the database function to validate
      const { data, error } = await supabase.rpc('validate_bundle_promotion', {
        p_cart_items: cartItems
      });

      if (error) {
        console.error('Error validating bundle promotion:', error);
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Bundle validation error:', error);
      return {
        eligible: false,
        message: 'Error validating promotion',
        error: error.message
      };
    }
  },

  /**
   * Apply bundle discount to cart and calculate final pricing
   * @param {Array} cartItems - Array of cart items
   * @param {Object} couponData - Optional coupon data {code, discount_percent}
   * @returns {Object} Cart with applied discounts
   */
  async applyBundleDiscount(cartItems, couponData = null) {
    try {
      // Validate bundle promotion
      const bundleValidation = await this.validateBundlePromotion(cartItems);

      // Sort items by price (descending) to give cheapest items for free
      const sortedItems = [...cartItems].sort((a, b) => b.price - a.price);

      let lineItems = [];
      let freeItemsAllocated = 0;
      const freeItemsCount = bundleValidation.eligible ? bundleValidation.free_items_count : 0;

      // Process each item
      sortedItems.forEach((item, index) => {
        const isFree = bundleValidation.eligible && 
                      (sortedItems.length - index) <= freeItemsCount;

        let unitPrice = item.price;
        let discountAmount = 0;
        let finalPrice = unitPrice;

        if (isFree) {
          // This item is free from bundle promotion
          discountAmount = unitPrice;
          finalPrice = 0;
          freeItemsAllocated++;
        } else if (couponData && bundleValidation.can_combine_with_coupons) {
          // Apply coupon discount to non-free items
          discountAmount = (unitPrice * couponData.discount_percent) / 100;
          finalPrice = unitPrice - discountAmount;
        }

        lineItems.push({
          challenge_type: item.challenge_type,
          account_size: item.account_size,
          unit_price: unitPrice,
          discount_amount: discountAmount,
          final_price: finalPrice,
          is_free: isFree,
          promotion_applied: isFree ? 'BUY2GET1' : null,
          coupon_applied: (!isFree && couponData) ? couponData.code : null
        });
      });

      // Calculate totals
      const subtotal = lineItems.reduce((sum, item) => sum + item.unit_price, 0);
      const bundleDiscount = lineItems
        .filter(item => item.is_free)
        .reduce((sum, item) => sum + item.unit_price, 0);
      const couponDiscount = lineItems
        .filter(item => !item.is_free && item.coupon_applied)
        .reduce((sum, item) => sum + item.discount_amount, 0);
      const totalDiscount = bundleDiscount + couponDiscount;
      const finalTotal = subtotal - totalDiscount;

      return {
        success: true,
        line_items: lineItems,
        bundle_promotion: bundleValidation.eligible ? {
          promotion_id: bundleValidation.promotion_id,
          promotion_code: bundleValidation.promotion_code,
          promotion_name: bundleValidation.promotion_name,
          free_items_count: freeItemsCount
        } : null,
        pricing: {
          subtotal,
          bundle_discount: bundleDiscount,
          coupon_discount: couponDiscount,
          total_discount: totalDiscount,
          final_total: finalTotal
        },
        validation: bundleValidation
      };
    } catch (error) {
      console.error('Error applying bundle discount:', error);
      throw error;
    }
  },

  /**
   * Check if specific items are eligible for bundle promotion
   * @param {string} challengeType - Challenge type code
   * @param {number} accountSize - Account size
   * @returns {boolean} Whether the item is eligible
   */
  async isItemEligible(challengeType, accountSize) {
    try {
      const { data: promotion } = await supabase
        .from('promotions')
        .select('*')
        .eq('promotion_type', 'bundle')
        .eq('is_active', true)
        .order('priority', { ascending: false })
        .limit(1)
        .single();

      if (!promotion) return false;

      // Check minimum account size
      if (promotion.min_account_size && accountSize < promotion.min_account_size) {
        return false;
      }

      // Check eligible challenge types
      if (promotion.eligible_challenge_types && 
          promotion.eligible_challenge_types.length > 0 &&
          !promotion.eligible_challenge_types.includes(challengeType)) {
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error checking item eligibility:', error);
      return false;
    }
  },

  /**
   * Record promotion usage after successful purchase
   * @param {string} userId - User ID
   * @param {string} orderId - Order ID
   * @param {string} promotionId - Promotion ID
   * @param {number} itemsPurchased - Number of items purchased
   * @param {number} itemsFree - Number of free items
   * @param {number} discountAmount - Total discount amount
   */
  async recordPromotionUsage(userId, orderId, promotionId, itemsPurchased, itemsFree, discountAmount) {
    try {
      // Insert promotion usage record
      const { error: usageError } = await supabase
        .from('promotion_usage')
        .insert({
          promotion_id: promotionId,
          user_id: userId,
          order_id: orderId,
          items_purchased: itemsPurchased,
          items_free: itemsFree,
          discount_amount: discountAmount
        });

      if (usageError) throw usageError;

      // Increment promotion usage count
      const { error: updateError } = await supabase.rpc('increment_promotion_usage', {
        p_promotion_id: promotionId
      });

      if (updateError) {
        console.error('Error incrementing promotion usage:', updateError);
      }

      return { success: true };
    } catch (error) {
      console.error('Error recording promotion usage:', error);
      throw error;
    }
  },

  /**
   * Get user's promotion usage history
   * @param {string} userId - User ID
   * @returns {Array} Promotion usage history
   */
  async getUserPromotionUsage(userId) {
    try {
      const { data, error } = await supabase
        .from('promotion_usage')
        .select(`
          *,
          promotions (
            promotion_code,
            promotion_name,
            description
          )
        `)
        .eq('user_id', userId)
        .order('applied_at', { ascending: false });

      if (error) throw error;

      return data || [];
    } catch (error) {
      console.error('Error fetching user promotion usage:', error);
      return [];
    }
  },

  /**
   * Validate cart items don't mix ineligible types
   * @param {Array} cartItems - Cart items
   * @returns {Object} Validation result
   */
  validateCartItems(cartItems) {
    if (!cartItems || cartItems.length === 0) {
      return {
        valid: false,
        message: 'Cart is empty'
      };
    }

    // Check for mixing ineligible challenge types
    const challengeTypes = [...new Set(cartItems.map(item => item.challenge_type))];
    
    // Prevent mixing PAYG with other types (as it has different pricing structure)
    const hasPayAsYouGo = challengeTypes.includes('PAYG_2STEP');
    const hasOtherTypes = challengeTypes.some(type => type !== 'PAYG_2STEP');

    if (hasPayAsYouGo && hasOtherTypes) {
      return {
        valid: false,
        message: 'Cannot mix Pay-As-You-Go challenges with other challenge types in the same cart'
      };
    }

    // Check for duplicate items (same challenge type + account size)
    const itemKeys = cartItems.map(item => `${item.challenge_type}_${item.account_size}`);
    const uniqueKeys = new Set(itemKeys);
    
    if (itemKeys.length !== uniqueKeys.size) {
      return {
        valid: false,
        message: 'Cart contains duplicate items. Please remove duplicates.'
      };
    }

    return {
      valid: true,
      message: 'Cart is valid'
    };
  }
};

export default bundleDiscountService;
