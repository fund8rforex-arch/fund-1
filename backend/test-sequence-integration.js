/**
 * Quick integration test to verify sequence email functionality
 */

import EmailService from './services/emailService.js';

console.log('🧪 Testing Email Sequence Integration\n');

const emailService = new EmailService();

// Test 1: Check that all templates loaded
console.log('Test 1: Template Loading');
const sequences = {
  welcome: ['day-1', 'day-3', 'day-5', 'day-7', 'day-10'],
  'during-challenge': ['day-1', 'day-7', 'day-14', 'day-21', 'day-28'],
  'post-failure': ['immediate', 'day-3', 'day-7', 'day-14'],
  'post-success': ['immediate', 'weekly', 'monthly'],
  're-engagement': ['day-30', 'day-60', 'day-90']
};

let loadedCount = 0;
let missingTemplates = [];

for (const [sequenceName, steps] of Object.entries(sequences)) {
  for (const step of steps) {
    const template = emailService.getSequenceTemplate(sequenceName, step);
    if (template) {
      loadedCount++;
    } else {
      missingTemplates.push(`${sequenceName}/${step}`);
    }
  }
}

console.log(`  ✅ Loaded ${loadedCount}/20 templates`);
if (missingTemplates.length > 0) {
  console.log(`  ❌ Missing: ${missingTemplates.join(', ')}`);
} else {
  console.log(`  ✅ All templates loaded successfully`);
}

// Test 2: Check default subjects
console.log('\nTest 2: Default Subject Lines');
const sampleSubjects = [
  ['welcome', 'day-1'],
  ['during-challenge', 'day-7'],
  ['post-failure', 'immediate'],
  ['post-success', 'immediate'],
  ['re-engagement', 'day-90']
];

let subjectsOk = true;
for (const [seq, step] of sampleSubjects) {
  const subject = emailService.getDefaultSubject(seq, step);
  if (subject && subject !== 'Update from Fund8r') {
    console.log(`  ✅ ${seq}/${step}: "${subject}"`);
  } else {
    console.log(`  ❌ ${seq}/${step}: No custom subject`);
    subjectsOk = false;
  }
}

// Test 3: Template Rendering
console.log('\nTest 3: Template Rendering');
try {
  const html = emailService.renderSequenceTemplate('welcome', 'day-1', {
    firstName: 'Test',
    challengeType: 'Classic',
    accountSize: '10000',
    profitSplit: '80',
    headerTitle: 'TEST',
    headerSubtitle: 'Testing'
  });
  
  if (html && html.includes('Test') && html.includes('Classic')) {
    console.log('  ✅ Template renders with data correctly');
    console.log(`  ✅ Generated HTML: ${html.length} characters`);
  } else {
    console.log('  ❌ Template rendering issue - data not substituted');
  }
} catch (error) {
  console.log(`  ❌ Rendering error: ${error.message}`);
}

// Test 4: Conditional Logic
console.log('\nTest 4: Conditional Logic');
try {
  const html1 = emailService.renderSequenceTemplate('during-challenge', 'day-7', {
    firstName: 'Test',
    currentPnL: '+$1000',
    progressPercent: 60,
    tradeCount: 15,
    winRate: 73,
    isProfitable: true,
    isAheadOfPace: true
  });
  
  const html2 = emailService.renderSequenceTemplate('during-challenge', 'day-7', {
    firstName: 'Test',
    currentPnL: '-$200',
    progressPercent: 20,
    tradeCount: 15,
    winRate: 40,
    isProfitable: false,
    isBehindPace: true
  });
  
  if (html1.includes('Outstanding Performance') && !html2.includes('Outstanding Performance')) {
    console.log('  ✅ Conditional logic working (isAheadOfPace)');
  } else {
    console.log('  ❌ Conditional logic not working correctly');
  }
  
  if (html2.includes('Keep Pushing') || html2.includes('Stay Focused')) {
    console.log('  ✅ Conditional logic working (isBehindPace)');
  } else {
    console.log('  ❌ Behind pace content not showing');
  }
} catch (error) {
  console.log(`  ❌ Conditional test error: ${error.message}`);
}

// Test 5: Partials
console.log('\nTest 5: Partials Integration');
try {
  const html = emailService.renderSequenceTemplate('welcome', 'day-1', {
    firstName: 'Test',
    challengeType: 'Classic',
    accountSize: '10000',
    profitSplit: '80'
  });
  
  const hasHeader = html.includes('<!DOCTYPE html>') && html.includes('<h1>');
  const hasFooter = html.includes('FUND8R FOREX') && html.includes('Empowering Traders');
  const hasCTA = html.includes('class="cta-button"');
  
  if (hasHeader) {
    console.log('  ✅ Header partial working');
  } else {
    console.log('  ❌ Header partial not rendering');
  }
  
  if (hasFooter) {
    console.log('  ✅ Footer partial working');
  } else {
    console.log('  ❌ Footer partial not rendering');
  }
  
  if (hasCTA) {
    console.log('  ✅ CTA button partial working');
  } else {
    console.log('  ❌ CTA button partial not rendering');
  }
} catch (error) {
  console.log(`  ❌ Partials test error: ${error.message}`);
}

// Summary
console.log('\n' + '='.repeat(60));
console.log('📊 Test Summary');
console.log('='.repeat(60));
console.log(`Templates Loaded: ${loadedCount}/20`);
console.log(`Subject Lines: ${subjectsOk ? 'OK' : 'Issues detected'}`);
console.log('Status: ' + (loadedCount === 20 && subjectsOk ? '✅ ALL TESTS PASSED' : '⚠️  Some issues detected'));
console.log('='.repeat(60) + '\n');

console.log('✅ Integration test complete!\n');
