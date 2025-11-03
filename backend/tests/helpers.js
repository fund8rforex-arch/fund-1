import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from root .env file
dotenv.config({ path: join(__dirname, '../../.env') });

// Create Supabase client for tests
export const createTestSupabaseClient = () => {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase credentials in environment');
  }

  return createClient(supabaseUrl, supabaseKey);
};

// Helper to create a test user
export const createTestUser = async (supabase, userData) => {
  const { data, error } = await supabase.auth.admin.createUser({
    email: userData.email,
    password: userData.password,
    email_confirm: true,
    user_metadata: {
      full_name: userData.full_name,
      role: userData.role || 'user',
    },
  });

  if (error) throw error;
  return data.user;
};

// Helper to cleanup test user
export const cleanupTestUser = async (supabase, userId) => {
  try {
    // Delete user challenges
    await supabase.from('user_challenges').delete().eq('user_id', userId);
    
    // Delete transactions
    await supabase.from('transactions').delete().eq('user_id', userId);
    
    // Delete notifications
    await supabase.from('notifications').delete().eq('user_id', userId);
    
    // Delete user profile
    await supabase.from('user_profile').delete().eq('id', userId);
    
    // Delete auth user
    await supabase.auth.admin.deleteUser(userId);
  } catch (error) {
    console.error('Cleanup error:', error);
  }
};

// Helper to create a challenge
export const createTestChallenge = async (supabase, userId, challengeData) => {
  const { data, error } = await supabase
    .from('user_challenges')
    .insert({
      user_id: userId,
      ...challengeData,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

// Helper to mock email service
export const mockEmailService = {
  sentEmails: [],
  
  send: function(emailData) {
    this.sentEmails.push({
      ...emailData,
      sentAt: new Date().toISOString(),
    });
    return Promise.resolve({ success: true });
  },
  
  reset: function() {
    this.sentEmails = [];
  },
  
  getLastEmail: function() {
    return this.sentEmails[this.sentEmails.length - 1];
  },
  
  getEmailsByType: function(type) {
    return this.sentEmails.filter(email => email.type === type);
  },
};

// Helper to wait for async operations
export const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper to generate unique email
export const generateUniqueEmail = () => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(7);
  return `test-${timestamp}-${random}@example.com`;
};
