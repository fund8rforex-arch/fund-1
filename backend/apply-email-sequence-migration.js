/**
 * Apply Email Sequence Migration
 * 
 * This script reads and executes the email sequence migration SQL
 * directly against the Supabase database.
 */

import { supabase } from './config/supabase.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function applyMigration() {
  console.log('\n' + '='.repeat(80));
  console.log('📧 APPLYING EMAIL SEQUENCE MIGRATION');
  console.log('='.repeat(80) + '\n');

  try {
    // Read the migration file
    const migrationPath = path.join(__dirname, '../supabase/migrations/20251104000000_add_email_sequence_system.sql');
    console.log('Reading migration file:', migrationPath);
    
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    console.log('✅ Migration file loaded');
    console.log(`   Size: ${sql.length} bytes\n`);

    // Split the SQL into individual statements
    // We need to execute them one by one since the JS client doesn't support multi-statement execution
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('/*') && !s.startsWith('--'))
      .filter(s => !s.match(/^SELECT\s+'[^']+'\s+as\s+result$/i)); // Skip the final SELECT statement

    console.log(`Found ${statements.length} SQL statements to execute\n`);

    let successCount = 0;
    let errorCount = 0;

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i] + ';';
      
      // Skip comments
      if (statement.trim().startsWith('/*') || statement.trim().startsWith('--')) {
        continue;
      }

      // Determine what kind of statement this is for logging
      let statementType = 'SQL';
      if (statement.includes('CREATE TABLE')) {
        statementType = 'CREATE TABLE';
      } else if (statement.includes('CREATE INDEX')) {
        statementType = 'CREATE INDEX';
      } else if (statement.includes('CREATE POLICY')) {
        statementType = 'CREATE POLICY';
      } else if (statement.includes('CREATE OR REPLACE FUNCTION')) {
        statementType = 'CREATE FUNCTION';
      } else if (statement.includes('INSERT INTO')) {
        statementType = 'INSERT';
      } else if (statement.includes('GRANT')) {
        statementType = 'GRANT';
      } else if (statement.includes('ALTER TABLE')) {
        statementType = 'ALTER TABLE';
      }

      process.stdout.write(`[${i + 1}/${statements.length}] Executing ${statementType}... `);

      try {
        // Use the service role client to execute raw SQL
        const { error } = await supabase.rpc('exec_sql', { sql: statement });
        
        if (error) {
          // If exec_sql RPC doesn't exist, we need to use a different approach
          if (error.message.includes('function public.exec_sql') || 
              error.message.includes('Could not find the function')) {
            console.log('⚠️');
            console.log('\n⚠️  The exec_sql RPC function is not available.');
            console.log('   Please run this migration manually in the Supabase SQL Editor:');
            console.log('   https://supabase.com/dashboard/project/_/sql\n');
            console.log('   Or copy the migration file content from:');
            console.log('   ' + migrationPath + '\n');
            process.exit(1);
          }
          
          // Check if error is about table/function already existing
          if (error.message.includes('already exists') || 
              error.message.includes('duplicate')) {
            console.log('✓ (already exists)');
            successCount++;
            continue;
          }
          
          throw error;
        }
        
        console.log('✓');
        successCount++;
      } catch (error) {
        console.log('✗');
        console.error(`   Error: ${error.message}\n`);
        errorCount++;
        
        // Don't stop on "already exists" errors
        if (error.message && (
          error.message.includes('already exists') ||
          error.message.includes('duplicate')
        )) {
          successCount++;
          errorCount--;
          continue;
        }
      }
    }

    console.log('\n' + '='.repeat(80));
    if (errorCount === 0) {
      console.log('✅ MIGRATION APPLIED SUCCESSFULLY');
      console.log(`   ${successCount} statements executed`);
    } else {
      console.log('⚠️  MIGRATION COMPLETED WITH ERRORS');
      console.log(`   ${successCount} successful, ${errorCount} failed`);
    }
    console.log('='.repeat(80) + '\n');

    // Verify tables were created
    console.log('Verifying tables...');
    const { data: sequences, error: seqError } = await supabase
      .from('email_sequences')
      .select('count')
      .limit(1);

    if (seqError) {
      console.log('❌ Verification failed - tables may not have been created');
      console.log('   Error:', seqError.message);
      console.log('\n⚠️  Please apply the migration manually in Supabase SQL Editor:');
      console.log('   1. Go to: https://supabase.com/dashboard/project/_/sql');
      console.log('   2. Copy content from: ' + migrationPath);
      console.log('   3. Execute the SQL\n');
      process.exit(1);
    } else {
      console.log('✅ Tables verified successfully!\n');
      console.log('You can now test the system with: node test-email-sequences.js\n');
    }

  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

applyMigration();
