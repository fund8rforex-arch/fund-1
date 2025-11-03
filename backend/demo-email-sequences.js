/**
 * Demo Script for Email Sequence System
 * 
 * This script demonstrates the email sequence system by:
 * 1. Creating a test user enrollment
 * 2. Showing pending sends
 * 3. Processing the sends
 * 4. Showing the results
 * 
 * Usage: node demo-email-sequences.js
 * 
 * Note: This requires the migration to be applied first!
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { supabase } from './config/supabase.js';
import emailSequenceService from './services/emailSequenceService.js';

async function demo() {
  console.log('\n' + '='.repeat(80));
  console.log('🎬 EMAIL SEQUENCE SYSTEM DEMO');
  console.log('='.repeat(80) + '\n');

  try {
    // Check if tables exist
    console.log('Step 1: Verifying database setup...');
    const { data: sequences, error: seqError } = await supabase
      .from('email_sequences')
      .select('*');

    if (seqError) {
      console.error('❌ Database not ready. Please apply the migration first.');
      console.error('   See: APPLY_EMAIL_SEQUENCES_MIGRATION.md');
      process.exit(1);
    }

    console.log(`✅ Found ${sequences.length} sequences\n`);

    // Get a test user (or use a UUID from auth.users)
    console.log('Step 2: Finding a test user...');
    const { data: users, error: userError } = await supabase
      .from('user_profile')
      .select('user_id, email')
      .limit(1)
      .maybeSingle();

    let testUserId;
    let testEmail;

    if (users && users.user_id) {
      testUserId = users.user_id;
      testEmail = users.email;
      console.log(`✅ Using existing user: ${testEmail}\n`);
    } else {
      console.log('⚠️  No users found in database.');
      console.log('   For a full demo, you need at least one user in the system.');
      console.log('   Continuing with demo data only...\n');
    }

    // Show current active enrollments
    console.log('Step 3: Current active enrollments...');
    const { data: activeEnrollments } = await supabase
      .from('email_sequence_enrollments')
      .select(`
        id,
        current_step,
        status,
        next_send_at,
        email_sequences(name)
      `)
      .eq('status', 'active')
      .order('next_send_at', { ascending: true })
      .limit(10);

    if (activeEnrollments && activeEnrollments.length > 0) {
      console.log(`   Found ${activeEnrollments.length} active enrollment(s):`);
      activeEnrollments.forEach(e => {
        const nextSend = new Date(e.next_send_at);
        const isPast = nextSend <= new Date();
        console.log(`   - ${e.email_sequences.name}, step ${e.current_step}, next: ${nextSend.toLocaleString()} ${isPast ? '(DUE!)' : ''}`);
      });
    } else {
      console.log('   No active enrollments found.');
    }
    console.log('');

    // Check pending sends
    console.log('Step 4: Checking pending sends...');
    const { data: pendingSends } = await supabase.rpc('get_pending_email_sends');
    
    if (pendingSends && pendingSends.length > 0) {
      console.log(`   Found ${pendingSends.length} pending email(s):`);
      pendingSends.forEach(p => {
        console.log(`   - ${p.sequence_name} step ${p.step_number}: ${p.subject}`);
        console.log(`     To: ${p.email}`);
      });
      console.log('');

      // Ask if we should process them
      console.log('💡 To process these pending sends, run: npm run sequences\n');
    } else {
      console.log('   No pending sends at this time.\n');
    }

    // Show sequence statistics
    console.log('Step 5: Sequence statistics...');
    const { data: stats } = await supabase
      .from('email_sequence_enrollments')
      .select(`
        status,
        email_sequences(name)
      `);

    if (stats && stats.length > 0) {
      const statsBySequence = stats.reduce((acc, s) => {
        const seqName = s.email_sequences.name;
        if (!acc[seqName]) {
          acc[seqName] = { active: 0, completed: 0, cancelled: 0, total: 0 };
        }
        acc[seqName][s.status]++;
        acc[seqName].total++;
        return acc;
      }, {});

      console.log('   Enrollment statistics:');
      Object.entries(statsBySequence).forEach(([name, counts]) => {
        console.log(`   ${name}: ${counts.total} total (${counts.active} active, ${counts.completed} completed, ${counts.cancelled} cancelled)`);
      });
    } else {
      console.log('   No enrollments yet.');
    }
    console.log('');

    // Show sent emails
    console.log('Step 6: Recently sent emails...');
    const { data: sentEmails } = await supabase
      .from('email_sequence_logs')
      .select(`
        sent_at,
        email_to,
        subject,
        status
      `)
      .order('sent_at', { ascending: false })
      .limit(5);

    if (sentEmails && sentEmails.length > 0) {
      console.log(`   Last ${sentEmails.length} email(s):`);
      sentEmails.forEach(e => {
        const sentDate = new Date(e.sent_at).toLocaleString();
        console.log(`   - [${e.status}] ${e.subject}`);
        console.log(`     To: ${e.email_to} at ${sentDate}`);
      });
    } else {
      console.log('   No emails sent yet.');
    }
    console.log('');

    // Demo: How to manually enroll a user
    console.log('Step 7: Manual enrollment example...');
    if (testUserId) {
      console.log('   To manually enroll this user in a sequence:');
      console.log(`   await emailSequenceService.enrollUser('${testUserId}', 'welcome', { email: '${testEmail}' });`);
      console.log('');
      console.log('   Available sequences: welcome, during_challenge, post_failure, post_success, re_engagement');
    } else {
      console.log('   Example enrollment code:');
      console.log(`   await emailSequenceService.enrollUser('user-uuid', 'welcome', { email: 'user@example.com' });`);
    }
    console.log('');

    // Show next steps
    console.log('='.repeat(80));
    console.log('✅ DEMO COMPLETE');
    console.log('='.repeat(80));
    console.log('\n📋 Next Steps:\n');
    console.log('1. Users will be automatically enrolled when they:');
    console.log('   • Verify their email (welcome sequence)');
    console.log('   • Purchase a challenge (during_challenge sequence)');
    console.log('   • Complete/fail a challenge (post_success/post_failure)');
    console.log('   • Become inactive for 30+ days (re_engagement)');
    console.log('');
    console.log('2. Run the scheduler to process pending emails:');
    console.log('   npm run sequences');
    console.log('');
    console.log('3. Set up automated execution:');
    console.log('   • Add cron job (see backend/README.md)');
    console.log('   • Or use cloud scheduler (Render, Heroku, etc.)');
    console.log('');
    console.log('4. Monitor the system:');
    console.log('   • Check logs: tail -f logs/email-sequences.log');
    console.log('   • Query database (see EMAIL_SEQUENCES_IMPLEMENTATION.md)');
    console.log('   • Run this demo again: node demo-email-sequences.js\n');

  } catch (error) {
    console.error('\n❌ Demo failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

demo();
