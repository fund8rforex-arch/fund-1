/**
 * Checkout Integration Example
 * 
 * Demonstrates how to integrate second chance features
 * into the challenge purchase and checkout flow
 */

import secondChanceService from '../services/secondChanceService.js';
import { supabase } from '../config/supabase.js';

/**
 * Example: Purchase challenge with offer redemption
 */
async function purchaseWithOffer(userId, offerId, challengeTypeId, accountSize) {
  try {
    // 1. Fetch the offer
    const { data: offer, error: offerError } = await supabase
      .from('near_miss_offers')
      .select('*')
      .eq('id', offerId)
      .eq('user_id', userId)
      .single();

    if (offerError) throw offerError;

    // 2. Validate offer is available
    if (offer.status !== 'accepted') {
      throw new Error('Offer must be accepted before redemption');
    }

    if (new Date(offer.expires_at) < new Date()) {
      throw new Error('Offer has expired');
    }

    // 3. Get challenge pricing
    const { data: pricing } = await supabase
      .from('challenge_pricing')
      .select('*')
      .eq('challenge_type_id', challengeTypeId)
      .eq('account_size', accountSize)
      .single();

    if (!pricing) {
      throw new Error('Pricing not found');
    }

    // 4. Calculate discounted price
    const basePrice = pricing.discount_price || pricing.phase_1_price;
    let finalPrice = basePrice;

    if (offer.is_free) {
      finalPrice = 0;
    } else if (offer.discount_percentage > 0) {
      finalPrice = basePrice * (1 - offer.discount_percentage / 100);
    }

    console.log(`Original price: $${basePrice}`);
    console.log(`Discount: ${offer.discount_percentage}%`);
    console.log(`Final price: $${finalPrice}`);

    // 5. Create the new challenge
    const { data: challenge, error: challengeError } = await supabase
      .from('user_challenges')
      .insert({
        user_id: userId,
        challenge_type_id: challengeTypeId,
        account_size: accountSize,
        amount_paid: finalPrice,
        status: 'active',
        start_date: new Date().toISOString(),
        // Store offer details for tracking
        metadata: {
          redeemed_offer_id: offerId,
          offer_type: offer.offer_type,
          original_price: basePrice,
          discount_applied: offer.discount_percentage
        }
      })
      .select()
      .single();

    if (challengeError) throw challengeError;

    // 6. Update offer as redeemed
    await supabase
      .from('near_miss_offers')
      .update({
        status: 'redeemed',
        redeemed_at: new Date().toISOString(),
        new_challenge_id: challenge.id
      })
      .eq('id', offerId);

    // 7. Apply stricter monitoring if required
    if (offer.stricter_monitoring && offer.monitoring_payload) {
      await supabase
        .from('user_challenges')
        .update({
          monitoring_config: offer.monitoring_payload
        })
        .eq('id', challenge.id);
    }

    console.log('✅ Challenge created with offer:', challenge.id);

    return {
      success: true,
      challenge,
      offer,
      finalPrice
    };
  } catch (error) {
    console.error('Error purchasing with offer:', error);
    throw error;
  }
}

/**
 * Example: Purchase VIP membership during checkout
 */
async function checkoutWithVIP(userId, challengeData, vipTier = null) {
  try {
    // 1. Create the challenge
    const { data: challenge, error: challengeError } = await supabase
      .from('user_challenges')
      .insert(challengeData)
      .select()
      .single();

    if (challengeError) throw challengeError;

    // 2. If VIP tier selected, create membership
    if (vipTier) {
      const vipPricing = {
        basic: 99,
        premium: 299,
        elite: 599
      };

      const vipMembership = await secondChanceService.purchaseVIPMembership(
        userId,
        {
          tier: vipTier,
          purchasePrice: vipPricing[vipTier],
          paymentTransactionId: `vip-${challenge.id}`,
          expiryMonths: 12
        }
      );

      console.log('✅ VIP membership created:', vipMembership.tier);

      // 3. Apply VIP benefits to challenge immediately
      const { data: challengeType } = await supabase
        .from('challenge_types')
        .select('*')
        .eq('id', challengeData.challenge_type_id)
        .single();

      const modifiedLimits = await secondChanceService.getModifiedLimits(userId, {
        max_daily_loss: challengeType.max_daily_loss,
        max_drawdown: challengeType.max_drawdown
      });

      // Update challenge with VIP limits
      await supabase
        .from('user_challenges')
        .update({
          metadata: {
            vip_benefits_applied: true,
            vip_tier: vipTier,
            modified_limits: modifiedLimits
          }
        })
        .eq('id', challenge.id);

      return {
        success: true,
        challenge,
        vipMembership,
        modifiedLimits
      };
    }

    return {
      success: true,
      challenge
    };
  } catch (error) {
    console.error('Error in checkout with VIP:', error);
    throw error;
  }
}

/**
 * Example: Check available discounts for user
 */
async function getAvailableDiscounts(userId) {
  try {
    const discounts = [];

    // 1. Check for active offers
    const { data: offers } = await supabase
      .from('near_miss_offers')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString());

    if (offers && offers.length > 0) {
      discounts.push({
        type: 'second_chance_offer',
        discounts: offers.map(o => ({
          id: o.id,
          discount: o.discount_percentage,
          offerType: o.offer_type,
          isFree: o.is_free
        }))
      });
    }

    // 2. Check VIP membership
    const vipMembership = await secondChanceService.getActiveVIPMembership(userId);
    if (vipMembership && vipMembership.retries_used_this_quarter < vipMembership.quarterly_free_retries) {
      discounts.push({
        type: 'vip_free_retry',
        available: vipMembership.quarterly_free_retries - vipMembership.retries_used_this_quarter,
        tier: vipMembership.tier
      });
    }

    // 3. Check regular coupons
    // ... existing coupon logic

    return discounts;
  } catch (error) {
    console.error('Error fetching discounts:', error);
    return [];
  }
}

/**
 * Example: Display offer details on checkout page
 */
function formatOfferForDisplay(offer) {
  const messages = {
    paid_retry: `Get ${offer.discount_percentage}% off your retry! You were so close last time.`,
    free_retry: `Free retry available! We'll apply stricter monitoring to help you succeed.`,
    extension: `Get ${offer.extension_days} extra days to reach your profit target.`
  };

  return {
    title: offer.offer_type.replace('_', ' ').toUpperCase(),
    message: messages[offer.offer_type],
    discount: offer.discount_percentage,
    isFree: offer.is_free,
    expiresAt: new Date(offer.expires_at).toLocaleDateString(),
    details: offer.offer_details
  };
}

/**
 * Example: Apply pause fee discount based on discipline
 */
async function calculatePauseFee(userId, challengeId) {
  try {
    const baseFee = 50;

    // Get trading analytics for the user
    const { data: analytics } = await supabase
      .from('challenge_analytics')
      .select('*')
      .eq('user_id', userId)
      .eq('challenge_id', challengeId)
      .single();

    if (!analytics) {
      return baseFee;
    }

    // Apply discipline-based adjustments
    const adjustments = await import('../services/ruleMonitoringService.js')
      .then(m => m.default.applyDisciplineAdjustments(userId, analytics));

    const discount = adjustments.pause_discount || 0;
    const finalFee = baseFee * (1 - discount / 100);

    console.log(`Pause fee: $${baseFee} → $${finalFee} (${discount}% discount)`);
    
    if (adjustments.requires_education) {
      console.log('Education recommended:', adjustments.recommendations);
    }

    return {
      baseFee,
      discount,
      finalFee,
      adjustments
    };
  } catch (error) {
    console.error('Error calculating pause fee:', error);
    return { baseFee: 50, discount: 0, finalFee: 50 };
  }
}

// Export functions for use in routes
export {
  purchaseWithOffer,
  checkoutWithVIP,
  getAvailableDiscounts,
  formatOfferForDisplay,
  calculatePauseFee
};
