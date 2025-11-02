import express from 'express';
import emailService from '../services/emailService.js';

const router = express.Router();

// Send verification code
router.post('/verify', async (req, res) => {
  try {
    const { email, name } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required'
      });
    }

    const code = await emailService.sendVerificationCode({
      email,
      name: name || 'User'
    });

    res.json({
      success: true,
      message: 'Verification code sent successfully',
      code: code // In production, store this in Redis/session instead
    });
  } catch (error) {
    console.error('Error sending verification code:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Send sign-in code
router.post('/signin', async (req, res) => {
  try {
    const { email, name, ipAddress } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required'
      });
    }

    const code = await emailService.sendSignInCode({
      email,
      name: name || 'User',
      ipAddress: ipAddress || req.ip
    });

    res.json({
      success: true,
      message: 'Sign-in code sent successfully',
      code: code // In production, store in session/Redis
    });
  } catch (error) {
    console.error('Error sending sign-in code:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Send welcome email with certificate
router.post('/welcome', async (req, res) => {
  try {
    const { email, name, accountId, full_name, friendly_id } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required'
      });
    }

    await emailService.sendWelcomeWithCertificate({
      email,
      name: name || full_name || 'Trader',
      accountId: accountId || friendly_id || 'FX-' + Date.now()
    });

    res.json({
      success: true,
      message: 'Welcome email with certificate sent successfully'
    });
  } catch (error) {
    console.error('Error sending welcome email:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Send passing certificate
router.post('/passing', async (req, res) => {
  try {
    const { email, name, phase, profit, drawdown, full_name } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required'
      });
    }

    await emailService.sendPassingCertificate({
      email,
      name: name || full_name || 'Trader',
      phase: phase || 'Evaluation',
      profit: profit || '10%',
      drawdown: drawdown || '5%'
    });

    res.json({
      success: true,
      message: 'Passing certificate sent successfully'
    });
  } catch (error) {
    console.error('Error sending passing certificate:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Send payout notification
router.post('/payout', async (req, res) => {
  try {
    const { email, name, amount, transactionId, arrivalTime, full_name } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required'
      });
    }

    await emailService.sendPayoutNotification({
      email,
      name: name || full_name || 'Trader',
      amount: amount || '1,000.00',
      transactionId: transactionId || 'PAY-' + Date.now(),
      arrivalTime: arrivalTime || '1-3 business days'
    });

    res.json({
      success: true,
      message: 'Payout notification sent successfully'
    });
  } catch (error) {
    console.error('Error sending payout notification:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Test endpoint - sends a welcome email
router.post('/test', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required for testing'
      });
    }

    await emailService.sendWelcomeWithCertificate({
      email,
      name: 'Test Trader',
      accountId: 'TEST-' + Date.now()
    });

    res.json({
      success: true,
      message: 'Test email sent successfully! Check your inbox.'
    });
  } catch (error) {
    console.error('Error sending test email:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
