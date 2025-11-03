#!/usr/bin/env node

/**
 * Email Sequence Scheduler
 * 
 * This script should be run periodically (e.g., every 15 minutes via cron) to:
 * 1. Process pending email sends
 * 2. Check for inactive users and enroll them in re-engagement sequence
 * 
 * Usage:
 *   node backend/scripts/run-email-sequences.js
 * 
 * Cron example (runs every 15 minutes):
 *   (asterisk)/15 (asterisk) (asterisk) (asterisk) (asterisk) cd /path/to/project && node backend/scripts/run-email-sequences.js >> logs/email-sequences.log 2>&1
 * 
 * Replace (asterisk) with the actual asterisk character in your cron configuration.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from backend directory
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import email sequence service
import emailSequenceService from '../services/emailSequenceService.js';

async function main() {
  console.log('\n' + '='.repeat(80));
  console.log('📧 EMAIL SEQUENCE SCHEDULER - ' + new Date().toISOString());
  console.log('='.repeat(80) + '\n');

  try {
    // Process pending email sends
    console.log('📬 Step 1: Processing pending email sends...');
    const sendResults = await emailSequenceService.processPendingSends();
    
    console.log('\n' + '-'.repeat(80) + '\n');
    
    // Check for inactive users (only run this once per day to avoid spam)
    // We'll check the hour - if it's 10 AM (or the first run of the day), do the check
    const currentHour = new Date().getHours();
    if (currentHour === 10) {
      console.log('🔍 Step 2: Checking for inactive users...');
      await emailSequenceService.checkInactiveUsers();
    } else {
      console.log('⏭️  Step 2: Skipping inactive user check (only runs at 10 AM)');
    }

    console.log('\n' + '='.repeat(80));
    console.log('✅ EMAIL SEQUENCE SCHEDULER COMPLETED SUCCESSFULLY');
    console.log('   Sent: ' + sendResults.sent);
    console.log('   Failed: ' + sendResults.failed);
    console.log('   Skipped: ' + sendResults.skipped);
    console.log('='.repeat(80) + '\n');

    process.exit(0);
  } catch (error) {
    console.error('\n' + '='.repeat(80));
    console.error('❌ ERROR IN EMAIL SEQUENCE SCHEDULER');
    console.error('='.repeat(80));
    console.error(error);
    console.error('\n');
    process.exit(1);
  }
}

// Run the scheduler
main();
