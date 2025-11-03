import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '.env') });

// Import EmailService class AFTER env is loaded
const { default: EmailService } = await import('./services/emailService.js');

// Create a new instance to pick up env variables
const emailService = new EmailService();

// Fixture data for testing templates
const fixtureData = {
  welcome: {
    'day-1': {
      firstName: 'John',
      challengeType: 'Classic 2-Step Challenge',
      accountSize: '10,000',
      profitSplit: '80',
      headerTitle: 'WELCOME TO FUND8R',
      headerSubtitle: 'Your Trading Journey Begins',
      ctaText: 'Launch Dashboard',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-3': {
      firstName: 'John',
      headerTitle: 'PRO TRADING TIPS',
      headerSubtitle: 'Day 3 - Essential Strategies',
      ctaText: 'View Dashboard',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-5': {
      firstName: 'John',
      headerTitle: 'TRADING PSYCHOLOGY',
      headerSubtitle: 'Day 5 - Master Your Mind',
      ctaText: 'Continue Learning',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-7': {
      firstName: 'John',
      hasStartedTrading: true,
      tradeCount: 12,
      currentPnL: '+$450',
      winRate: 65,
      daysActive: 5,
      isOnTrack: true,
      headerTitle: 'WEEK 1 COMPLETE',
      headerSubtitle: 'Day 7 - Progress Report',
      ctaText: 'View Full Stats',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-10': {
      firstName: 'John',
      hasStartedTrading: true,
      tradeCount: 18,
      progressPercent: 45,
      headerTitle: '10 DAYS STRONG',
      headerSubtitle: 'You\'re Crushing It!',
      ctaText: 'Check Your Progress',
      ctaUrl: 'https://fund8r.com/dashboard'
    }
  },
  'during-challenge': {
    'day-1': {
      firstName: 'Sarah',
      challengeType: 'Classic 2-Step Challenge',
      accountSize: '25,000',
      profitTarget: '8',
      maxDrawdown: '6',
      profitSplit: '80',
      headerTitle: 'CHALLENGE STARTED',
      headerSubtitle: 'Let\'s Do This!',
      ctaText: 'View Challenge Rules',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-7': {
      firstName: 'Sarah',
      currentPnL: '+$1,200',
      progressPercent: 60,
      tradeCount: 15,
      winRate: 73,
      isProfitable: true,
      isAheadOfPace: true,
      headerTitle: 'WEEK 1 COMPLETE',
      headerSubtitle: 'Outstanding Performance!',
      ctaText: 'View Detailed Stats',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-14': {
      firstName: 'Sarah',
      currentPnL: '+$1,850',
      remainingToTarget: '$150',
      tradeCount: 28,
      bestDay: '+$320',
      consistencyScore: 8,
      riskManagementScore: 9,
      winRate: 71,
      avgWinLossRatio: '2.1',
      headerTitle: 'HALFWAY THERE',
      headerSubtitle: 'Day 14 - Progress Analysis',
      ctaText: 'View Analytics',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-21': {
      firstName: 'Sarah',
      progressPercent: 92,
      remainingToTarget: '$160',
      winRate: 68,
      daysActive: 18,
      isCloseToTarget: true,
      headerTitle: '3 WEEKS STRONG',
      headerSubtitle: 'Final Stretch!',
      ctaText: 'Finish Strong',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-28': {
      firstName: 'Sarah',
      currentPnL: '+$2,150',
      progressPercent: 107,
      tradeCount: 45,
      winRate: 69,
      hasPassed: true,
      isProfitable: true,
      profitSplit: '80',
      headerTitle: 'CHALLENGE COMPLETE',
      headerSubtitle: 'Congratulations!',
      ctaText: 'Claim Your Funding',
      ctaUrl: 'https://fund8r.com/dashboard'
    }
  },
  'post-failure': {
    'immediate': {
      firstName: 'Mike',
      breachReason: 'Max Drawdown Exceeded',
      finalPnL: '-$650',
      tradeCount: 23,
      discountPercent: '20',
      headerTitle: 'WE UNDERSTAND',
      headerSubtitle: 'Every Champion Has a Comeback',
      ctaText: 'Start Your Comeback',
      ctaUrl: 'https://fund8r.com/challenges'
    },
    'day-3': {
      firstName: 'Mike',
      discountPercent: '20',
      daysRemaining: 4,
      headerTitle: 'LEARN & GROW',
      headerSubtitle: 'Day 3 - Reflection Time',
      ctaText: 'View Comeback Offers',
      ctaUrl: 'https://fund8r.com/challenges'
    },
    'day-7': {
      firstName: 'Mike',
      discountPercent: '20',
      daysRemaining: 7,
      headerTitle: 'COMEBACK TIME',
      headerSubtitle: 'Success Stories Inside',
      ctaText: 'Start Your Redemption',
      ctaUrl: 'https://fund8r.com/challenges'
    },
    'day-14': {
      firstName: 'Mike',
      discountPercent: '20',
      daysRemaining: 3,
      headerTitle: 'FINAL NOTICE',
      headerSubtitle: 'Don\'t Miss This Opportunity',
      ctaText: 'Claim Your Discount',
      ctaUrl: 'https://fund8r.com/challenges'
    }
  },
  'post-success': {
    'immediate': {
      firstName: 'Emma',
      fundedAmount: '50,000',
      profitSplit: '80',
      daysToPass: 23,
      winRate: 72,
      keepAmount: '8,000',
      headerTitle: 'CONGRATULATIONS',
      headerSubtitle: 'You\'re Now a Funded Trader!',
      ctaText: 'View Funding Agreement',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'weekly': {
      firstName: 'Emma',
      weeklyPnL: '+$850',
      yourShare: '680',
      weeklyTrades: 8,
      winRate: 75,
      isProfitable: true,
      daysUntilPayout: 7,
      headerTitle: 'WEEKLY UPDATE',
      headerSubtitle: 'Great Week!',
      ctaText: 'View Full Report',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'monthly': {
      firstName: 'Emma',
      monthlyPnL: '+$3,200',
      yourEarnings: '2,560',
      totalTrades: 32,
      winRate: 71,
      bestDay: '+$420',
      avgDailyPnL: '+$160',
      isProfitable: true,
      canRequestPayout: true,
      headerTitle: 'MONTHLY REPORT',
      headerSubtitle: 'Celebrating Your Success',
      ctaText: 'Request Payout',
      ctaUrl: 'https://fund8r.com/dashboard/payouts'
    }
  },
  're-engagement': {
    'day-30': {
      firstName: 'Alex',
      headerTitle: 'WE MISS YOU',
      headerSubtitle: 'Come Back and Finish Strong',
      ctaText: 'Return to Trading',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-60': {
      firstName: 'Alex',
      recentPassCount: 150,
      discountPercent: '15',
      headerTitle: 'LET\'S TALK',
      headerSubtitle: 'What\'s Holding You Back?',
      ctaText: 'Explore Options',
      ctaUrl: 'https://fund8r.com/dashboard'
    },
    'day-90': {
      firstName: 'Alex',
      hasActiveChallenge: false,
      discountPercent: '25',
      headerTitle: 'FINAL MESSAGE',
      headerSubtitle: 'Your Last Chance',
      ctaText: 'Take Action Now',
      ctaUrl: 'https://fund8r.com/challenges'
    }
  }
};

// Preview mode: generate HTML files
async function previewMode() {
  console.log('📧 Generating HTML previews for all sequence emails...\n');
  
  const previewDir = path.join(__dirname, 'email-previews');
  if (!fs.existsSync(previewDir)) {
    fs.mkdirSync(previewDir, { recursive: true });
  }

  let generatedCount = 0;

  for (const [sequenceName, steps] of Object.entries(fixtureData)) {
    const sequenceDir = path.join(previewDir, sequenceName);
    if (!fs.existsSync(sequenceDir)) {
      fs.mkdirSync(sequenceDir, { recursive: true });
    }

    for (const [step, data] of Object.entries(steps)) {
      try {
        const html = emailService.renderSequenceTemplate(sequenceName, step, data);
        const filename = `${step}.html`;
        const filepath = path.join(sequenceDir, filename);
        
        fs.writeFileSync(filepath, html);
        console.log(`✅ Generated: ${sequenceName}/${step}.html`);
        generatedCount++;
      } catch (error) {
        console.error(`❌ Error generating ${sequenceName}/${step}:`, error.message);
      }
    }
  }

  console.log(`\n✅ Generated ${generatedCount} preview files in ${previewDir}`);
  console.log(`\nOpen these files in your browser to preview the emails!`);
}

// Send test email mode
async function sendTestEmail(email, sequenceName, step) {
  console.log(`📧 Sending test email: ${sequenceName}/${step} to ${email}...\n`);

  if (!fixtureData[sequenceName] || !fixtureData[sequenceName][step]) {
    console.error(`❌ Invalid sequence or step: ${sequenceName}/${step}`);
    console.log('\nAvailable sequences:');
    for (const seq of Object.keys(fixtureData)) {
      console.log(`  - ${seq}: ${Object.keys(fixtureData[seq]).join(', ')}`);
    }
    return;
  }

  try {
    const data = fixtureData[sequenceName][step];
    await emailService.sendSequenceEmail(email, sequenceName, step, data);
    console.log(`\n✅ Test email sent successfully!`);
  } catch (error) {
    console.error(`\n❌ Error sending test email:`, error.message);
  }
}

// List all available sequences
function listSequences() {
  console.log('📋 Available Email Sequences:\n');
  
  for (const [sequenceName, steps] of Object.entries(fixtureData)) {
    console.log(`📁 ${sequenceName}:`);
    for (const step of Object.keys(steps)) {
      const subject = emailService.getDefaultSubject(sequenceName, step);
      console.log(`   - ${step}: "${subject}"`);
    }
    console.log('');
  }
}

// Main execution
const args = process.argv.slice(2);
const mode = args[0];

if (mode === 'preview') {
  await previewMode();
} else if (mode === 'send') {
  const email = args[1];
  const sequenceName = args[2];
  const step = args[3];
  
  if (!email || !sequenceName || !step) {
    console.error('Usage: node TestSequenceEmails.js send <email> <sequence> <step>');
    console.log('\nExample: node TestSequenceEmails.js send test@example.com welcome day-1\n');
    listSequences();
  } else {
    await sendTestEmail(email, sequenceName, step);
  }
} else if (mode === 'list') {
  listSequences();
} else {
  console.log('📧 Email Sequence Testing Utility\n');
  console.log('Usage:');
  console.log('  node TestSequenceEmails.js preview              - Generate HTML previews');
  console.log('  node TestSequenceEmails.js list                 - List all sequences');
  console.log('  node TestSequenceEmails.js send <email> <seq> <step> - Send test email\n');
  console.log('Examples:');
  console.log('  node TestSequenceEmails.js preview');
  console.log('  node TestSequenceEmails.js list');
  console.log('  node TestSequenceEmails.js send test@example.com welcome day-1\n');
}
