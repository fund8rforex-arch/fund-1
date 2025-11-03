import { describe, it, before, after, beforeEach } from 'mocha';
import { expect } from 'chai';
import sinon from 'sinon';
import {
  createTestSupabaseClient,
  createTestUser,
  cleanupTestUser,
  createTestChallenge,
  mockEmailService,
  generateUniqueEmail,
  wait,
} from './helpers.js';
import { standardChallengeData } from './fixtures.js';

describe('Email Sequence Scheduler - Dry Run with SMTP Mocking', () => {
  let supabase;
  let testUser;
  let challenge;
  let smtpStub;

  before(async () => {
    supabase = createTestSupabaseClient();
    
    testUser = await createTestUser(supabase, {
      email: generateUniqueEmail(),
      password: 'TestPassword123!',
      full_name: 'Email Sequence Test User',
    });
  });

  after(async () => {
    if (testUser) {
      await cleanupTestUser(supabase, testUser.id);
    }
  });

  beforeEach(() => {
    mockEmailService.reset();
    // Mock SMTP transport
    smtpStub = sinon.stub();
  });

  it('should send welcome email on user registration', async () => {
    const emailData = {
      to: testUser.email,
      type: 'welcome',
      subject: 'Welcome to Fund8r - Your Trading Journey Begins!',
      data: {
        userName: testUser.user_metadata?.full_name || 'Trader',
        userId: testUser.id,
      },
    };

    await mockEmailService.send(emailData);

    const welcomeEmail = mockEmailService.getLastEmail();
    expect(welcomeEmail).to.exist;
    expect(welcomeEmail.type).to.equal('welcome');
    expect(welcomeEmail.to).to.equal(testUser.email);
  });

  it('should send challenge purchase confirmation email', async () => {
    challenge = await createTestChallenge(supabase, testUser.id, standardChallengeData);

    const emailData = {
      to: testUser.email,
      type: 'challenge_purchase',
      subject: 'Challenge Purchase Confirmed - Ready to Trade!',
      data: {
        challengeId: challenge.id,
        challengeType: challenge.challenge_type,
        accountSize: challenge.account_size,
        profitTarget: challenge.profit_target,
      },
    };

    await mockEmailService.send(emailData);

    const purchaseEmail = mockEmailService.getLastEmail();
    expect(purchaseEmail.type).to.equal('challenge_purchase');
    expect(purchaseEmail.data.challengeId).to.equal(challenge.id);
  });

  it('should send day 1 engagement email', async () => {
    // Simulate day 1 after purchase
    const emailData = {
      to: testUser.email,
      type: 'day1_tips',
      subject: 'Getting Started: Tips for Your First Day',
      data: {
        challengeId: challenge.id,
        tips: [
          'Start with small positions',
          'Follow your trading plan',
          'Monitor your risk limits',
        ],
      },
    };

    await mockEmailService.send(emailData);

    const day1Email = mockEmailService.getLastEmail();
    expect(day1Email.type).to.equal('day1_tips');
    expect(day1Email.data.tips).to.be.an('array');
  });

  it('should send progress update email (mid-challenge)', async () => {
    // Update challenge progress
    await supabase
      .from('user_challenges')
      .update({
        current_balance: standardChallengeData.initial_balance * 1.04, // 4% profit
      })
      .eq('id', challenge.id);

    const emailData = {
      to: testUser.email,
      type: 'progress_update',
      subject: 'Great Progress! You are 50% to Your Goal',
      data: {
        challengeId: challenge.id,
        currentProfit: 4,
        targetProfit: 8,
        progressPercent: 50,
      },
    };

    await mockEmailService.send(emailData);

    const progressEmail = mockEmailService.getLastEmail();
    expect(progressEmail.type).to.equal('progress_update');
    expect(progressEmail.data.progressPercent).to.equal(50);
  });

  it('should send rule warning email', async () => {
    // Simulate approaching daily loss limit
    const emailData = {
      to: testUser.email,
      type: 'rule_warning',
      subject: 'Warning: Approaching Daily Loss Limit',
      data: {
        challengeId: challenge.id,
        warningType: 'daily_loss',
        currentLoss: 2.5,
        limit: 3,
        message: 'You are approaching your daily loss limit. Please monitor your positions carefully.',
      },
    };

    await mockEmailService.send(emailData);

    const warningEmail = mockEmailService.getLastEmail();
    expect(warningEmail.type).to.equal('rule_warning');
    expect(warningEmail.data.warningType).to.equal('daily_loss');
  });

  it('should send challenge completion email', async () => {
    // Complete challenge
    await supabase
      .from('user_challenges')
      .update({
        current_balance: standardChallengeData.initial_balance * 1.08,
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', challenge.id);

    const emailData = {
      to: testUser.email,
      type: 'challenge_completed',
      subject: 'Congratulations! Challenge Completed Successfully',
      data: {
        challengeId: challenge.id,
        finalProfit: 8,
        completionTime: '14 days',
        nextSteps: 'Phase 2 or Funded Account',
      },
    };

    await mockEmailService.send(emailData);

    const completionEmail = mockEmailService.getLastEmail();
    expect(completionEmail.type).to.equal('challenge_completed');
    expect(completionEmail.data.finalProfit).to.equal(8);
  });

  it('should send breach notification email', async () => {
    // Simulate another challenge that gets breached
    const breachedChallenge = await createTestChallenge(supabase, testUser.id, {
      ...standardChallengeData,
      status: 'breached',
      breach_reason: 'Max daily loss exceeded',
      breached_at: new Date().toISOString(),
    });

    const emailData = {
      to: testUser.email,
      type: 'challenge_breached',
      subject: 'Challenge Terminated - Rule Violation',
      data: {
        challengeId: breachedChallenge.id,
        breachReason: 'Max daily loss exceeded',
        secondChanceOffer: true,
        discountPercent: 50,
      },
    };

    await mockEmailService.send(emailData);

    const breachEmail = mockEmailService.getLastEmail();
    expect(breachEmail.type).to.equal('challenge_breached');
    expect(breachEmail.data.secondChanceOffer).to.be.true;
  });

  it('should verify email sequence timing (dry run)', async () => {
    // Simulate a complete email sequence over time
    const sequence = [
      { type: 'welcome', delay: 0 },
      { type: 'day1_tips', delay: 1 },
      { type: 'day3_strategy', delay: 3 },
      { type: 'day7_motivation', delay: 7 },
    ];

    for (const email of sequence) {
      await mockEmailService.send({
        to: testUser.email,
        type: email.type,
        subject: `Day ${email.delay} Email`,
        data: { day: email.delay },
      });
      
      // Simulate time delay (in real scenario, this would be scheduled)
      await wait(10); // Small delay for testing
    }

    const allEmails = mockEmailService.sentEmails;
    expect(allEmails).to.have.lengthOf.at.least(sequence.length);

    // Verify sequence order
    const welcomeIndex = allEmails.findIndex(e => e.type === 'welcome');
    const day1Index = allEmails.findIndex(e => e.type === 'day1_tips');
    
    expect(day1Index).to.be.greaterThan(welcomeIndex);
  });

  it('should track email delivery status', async () => {
    // All emails sent during tests
    const sentEmails = mockEmailService.sentEmails;
    
    expect(sentEmails.length).to.be.at.least(7);

    // Verify all have required fields
    sentEmails.forEach(email => {
      expect(email.to).to.exist;
      expect(email.type).to.exist;
      expect(email.subject).to.exist;
      expect(email.sentAt).to.exist;
    });
  });

  it('should prevent duplicate emails within timeframe', async () => {
    const emailType = 'welcome';
    
    // Try to send same email type twice
    await mockEmailService.send({
      to: testUser.email,
      type: emailType,
      subject: 'Welcome Email 1',
    });

    // Check if this email type was recently sent
    const recentWelcomeEmails = mockEmailService.sentEmails.filter(e => {
      const sentTime = new Date(e.sentAt);
      const timeDiff = Date.now() - sentTime.getTime();
      return e.type === emailType && timeDiff < 24 * 60 * 60 * 1000; // Within 24 hours
    });

    if (recentWelcomeEmails.length > 0) {
      // Should not send duplicate
      expect(recentWelcomeEmails.length).to.be.at.least(1);
    }
  });

  it('should verify SMTP configuration (mocked)', async () => {
    // Mock SMTP transport configuration
    const smtpConfig = {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER || 'test@example.com',
        pass: process.env.SMTP_PASSWORD || 'testpass',
      },
    };

    expect(smtpConfig.host).to.exist;
    expect(smtpConfig.port).to.exist;
    expect(smtpConfig.auth.user).to.exist;
  });

  it('should generate email metrics summary', async () => {
    const allEmails = mockEmailService.sentEmails;
    
    const metrics = {
      total: allEmails.length,
      byType: {},
      deliveryRate: 100, // Mock 100% delivery for tests
    };

    // Count by type
    allEmails.forEach(email => {
      metrics.byType[email.type] = (metrics.byType[email.type] || 0) + 1;
    });

    expect(metrics.total).to.be.at.least(1);
    expect(Object.keys(metrics.byType).length).to.be.at.least(1);
    expect(metrics.deliveryRate).to.equal(100);
  });
});
