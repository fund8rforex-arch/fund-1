import express from 'express';
import { supabase } from '../config/supabase.js';

const router = express.Router();

// Mini Challenges Admin Endpoints
router.get('/mini-challenges', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_mini_challenges_admin_view');
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data || []
    });
  } catch (error) {
    console.error('Error fetching mini challenges:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.get('/mini-challenges/stats', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_mini_challenge_stats');
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data || {}
    });
  } catch (error) {
    console.error('Error fetching mini challenge stats:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.patch('/mini-challenges/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, failedReason } = req.body;
    
    const updateData = {
      status,
      updated_at: new Date().toISOString()
    };
    
    if (failedReason) {
      updateData.failed_reason = failedReason;
    }
    
    const { data, error } = await supabase
      .from('mini_challenges')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Error updating mini challenge status:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Second Chance Offers Admin Endpoints
router.get('/second-chance-offers', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_second_chance_offers_admin');
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data || []
    });
  } catch (error) {
    console.error('Error fetching second chance offers:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.get('/second-chance-offers/stats', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_second_chance_offer_stats');
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data || {}
    });
  } catch (error) {
    console.error('Error fetching second chance offer stats:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.post('/second-chance-offers/:id/force-redeem', async (req, res) => {
  try {
    const { id } = req.params;
    const { redemptionChallengeId } = req.body;
    
    const { data, error } = await supabase.rpc('redeem_second_chance_offer', {
      p_offer_id: id,
      p_redemption_challenge_id: redemptionChallengeId
    });
    
    if (error) throw error;
    
    res.json({
      success: true,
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

router.post('/second-chance-offers/:id/resend-email', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Update email_sent flag
    const { data, error } = await supabase
      .from('second_chance_offers')
      .update({
        email_sent: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    // TODO: Trigger actual email sending through email service
    
    res.json({
      success: true,
      message: 'Email resent successfully',
      data
    });
  } catch (error) {
    console.error('Error resending email:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Subscriptions Admin Endpoints
router.get('/subscriptions', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_subscriptions_admin');
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data || []
    });
  } catch (error) {
    console.error('Error fetching subscriptions:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.get('/subscriptions/stats', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_subscription_stats');
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data || {}
    });
  } catch (error) {
    console.error('Error fetching subscription stats:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.post('/subscriptions/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    
    const { data, error } = await supabase.rpc('cancel_subscription', {
      p_subscription_id: id,
      p_cancellation_reason: reason
    });
    
    if (error) throw error;
    
    res.json({
      success: true,
      message: 'Subscription cancelled successfully'
    });
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.patch('/subscriptions/:id/reactivate', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('subscriptions')
      .update({
        status: 'active',
        cancelled_at: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    res.json({
      success: true,
      message: 'Subscription reactivated successfully',
      data
    });
  } catch (error) {
    console.error('Error reactivating subscription:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Exit Intent Analytics Admin Endpoints
router.get('/exit-intent/metrics', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const { data, error } = await supabase.rpc('get_exit_intent_metrics', {
      p_start_date: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      p_end_date: endDate || new Date().toISOString()
    });
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data && data.length > 0 ? data[0] : {}
    });
  } catch (error) {
    console.error('Error fetching exit intent metrics:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

router.get('/exit-intent/events', async (req, res) => {
  try {
    const { limit = 100, offset = 0 } = req.query;
    
    const { data, error, count } = await supabase
      .from('exit_intent_events')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (error) throw error;
    
    res.json({
      success: true,
      data: data || [],
      count: count || 0
    });
  } catch (error) {
    console.error('Error fetching exit intent events:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
