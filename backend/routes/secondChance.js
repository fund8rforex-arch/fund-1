import express from 'express';
import { supabase } from '../config/supabase.js';
import secondChanceService from '../services/secondChanceService.js';

const router = express.Router();

/**
 * GET /api/second-chance/offers/:userId
 * Get all offers for a user
 */
router.get('/offers/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.query;

    let query = supabase
      .from('near_miss_offers')
      .select(`
        *,
        challenge_outcomes (
          outcome_status,
          profit_percentage,
          profit_target,
          failure_reason
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data: offers, error } = await query;

    if (error) throw error;

    res.json({
      success: true,
      data: offers
    });
  } catch (error) {
    console.error('Error fetching offers:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/second-chance/offers/details/:offerId
 * Get detailed information about a specific offer
 */
router.get('/offers/details/:offerId', async (req, res) => {
  try {
    const { offerId } = req.params;

    const { data: offer, error } = await supabase
      .from('near_miss_offers')
      .select(`
        *,
        challenge_outcomes (
          *,
          challenge_types (
            challenge_name,
            challenge_code,
            description
          )
        )
      `)
      .eq('id', offerId)
      .single();

    if (error) throw error;

    if (!offer) {
      return res.status(404).json({
        success: false,
        error: 'Offer not found'
      });
    }

    res.json({
      success: true,
      data: offer
    });
  } catch (error) {
    console.error('Error fetching offer details:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/second-chance/offers/:offerId/accept
 * Accept an offer
 */
router.post('/offers/:offerId/accept', async (req, res) => {
  try {
    const { offerId } = req.params;
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required'
      });
    }

    const updatedOffer = await secondChanceService.acceptOffer(userId, offerId);

    res.json({
      success: true,
      data: updatedOffer,
      message: 'Offer accepted successfully'
    });
  } catch (error) {
    console.error('Error accepting offer:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/second-chance/offers/:offerId/redeem
 * Redeem an accepted offer (link to new challenge)
 */
router.post('/offers/:offerId/redeem', async (req, res) => {
  try {
    const { offerId } = req.params;
    const { userId, newChallengeId } = req.body;

    if (!userId || !newChallengeId) {
      return res.status(400).json({
        success: false,
        error: 'User ID and new challenge ID are required'
      });
    }

    // Update offer with redemption details
    const { data: offer, error } = await supabase
      .from('near_miss_offers')
      .update({
        status: 'redeemed',
        redeemed_at: new Date().toISOString(),
        new_challenge_id: newChallengeId
      })
      .eq('id', offerId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;

    res.json({
      success: true,
      data: offer,
      message: 'Offer redeemed successfully'
    });
  } catch (error) {
    console.error('Error redeeming offer:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/second-chance/challenges/:challengeId/pause
 * Request to pause a challenge
 */
router.post('/challenges/:challengeId/pause', async (req, res) => {
  try {
    const { challengeId } = req.params;
    const { userId, reason, pauseFee } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required'
      });
    }

    const pause = await secondChanceService.requestPause(userId, challengeId, {
      reason,
      pauseFee
    });

    res.json({
      success: true,
      data: pause,
      message: 'Challenge paused successfully'
    });
  } catch (error) {
    console.error('Error pausing challenge:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/second-chance/challenges/:challengeId/resume
 * Resume a paused challenge
 */
router.post('/challenges/:challengeId/resume', async (req, res) => {
  try {
    const { challengeId } = req.params;
    const { userId, pauseId } = req.body;

    if (!userId || !pauseId) {
      return res.status(400).json({
        success: false,
        error: 'User ID and pause ID are required'
      });
    }

    const pause = await secondChanceService.resumeChallenge(userId, pauseId);

    res.json({
      success: true,
      data: pause,
      message: 'Challenge resumed successfully'
    });
  } catch (error) {
    console.error('Error resuming challenge:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/second-chance/challenges/:challengeId/pause-status
 * Get pause status for a challenge
 */
router.get('/challenges/:challengeId/pause-status', async (req, res) => {
  try {
    const { challengeId } = req.params;

    const { data: pause, error } = await supabase
      .from('progress_preservation')
      .select('*')
      .eq('challenge_id', challengeId)
      .eq('pause_status', 'active')
      .maybeSingle();

    if (error) throw error;

    res.json({
      success: true,
      data: {
        hasPause: !!pause,
        pause: pause || null
      }
    });
  } catch (error) {
    console.error('Error fetching pause status:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/second-chance/vip/purchase
 * Purchase VIP membership
 */
router.post('/vip/purchase', async (req, res) => {
  try {
    const { userId, tier, purchasePrice, paymentTransactionId, expiryMonths } = req.body;

    if (!userId || !tier || !purchasePrice) {
      return res.status(400).json({
        success: false,
        error: 'User ID, tier, and purchase price are required'
      });
    }

    const membership = await secondChanceService.purchaseVIPMembership(userId, {
      tier,
      purchasePrice,
      paymentTransactionId,
      expiryMonths
    });

    res.json({
      success: true,
      data: membership,
      message: 'VIP membership purchased successfully'
    });
  } catch (error) {
    console.error('Error purchasing VIP membership:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/second-chance/vip/:userId
 * Get user's VIP membership status
 */
router.get('/vip/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const { data: membership, error } = await supabase
      .from('vip_memberships')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle();

    if (error) throw error;

    res.json({
      success: true,
      data: {
        hasVIP: !!membership,
        membership: membership || null
      }
    });
  } catch (error) {
    console.error('Error fetching VIP membership:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/second-chance/vip/:userId/limits
 * Get modified challenge limits for VIP user
 */
router.get('/vip/:userId/limits', async (req, res) => {
  try {
    const { userId } = req.params;
    const { baseLimits } = req.query;

    let limits = {};
    if (baseLimits) {
      try {
        limits = JSON.parse(baseLimits);
      } catch (e) {
        limits = {};
      }
    }

    const modifiedLimits = await secondChanceService.getModifiedLimits(userId, limits);

    res.json({
      success: true,
      data: modifiedLimits
    });
  } catch (error) {
    console.error('Error fetching modified limits:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/second-chance/vip/:userId/use-retry
 * Use VIP quarterly free retry
 */
router.post('/vip/:userId/use-retry', async (req, res) => {
  try {
    const { userId } = req.params;

    await secondChanceService.useVIPFreeRetry(userId);

    res.json({
      success: true,
      message: 'VIP free retry used successfully'
    });
  } catch (error) {
    console.error('Error using VIP retry:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/second-chance/outcomes/:userId
 * Get challenge outcomes for a user
 */
router.get('/outcomes/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 10 } = req.query;

    const { data: outcomes, error } = await supabase
      .from('challenge_outcomes')
      .select('*')
      .eq('user_id', userId)
      .order('completion_date', { ascending: false })
      .limit(parseInt(limit));

    if (error) throw error;

    res.json({
      success: true,
      data: outcomes
    });
  } catch (error) {
    console.error('Error fetching challenge outcomes:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ========== ADMIN ENDPOINTS ==========

/**
 * GET /api/second-chance/admin/offers
 * Get all offers (admin)
 */
router.get('/admin/offers', async (req, res) => {
  try {
    const { status, limit = 50, offset = 0 } = req.query;

    let query = supabase
      .from('near_miss_offers')
      .select(`
        *,
        challenge_outcomes (
          outcome_status,
          profit_percentage,
          failure_reason
        )
      `)
      .order('created_at', { ascending: false })
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (status) {
      query = query.eq('status', status);
    }

    const { data: offers, error, count } = await query;

    if (error) throw error;

    res.json({
      success: true,
      data: offers,
      pagination: {
        offset: parseInt(offset),
        limit: parseInt(limit),
        total: count
      }
    });
  } catch (error) {
    console.error('Error fetching admin offers:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * PATCH /api/second-chance/admin/offers/:offerId
 * Update offer status (admin)
 */
router.patch('/admin/offers/:offerId', async (req, res) => {
  try {
    const { offerId } = req.params;
    const updates = req.body;

    const { data: offer, error } = await supabase
      .from('near_miss_offers')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', offerId)
      .select()
      .single();

    if (error) throw error;

    res.json({
      success: true,
      data: offer,
      message: 'Offer updated successfully'
    });
  } catch (error) {
    console.error('Error updating offer:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/second-chance/admin/vip-members
 * Get all VIP members (admin)
 */
router.get('/admin/vip-members', async (req, res) => {
  try {
    const { status, tier, limit = 50, offset = 0 } = req.query;

    let query = supabase
      .from('vip_memberships')
      .select('*')
      .order('created_at', { ascending: false })
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (status) {
      query = query.eq('status', status);
    }
    if (tier) {
      query = query.eq('tier', tier);
    }

    const { data: members, error, count } = await query;

    if (error) throw error;

    res.json({
      success: true,
      data: members,
      pagination: {
        offset: parseInt(offset),
        limit: parseInt(limit),
        total: count
      }
    });
  } catch (error) {
    console.error('Error fetching VIP members:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * PATCH /api/second-chance/admin/vip-members/:membershipId
 * Update VIP membership (admin)
 */
router.patch('/admin/vip-members/:membershipId', async (req, res) => {
  try {
    const { membershipId } = req.params;
    const updates = req.body;

    const { data: membership, error } = await supabase
      .from('vip_memberships')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', membershipId)
      .select()
      .single();

    if (error) throw error;

    res.json({
      success: true,
      data: membership,
      message: 'VIP membership updated successfully'
    });
  } catch (error) {
    console.error('Error updating VIP membership:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/second-chance/admin/stats
 * Get second chance statistics (admin)
 */
router.get('/admin/stats', async (req, res) => {
  try {
    // Get offer statistics
    const { data: offerStats } = await supabase
      .from('near_miss_offers')
      .select('status, offer_type');

    const offersByStatus = offerStats.reduce((acc, offer) => {
      acc[offer.status] = (acc[offer.status] || 0) + 1;
      return acc;
    }, {});

    const offersByType = offerStats.reduce((acc, offer) => {
      acc[offer.offer_type] = (acc[offer.offer_type] || 0) + 1;
      return acc;
    }, {});

    // Get VIP statistics
    const { data: vipStats } = await supabase
      .from('vip_memberships')
      .select('status, tier');

    const vipByStatus = vipStats.reduce((acc, vip) => {
      acc[vip.status] = (acc[vip.status] || 0) + 1;
      return acc;
    }, {});

    const vipByTier = vipStats.reduce((acc, vip) => {
      acc[vip.tier] = (acc[vip.tier] || 0) + 1;
      return acc;
    }, {});

    // Get pause statistics
    const { data: pauseStats } = await supabase
      .from('progress_preservation')
      .select('pause_status');

    const pauseByStatus = pauseStats.reduce((acc, pause) => {
      acc[pause.pause_status] = (acc[pause.pause_status] || 0) + 1;
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        offers: {
          byStatus: offersByStatus,
          byType: offersByType,
          total: offerStats.length
        },
        vip: {
          byStatus: vipByStatus,
          byTier: vipByTier,
          total: vipStats.length
        },
        pauses: {
          byStatus: pauseByStatus,
          total: pauseStats.length
        }
      }
    });
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
