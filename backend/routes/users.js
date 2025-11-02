import express from 'express';
import { supabase } from '../config/supabase.js';

const router = express.Router();

router.post('/profile', async (req, res) => {
  try {
    const { user_id, email, first_name, last_name, friendly_id } = req.body;

    if (!user_id || !email) {
      return res.status(400).json({
        success: false,
        error: 'user_id and email are required'
      });
    }

    // Backend uses SERVICE_ROLE key which bypasses RLS
    const { data, error } = await supabase
      .from('user_profile')
      .insert({
        user_id,
        email,
        first_name: first_name || '',
        last_name: last_name || '',
        friendly_id: friendly_id || `USER${Date.now()}`,
        email_verified: true,
        status: 'active',
        kyc_status: 'pending'
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating user profile:', error);
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error in profile creation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/profile/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;

    const { data, error } = await supabase
      .from('user_profile')
      .select('*')
      .eq('user_id', user_id)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        success: false,
        error: 'Profile not found'
      });
    }

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
