#!/usr/bin/env node

/**
 * Seed Local Database Script
 * 
 * This script provisions Supabase with sample data covering all new features:
 * - Mini challenges
 * - Second chance offers
 * - Subscriptions
 * - Exit intent offers
 * - Email logs
 * - Notifications
 * 
 * Usage: node scripts/seed-local.js [--reset]
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Test users
const testUsers = [
  {
    email: 'testuser1@fund8r.com',
    password: 'TestPassword123!',
    full_name: 'Test User One',
    role: 'user',
  },
  {
    email: 'testuser2@fund8r.com',
    password: 'TestPassword123!',
    full_name: 'Test User Two',
    role: 'user',
  },
  {
    email: 'admin@fund8r.com',
    password: 'AdminPassword123!',
    full_name: 'Admin User',
    role: 'admin',
  },
];

// Challenge types
const challengeTypes = [
  {
    type_name: 'mini',
    challenge_code: 'MINI_1K',
    challenge_name: 'Mini Challenge',
    display_name: 'Mini Challenge',
    description: 'Small challenge to test your skills',
    phase_count: 1,
    is_active: true,
    profit_split: 80.00,
    max_daily_loss: 3.00,
    max_total_loss: 6.00,
    min_trading_days: 0,
    time_limit_days: 30,
    recommended: false,
    icon: 'Zap',
    phase1_profit_target: 8.00,
    phase2_profit_target: null,
  },
  {
    type_name: 'standard',
    challenge_code: 'STANDARD_5K',
    challenge_name: 'Standard Challenge',
    display_name: 'Standard Challenge',
    description: 'Traditional two-phase evaluation',
    phase_count: 2,
    is_active: true,
    profit_split: 80.00,
    max_daily_loss: 5.00,
    max_total_loss: 10.00,
    min_trading_days: 4,
    time_limit_days: null,
    recommended: true,
    icon: 'Target',
    phase1_profit_target: 8.00,
    phase2_profit_target: 5.00,
  },
];

async function createTestUsers() {
  console.log('📝 Creating test users...');
  
  const createdUsers = [];
  
  for (const userData of testUsers) {
    try {
      // Check if user exists
      const { data: existingUser } = await supabase.auth.admin.listUsers();
      const userExists = existingUser.users.find(u => u.email === userData.email);
      
      if (userExists) {
        console.log(`  ℹ️  User ${userData.email} already exists, skipping...`);
        createdUsers.push(userExists);
        continue;
      }
      
      const { data, error } = await supabase.auth.admin.createUser({
        email: userData.email,
        password: userData.password,
        email_confirm: true,
        user_metadata: {
          full_name: userData.full_name,
          role: userData.role,
        },
      });
      
      if (error) throw error;
      
      console.log(`  ✅ Created user: ${userData.email}`);
      createdUsers.push(data.user);
    } catch (error) {
      console.error(`  ❌ Error creating user ${userData.email}:`, error.message);
    }
  }
  
  return createdUsers;
}

async function seedChallengeTypes() {
  console.log('📝 Seeding challenge types...');
  
  const { data, error } = await supabase
    .from('challenge_types')
    .upsert(challengeTypes, { onConflict: 'challenge_code' });
  
  if (error) {
    console.error('  ❌ Error seeding challenge types:', error.message);
  } else {
    console.log(`  ✅ Seeded ${challengeTypes.length} challenge types`);
  }
}

async function seedMiniChallenges(users) {
  console.log('📝 Creating mini challenges...');
  
  const miniChallenges = users.slice(0, 2).map((user, index) => ({
    user_id: user.id,
    challenge_type: 'mini',
    account_size: 1000,
    initial_balance: 1000,
    current_balance: index === 0 ? 1080 : 1040, // First completed, second in progress
    profit_target: 8,
    max_daily_loss: 3,
    max_total_loss: 6,
    phase: 1,
    status: index === 0 ? 'completed' : 'active',
    completed_at: index === 0 ? new Date().toISOString() : null,
  }));
  
  const { data, error } = await supabase
    .from('user_challenges')
    .upsert(miniChallenges);
  
  if (error) {
    console.error('  ❌ Error creating mini challenges:', error.message);
  } else {
    console.log(`  ✅ Created ${miniChallenges.length} mini challenges`);
  }
  
  return data;
}

async function seedStandardChallenges(users) {
  console.log('📝 Creating standard challenges...');
  
  const standardChallenges = [
    {
      user_id: users[0].id,
      challenge_type: 'standard',
      account_size: 5000,
      initial_balance: 5000,
      current_balance: 5200,
      profit_target: 8,
      max_daily_loss: 5,
      max_total_loss: 10,
      phase: 1,
      status: 'active',
    },
    {
      user_id: users[1].id,
      challenge_type: 'standard',
      account_size: 5000,
      initial_balance: 5000,
      current_balance: 4600,
      profit_target: 8,
      max_daily_loss: 5,
      max_total_loss: 10,
      phase: 1,
      status: 'breached',
      breach_reason: 'Max daily loss exceeded',
      breached_at: new Date().toISOString(),
    },
  ];
  
  const { data, error } = await supabase
    .from('user_challenges')
    .upsert(standardChallenges);
  
  if (error) {
    console.error('  ❌ Error creating standard challenges:', error.message);
  } else {
    console.log(`  ✅ Created ${standardChallenges.length} standard challenges`);
  }
  
  return data;
}

async function seedSecondChanceOffers(users) {
  console.log('📝 Creating second chance offers...');
  
  const offers = [
    {
      user_id: users[1].id, // User with breached challenge
      transaction_type: 'CHALLENGE_PURCHASE',
      amount: 24.5,
      currency: 'USD',
      payment_method: 'stripe',
      payment_status: 'pending',
      discount_code: 'SECOND_CHANCE_50',
      discount_percentage: 50,
      discount_amount: 24.5,
      notes: 'Second chance offer after breach',
    },
  ];
  
  const { data, error } = await supabase
    .from('transactions')
    .upsert(offers);
  
  if (error) {
    console.error('  ❌ Error creating second chance offers:', error.message);
  } else {
    console.log(`  ✅ Created ${offers.length} second chance offers`);
  }
}

async function seedSubscriptions(users) {
  console.log('📝 Creating subscriptions...');
  
  const subscriptions = [
    {
      user_id: users[0].id,
      transaction_type: 'SUBSCRIPTION',
      amount: 99,
      currency: 'USD',
      payment_method: 'stripe',
      payment_status: 'completed',
      notes: 'Monthly subscription with 3 retry credits',
      completed_at: new Date().toISOString(),
    },
  ];
  
  const { data, error } = await supabase
    .from('transactions')
    .upsert(subscriptions);
  
  if (error) {
    console.error('  ❌ Error creating subscriptions:', error.message);
  } else {
    console.log(`  ✅ Created ${subscriptions.length} subscriptions`);
  }
  
  // Update user profile with subscription data
  const { error: profileError } = await supabase
    .from('user_profile')
    .upsert({
      id: users[0].id,
      subscription_status: 'active',
      subscription_plan: 'monthly',
      subscription_retry_credits: 3,
      subscription_start_date: new Date().toISOString(),
      subscription_end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
  
  if (profileError) {
    console.error('  ⚠️  Error updating user profile with subscription:', profileError.message);
  }
}

async function seedExitIntentOffers(users) {
  console.log('📝 Creating exit intent offers...');
  
  const offers = [
    {
      user_id: users[1].id,
      transaction_type: 'CHALLENGE_PURCHASE',
      amount: 39.2,
      currency: 'USD',
      payment_method: 'stripe',
      payment_status: 'pending',
      discount_code: 'EXIT_INTENT_20',
      discount_percentage: 20,
      discount_amount: 9.8,
      notes: 'Exit intent offer - 24 hour special',
    },
  ];
  
  const { data, error } = await supabase
    .from('transactions')
    .upsert(offers);
  
  if (error) {
    console.error('  ❌ Error creating exit intent offers:', error.message);
  } else {
    console.log(`  ✅ Created ${offers.length} exit intent offers`);
  }
}

async function seedNotifications(users) {
  console.log('📝 Creating notifications...');
  
  const notifications = [
    {
      user_id: users[0].id,
      type: 'success',
      title: 'Mini Challenge Completed!',
      message: 'Congratulations! You completed your mini challenge.',
      read: false,
    },
    {
      user_id: users[0].id,
      type: 'info',
      title: 'Subscription Active',
      message: 'Your monthly subscription is now active with 3 retry credits.',
      read: false,
    },
    {
      user_id: users[1].id,
      type: 'warning',
      title: 'Challenge Breached',
      message: 'Your challenge was terminated due to rule violation.',
      read: false,
    },
    {
      user_id: users[1].id,
      type: 'info',
      title: 'Second Chance Offer Available',
      message: 'Get 50% off your next challenge - limited time offer!',
      read: false,
    },
  ];
  
  const { data, error } = await supabase
    .from('notifications')
    .upsert(notifications);
  
  if (error) {
    console.error('  ❌ Error creating notifications:', error.message);
  } else {
    console.log(`  ✅ Created ${notifications.length} notifications`);
  }
}

async function resetDatabase() {
  console.log('🔄 Resetting database (deleting test data)...');
  
  try {
    // Delete in correct order to respect foreign keys
    await supabase.from('notifications').delete().like('user_id', '%');
    console.log('  ✅ Cleared notifications');
    
    await supabase.from('transactions').delete().like('user_id', '%');
    console.log('  ✅ Cleared transactions');
    
    await supabase.from('user_challenges').delete().like('user_id', '%');
    console.log('  ✅ Cleared user challenges');
    
    // Delete test users
    const { data: users } = await supabase.auth.admin.listUsers();
    const testEmails = testUsers.map(u => u.email);
    
    for (const user of users.users) {
      if (testEmails.includes(user.email)) {
        await supabase.from('user_profile').delete().eq('id', user.id);
        await supabase.auth.admin.deleteUser(user.id);
      }
    }
    console.log('  ✅ Cleared test users');
  } catch (error) {
    console.error('  ⚠️  Error during reset:', error.message);
  }
}

async function main() {
  console.log('🌱 Starting database seed...\n');
  
  const args = process.argv.slice(2);
  const shouldReset = args.includes('--reset');
  
  if (shouldReset) {
    await resetDatabase();
    console.log('');
  }
  
  try {
    // Seed challenge types first
    await seedChallengeTypes();
    console.log('');
    
    // Create test users
    const users = await createTestUsers();
    if (users.length === 0) {
      console.error('❌ No users created, exiting...');
      process.exit(1);
    }
    console.log('');
    
    // Seed challenges
    await seedMiniChallenges(users);
    console.log('');
    
    await seedStandardChallenges(users);
    console.log('');
    
    // Seed offers and subscriptions
    await seedSecondChanceOffers(users);
    console.log('');
    
    await seedSubscriptions(users);
    console.log('');
    
    await seedExitIntentOffers(users);
    console.log('');
    
    // Seed notifications
    await seedNotifications(users);
    console.log('');
    
    console.log('✅ Database seeding completed successfully!\n');
    console.log('📋 Test Credentials:');
    console.log('   User 1: testuser1@fund8r.com / TestPassword123!');
    console.log('   User 2: testuser2@fund8r.com / TestPassword123!');
    console.log('   Admin:  admin@fund8r.com / AdminPassword123!\n');
    
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    process.exit(1);
  }
}

main();
