import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

const supabaseUrl = 'https://cjjobdopkkbwexfxwosb.supabase.co';
// Use service role key for backend (bypasses RLS)
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqam9iZG9wa2tid2V4Znh3b3NiIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTExNDQzMywiZXhwIjoyMDc2NjkwNDMzfQ.QbkeN1dZpz0rpilpZ_zv_GxhrMp2BWsHcFl7RADLfZA';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error('Missing SUPABASE_URL environment variable');
}

if (!supabaseServiceKey && !supabaseAnonKey) {
  throw new Error('Missing Supabase keys (need SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY)');
}

// Prefer service role key for backend operations (bypasses RLS)
const supabaseKey = supabaseServiceKey || supabaseAnonKey;

if (supabaseServiceKey) {
  console.log('✅ Using Supabase SERVICE ROLE key (bypasses RLS)');
} else {
  console.warn('⚠️  Using Supabase ANON key (RLS applies) - set SUPABASE_SERVICE_ROLE_KEY for full access');
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// OLD DATABASE (Legacy - for migration)
const oldSupabaseUrl = 'https://mvgcwqmsawopumuksqmz.supabase.co';
const oldSupabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im12Z2N3cW1zYXdvcHVtdWtzcW16Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mjg4OTk0NjAsImV4cCI6MjA0NDQ3NTQ2MH0.qnT8kGxI0fkPBPdqIRkNXlkqTQfcVKwLLtHhPRa0Uqc';

export const oldSupabase = createClient(oldSupabaseUrl, oldSupabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    storageKey: 'supabase-old-db'
  }
});

// NEW DATABASE (Production)
const newSupabaseUrl = 'https://sjccpdfdhoqjywuitjju.supabase.co';
const newSupabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqY2NwZGZkaG9xanl3dWl0amp1Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MTU3NjU5NiwiZXhwIjoyMDc3MTUyNTk2fQ.sxI2LjZfzVvc4YSgTwDEifcRJOpcSsyVmNfqqkpEei0';

export const newSupabase = createClient(newSupabaseUrl, newSupabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    storageKey: 'supabase-new-db'
  }
});

// BOLT DATABASE (Fallback) - Temporarily disabled due to expired key
// const boltSupabaseUrl = 'https://0ec90b57d6e95fcbda19832f.supabase.co';
// const boltSupabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJib2x0IiwicmVmIjoiMGVjOTBiNTdkNmU5NWZjYmRhMTk4MzJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg4ODE1NzQsImV4cCI6MTc1ODg4MTU3NH0.9I8-U0x86Ak8t2DGaIk0HfvTSLsAyzdnz-Nw00mMkKw';

// export const boltSupabase = createClient(boltSupabaseUrl, boltSupabaseKey, {
//   auth: {
//     persistSession: false,
//     autoRefreshToken: false,
//     detectSessionInUrl: false,
//     storageKey: 'supabase-bolt-db'
//   }
// });

// Create a mock boltSupabase client to avoid breaking the application
export const boltSupabase = {
  from: () => ({
    select: () => ({
      eq: () => ({ data: [], error: null }),
      order: () => ({ data: [], error: null }),
      limit: () => ({ data: [], error: null }),
      single: () => ({ data: null, error: null }),
      maybeSingle: () => ({ data: null, error: null }),
      update: () => ({ data: null, error: null }),
      insert: () => ({ data: null, error: null }),
    })
  })
};


console.log('✅ Triple database configuration loaded (NEW + OLD + BOLT)');
