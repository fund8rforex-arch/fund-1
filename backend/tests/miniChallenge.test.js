import { describe, it, before, after, beforeEach } from 'mocha';
import { expect } from 'chai';
import request from 'supertest';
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
import { miniChallengeData, standardChallengeData } from './fixtures.js';

describe('Mini Challenge Flow - Enrollment → Completion → Conversion', () => {
  let supabase;
  let testUser;
  let miniChallenge;
  let emailStub;

  before(async () => {
    supabase = createTestSupabaseClient();
    
    // Create test user
    testUser = await createTestUser(supabase, {
      email: generateUniqueEmail(),
      password: 'TestPassword123!',
      full_name: 'Mini Challenge Test User',
    });
  });

  after(async () => {
    if (testUser) {
      await cleanupTestUser(supabase, testUser.id);
    }
  });

  beforeEach(() => {
    mockEmailService.reset();
    emailStub = sinon.stub().resolves({ success: true });
  });

  it('should enroll user in mini challenge', async () => {
    // Create mini challenge
    miniChallenge = await createTestChallenge(supabase, testUser.id, miniChallengeData);

    expect(miniChallenge).to.be.an('object');
    expect(miniChallenge.challenge_type).to.equal('mini');
    expect(miniChallenge.account_size).to.equal(1000);
    expect(miniChallenge.status).to.equal('active');
    expect(miniChallenge.user_id).to.equal(testUser.id);
  });

  it('should simulate mini challenge completion', async () => {
    // Simulate profitable trading (8% profit target)
    const targetBalance = miniChallengeData.initial_balance * 1.08; // 1080

    const { data: updatedChallenge, error } = await supabase
      .from('user_challenges')
      .update({
        current_balance: targetBalance,
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', miniChallenge.id)
      .select()
      .single();

    expect(error).to.be.null;
    expect(updatedChallenge.status).to.equal('completed');
    expect(updatedChallenge.current_balance).to.equal(targetBalance);
    expect(updatedChallenge.completed_at).to.not.be.null;
  });

  it('should create notification for mini challenge completion', async () => {
    // Create notification
    const { data: notification, error } = await supabase
      .from('notifications')
      .insert({
        user_id: testUser.id,
        type: 'success',
        title: 'Mini Challenge Completed!',
        message: 'Congratulations! You have completed your mini challenge. You can now upgrade to a full challenge.',
        read: false,
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(notification).to.be.an('object');
    expect(notification.type).to.equal('success');
    expect(notification.user_id).to.equal(testUser.id);
  });

  it('should offer conversion to full challenge with discount', async () => {
    // Create a conversion offer (second chance offer can be used for this)
    const { data: conversionOffer, error } = await supabase
      .from('transactions')
      .insert({
        user_id: testUser.id,
        challenge_id: miniChallenge.id,
        transaction_type: 'CHALLENGE_PURCHASE',
        amount: 49,
        currency: 'USD',
        payment_method: 'stripe',
        payment_status: 'pending',
        discount_code: 'MINI_COMPLETION',
        discount_percentage: 10,
        discount_amount: 4.9,
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(conversionOffer).to.be.an('object');
    expect(conversionOffer.discount_code).to.equal('MINI_COMPLETION');
    expect(conversionOffer.discount_percentage).to.equal(10);
  });

  it('should simulate conversion to full challenge', async () => {
    // Mark conversion offer as completed
    const { data: completedTransaction, error: txError } = await supabase
      .from('transactions')
      .update({ payment_status: 'completed' })
      .eq('user_id', testUser.id)
      .eq('challenge_id', miniChallenge.id)
      .select()
      .single();

    expect(txError).to.be.null;
    expect(completedTransaction.payment_status).to.equal('completed');

    // Create full challenge
    const fullChallenge = await createTestChallenge(supabase, testUser.id, {
      ...standardChallengeData,
      previous_challenge_id: miniChallenge.id,
    });

    expect(fullChallenge.challenge_type).to.equal('standard');
    expect(fullChallenge.account_size).to.equal(5000);
    expect(fullChallenge.status).to.equal('active');
  });

  it('should verify mini challenge metrics', async () => {
    // Get all challenges for user
    const { data: challenges, error } = await supabase
      .from('user_challenges')
      .select('*')
      .eq('user_id', testUser.id)
      .order('created_at', { ascending: true });

    expect(error).to.be.null;
    expect(challenges).to.have.lengthOf.at.least(2);

    // Verify mini challenge is first
    const mini = challenges.find(c => c.challenge_type === 'mini');
    expect(mini.status).to.equal('completed');

    // Verify full challenge exists
    const full = challenges.find(c => c.challenge_type === 'standard');
    expect(full).to.exist;
    expect(full.status).to.equal('active');
  });
});
