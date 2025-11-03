import express from 'express';
import miniChallengeService from '../services/miniChallengeService.js';

const router = express.Router();

/**
 * @route   GET /api/mini-challenges/templates
 * @desc    Get all active mini challenge templates
 * @access  Public
 */
router.get('/templates', async (req, res) => {
  try {
    const templates = await miniChallengeService.listTemplates();
    res.json({ 
      success: true, 
      data: templates 
    });
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   GET /api/mini-challenges/templates/:id
 * @desc    Get a specific template by ID
 * @access  Public
 */
router.get('/templates/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const template = await miniChallengeService.getTemplate(id);
    
    if (!template) {
      return res.status(404).json({ 
        success: false, 
        error: 'Template not found' 
      });
    }

    res.json({ 
      success: true, 
      data: template 
    });
  } catch (error) {
    console.error('Error fetching template:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   POST /api/mini-challenges/enroll
 * @desc    Enroll a user in a mini challenge
 * @access  Authenticated
 */
router.post('/enroll', async (req, res) => {
  try {
    const { user_id, template_id } = req.body;

    if (!user_id || !template_id) {
      return res.status(400).json({
        success: false,
        error: 'user_id and template_id are required'
      });
    }

    const result = await miniChallengeService.enrollUser(user_id, template_id);
    
    res.json({ 
      success: true, 
      data: result,
      message: 'Successfully enrolled in mini challenge'
    });
  } catch (error) {
    console.error('Error enrolling user:', error);
    const statusCode = error.message.includes('already have an active') ? 409 : 500;
    res.status(statusCode).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   GET /api/mini-challenges/active
 * @desc    Get active mini challenge run for a user
 * @access  Authenticated
 */
router.get('/active', async (req, res) => {
  try {
    const { user_id } = req.query;

    if (!user_id) {
      return res.status(400).json({
        success: false,
        error: 'user_id is required'
      });
    }

    const run = await miniChallengeService.getActiveRun(user_id);
    
    if (!run) {
      return res.json({ 
        success: true, 
        data: null,
        message: 'No active mini challenge found'
      });
    }

    res.json({ 
      success: true, 
      data: run 
    });
  } catch (error) {
    console.error('Error fetching active run:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   GET /api/mini-challenges/runs/:runId
 * @desc    Get a specific mini challenge run
 * @access  Authenticated
 */
router.get('/runs/:runId', async (req, res) => {
  try {
    const { runId } = req.params;
    const { user_id } = req.query;

    const run = await miniChallengeService.getRun(runId, user_id);
    
    if (!run) {
      return res.status(404).json({ 
        success: false, 
        error: 'Run not found' 
      });
    }

    res.json({ 
      success: true, 
      data: run 
    });
  } catch (error) {
    console.error('Error fetching run:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   GET /api/mini-challenges/progress/:runId
 * @desc    Get progress history for a mini challenge run
 * @access  Authenticated
 */
router.get('/progress/:runId', async (req, res) => {
  try {
    const { runId } = req.params;
    const { user_id } = req.query;

    const progress = await miniChallengeService.getProgress(runId, user_id);
    
    res.json({ 
      success: true, 
      data: progress 
    });
  } catch (error) {
    console.error('Error fetching progress:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   POST /api/mini-challenges/trades
 * @desc    Submit trade update for manual/log ingestion
 * @access  Authenticated
 */
router.post('/trades', async (req, res) => {
  try {
    const { run_id, user_id, trade_data } = req.body;

    if (!run_id || !user_id || !trade_data) {
      return res.status(400).json({
        success: false,
        error: 'run_id, user_id, and trade_data are required'
      });
    }

    const result = await miniChallengeService.submitTradeUpdate(
      run_id, 
      user_id, 
      trade_data
    );
    
    res.json({ 
      success: true, 
      data: result,
      message: 'Trade update submitted successfully'
    });
  } catch (error) {
    console.error('Error submitting trade update:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   GET /api/mini-challenges/status/:runId
 * @desc    Get detailed status of a mini challenge run
 * @access  Authenticated
 */
router.get('/status/:runId', async (req, res) => {
  try {
    const { runId } = req.params;
    const { user_id } = req.query;

    const status = await miniChallengeService.getRunStatus(runId, user_id);
    
    res.json({ 
      success: true, 
      data: status 
    });
  } catch (error) {
    console.error('Error fetching run status:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   GET /api/mini-challenges/offers
 * @desc    Get available conversion offers for a user
 * @access  Authenticated
 */
router.get('/offers', async (req, res) => {
  try {
    const { user_id } = req.query;

    if (!user_id) {
      return res.status(400).json({
        success: false,
        error: 'user_id is required'
      });
    }

    const offers = await miniChallengeService.getUserOffers(user_id);
    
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
 * @route   POST /api/mini-challenges/redeem-offer
 * @desc    Redeem a 20% upgrade offer
 * @access  Authenticated
 */
router.post('/redeem-offer', async (req, res) => {
  try {
    const { 
      offer_id, 
      user_id, 
      challenge_type_id, 
      account_size 
    } = req.body;

    if (!offer_id || !user_id || !challenge_type_id || !account_size) {
      return res.status(400).json({
        success: false,
        error: 'offer_id, user_id, challenge_type_id, and account_size are required'
      });
    }

    const result = await miniChallengeService.redeemOffer(
      offer_id,
      user_id,
      challenge_type_id,
      account_size
    );
    
    res.json({ 
      success: true, 
      data: result,
      message: 'Offer redeemed successfully'
    });
  } catch (error) {
    console.error('Error redeeming offer:', error);
    const statusCode = error.message.includes('already redeemed') ? 409 : 500;
    res.status(statusCode).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   POST /api/mini-challenges/complete/:runId
 * @desc    Manually complete a run (admin/testing)
 * @access  Authenticated
 */
router.post('/complete/:runId', async (req, res) => {
  try {
    const { runId } = req.params;
    const { profit_target_met = false } = req.body;

    const result = await miniChallengeService.completeRun(runId, profit_target_met);
    
    res.json({ 
      success: true, 
      data: result,
      message: 'Run completed successfully'
    });
  } catch (error) {
    console.error('Error completing run:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * @route   POST /api/mini-challenges/cron/auto-complete
 * @desc    Auto-complete expired runs (scheduled job)
 * @access  System/Cron
 */
router.post('/cron/auto-complete', async (req, res) => {
  try {
    // In production, add API key or secret validation here
    const result = await miniChallengeService.autoCompleteExpiredRuns();
    
    res.json({ 
      success: true, 
      data: result,
      message: 'Auto-completion job executed successfully'
    });
  } catch (error) {
    console.error('Error in auto-completion job:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

export default router;
