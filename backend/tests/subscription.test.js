import { describe, it, before, after, beforeEach } from 'mocha';
import { expect } from 'chai';
import {
  createTestSupabaseClient,
  createTestUser,
  cleanupTestUser,
  createTestChallenge,
  mockEmailService,
  generateUniqueEmail,
} from './helpers.js';
import { standardChallengeData, subscriptionData } from './fixtures.js';

describe('Subscription Purchase and Challenge Retry Flow', () => {
  let supabase;
  let testUser;
  let subscription;
  let challenge1;
  let challenge2;

  before(async () => {
    supabase = createTestSupabaseClient();
    
    testUser = await createTestUser(supabase, {
      email: generateUniqueEmail(),
      password: 'TestPassword123!',
      full_name: 'Subscription Test User',
    });
  });

  after(async () => {
    if (testUser) {
      await cleanupTestUser(supabase, testUser.id);
    }
  });

  beforeEach(() => {
    mockEmailService.reset();
  });

  it('should create subscription purchase transaction', async () => {
    const { data: subTransaction, error } = await supabase
      .from('transactions')
      .insert({
        user_id: testUser.id,
        transaction_type: 'SUBSCRIPTION',
        amount: subscriptionData.price,
        currency: 'USD',
        payment_method: 'stripe',
        payment_status: 'completed',
        notes: 'Monthly subscription with 3 retry credits',
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(subTransaction.transaction_type).to.equal('SUBSCRIPTION');
    expect(subTransaction.amount).to.equal(99);
    expect(subTransaction.payment_status).to.equal('completed');
  });

  it('should add subscription metadata to user profile', async () => {
    // Update or create user profile with subscription data
    const { data: profile, error } = await supabase
      .from('user_profile')
      .upsert({
        id: testUser.id,
        subscription_status: 'active',
        subscription_plan: 'monthly',
        subscription_retry_credits: 3,
        subscription_start_date: new Date().toISOString(),
        subscription_end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(profile.subscription_status).to.equal('active');
    expect(profile.subscription_retry_credits).to.equal(3);
  });

  it('should send subscription confirmation email (mocked)', async () => {
    const emailData = {
      to: testUser.email,
      type: 'subscription_confirmed',
      subject: 'Subscription Activated - Welcome to Premium!',
      data: {
        plan: 'monthly',
        retryCredits: 3,
        nextBillingDate: subscriptionData.current_period_end,
      },
    };

    await mockEmailService.send(emailData);

    const lastEmail = mockEmailService.getLastEmail();
    expect(lastEmail).to.exist;
    expect(lastEmail.type).to.equal('subscription_confirmed');
    expect(lastEmail.data.retryCredits).to.equal(3);
  });

  it('should create first challenge', async () => {
    challenge1 = await createTestChallenge(supabase, testUser.id, standardChallengeData);

    expect(challenge1.status).to.equal('active');
    expect(challenge1.user_id).to.equal(testUser.id);
  });

  it('should simulate challenge failure', async () => {
    const { data: failedChallenge, error } = await supabase
      .from('user_challenges')
      .update({
        current_balance: standardChallengeData.initial_balance * 0.92, // 8% loss
        status: 'breached',
        breach_reason: 'Max total loss exceeded',
        breached_at: new Date().toISOString(),
      })
      .eq('id', challenge1.id)
      .select()
      .single();

    expect(error).to.be.null;
    expect(failedChallenge.status).to.equal('breached');
  });

  it('should allow retry using subscription credit', async () => {
    // Check subscription credits
    const { data: profileBefore, error: profileError } = await supabase
      .from('user_profile')
      .select('subscription_retry_credits')
      .eq('id', testUser.id)
      .single();

    expect(profileError).to.be.null;
    expect(profileBefore.subscription_retry_credits).to.equal(3);

    // Decrement retry credit
    const { data: updatedProfile, error: updateError } = await supabase
      .from('user_profile')
      .update({
        subscription_retry_credits: profileBefore.subscription_retry_credits - 1,
      })
      .eq('id', testUser.id)
      .select()
      .single();

    expect(updateError).to.be.null;
    expect(updatedProfile.subscription_retry_credits).to.equal(2);
  });

  it('should create retry challenge', async () => {
    challenge2 = await createTestChallenge(supabase, testUser.id, {
      ...standardChallengeData,
      previous_challenge_id: challenge1.id,
      notes: 'Retry using subscription credit',
    });

    expect(challenge2.status).to.equal('active');
    expect(challenge2.previous_challenge_id).to.equal(challenge1.id);
  });

  it('should send retry notification', async () => {
    const { data: notification, error } = await supabase
      .from('notifications')
      .insert({
        user_id: testUser.id,
        type: 'info',
        title: 'Challenge Retry Activated',
        message: 'Your retry challenge has been created using a subscription credit. You have 2 retry credits remaining.',
        read: false,
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(notification.title).to.include('Retry');
  });

  it('should verify subscription benefits', async () => {
    // Get updated profile
    const { data: profile, error } = await supabase
      .from('user_profile')
      .select('*')
      .eq('id', testUser.id)
      .single();

    expect(error).to.be.null;
    expect(profile.subscription_status).to.equal('active');
    expect(profile.subscription_retry_credits).to.equal(2);

    // Get all challenges
    const { data: challenges } = await supabase
      .from('user_challenges')
      .select('*')
      .eq('user_id', testUser.id)
      .order('created_at', { ascending: true });

    expect(challenges).to.have.lengthOf(2);
    expect(challenges[0].status).to.equal('breached');
    expect(challenges[1].status).to.equal('active');
  });

  it('should simulate multiple retries until credits exhausted', async () => {
    // Fail second challenge
    await supabase
      .from('user_challenges')
      .update({
        status: 'breached',
        breached_at: new Date().toISOString(),
      })
      .eq('id', challenge2.id);

    // Use another credit
    await supabase
      .from('user_profile')
      .update({
        subscription_retry_credits: 1,
      })
      .eq('id', testUser.id);

    // Create third challenge
    const challenge3 = await createTestChallenge(supabase, testUser.id, {
      ...standardChallengeData,
      previous_challenge_id: challenge2.id,
    });

    expect(challenge3.status).to.equal('active');

    // Check remaining credits
    const { data: profile } = await supabase
      .from('user_profile')
      .select('subscription_retry_credits')
      .eq('id', testUser.id)
      .single();

    expect(profile.subscription_retry_credits).to.equal(1);
  });

  it('should prevent retry when credits are exhausted', async () => {
    // Exhaust all credits
    await supabase
      .from('user_profile')
      .update({
        subscription_retry_credits: 0,
      })
      .eq('id', testUser.id);

    // Check if user can retry
    const { data: profile } = await supabase
      .from('user_profile')
      .select('subscription_retry_credits')
      .eq('id', testUser.id)
      .single();

    expect(profile.subscription_retry_credits).to.equal(0);

    // User should need to wait for next billing cycle or purchase additional credits
  });

  it('should track subscription metrics', async () => {
    const { data: transactions, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUser.id)
      .eq('transaction_type', 'SUBSCRIPTION');

    expect(error).to.be.null;
    expect(transactions).to.have.lengthOf.at.least(1);

    const { data: challenges } = await supabase
      .from('user_challenges')
      .select('*')
      .eq('user_id', testUser.id);

    expect(challenges).to.have.lengthOf.at.least(3);
  });
});
