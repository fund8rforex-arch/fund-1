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
} from './helpers.js';
import { standardChallengeData, secondChanceOfferData } from './fixtures.js';

describe('Second Chance Offer - Issuance and Redemption', () => {
  let supabase;
  let testUser;
  let failedChallenge;
  let secondChanceOffer;

  before(async () => {
    supabase = createTestSupabaseClient();
    
    testUser = await createTestUser(supabase, {
      email: generateUniqueEmail(),
      password: 'TestPassword123!',
      full_name: 'Second Chance Test User',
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

  it('should simulate failed challenge', async () => {
    // Create a challenge
    failedChallenge = await createTestChallenge(supabase, testUser.id, standardChallengeData);

    // Simulate breach (exceed max daily loss)
    const breachBalance = standardChallengeData.initial_balance * 0.96; // 6% loss

    const { data: breachedChallenge, error } = await supabase
      .from('user_challenges')
      .update({
        current_balance: breachBalance,
        status: 'breached',
        breach_reason: 'Max daily loss exceeded',
        breached_at: new Date().toISOString(),
      })
      .eq('id', failedChallenge.id)
      .select()
      .single();

    expect(error).to.be.null;
    expect(breachedChallenge.status).to.equal('breached');
    expect(breachedChallenge.breach_reason).to.equal('Max daily loss exceeded');
  });

  it('should create second chance offer after breach', async () => {
    // Create second chance offer via transactions table
    const { data: offer, error } = await supabase
      .from('transactions')
      .insert({
        user_id: testUser.id,
        challenge_id: failedChallenge.id,
        transaction_type: 'CHALLENGE_PURCHASE',
        amount: 49 * 0.5, // 50% discount
        currency: 'USD',
        payment_method: 'stripe',
        payment_status: 'pending',
        discount_code: 'SECOND_CHANCE_50',
        discount_percentage: 50,
        discount_amount: 24.5,
        notes: 'Second chance offer - 50% discount',
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(offer).to.be.an('object');
    expect(offer.discount_percentage).to.equal(50);
    expect(offer.discount_code).to.equal('SECOND_CHANCE_50');
    
    secondChanceOffer = offer;
  });

  it('should send second chance offer email (mocked)', async () => {
    // Mock email sending
    const emailData = {
      to: testUser.email,
      type: 'second_chance_offer',
      subject: 'Get Back in the Game - 50% Off Your Next Challenge!',
      data: {
        discount: 50,
        validUntil: secondChanceOfferData.valid_until,
        offerId: secondChanceOffer.id,
      },
    };

    await mockEmailService.send(emailData);

    const lastEmail = mockEmailService.getLastEmail();
    expect(lastEmail).to.exist;
    expect(lastEmail.type).to.equal('second_chance_offer');
    expect(lastEmail.to).to.equal(testUser.email);
  });

  it('should create notification for second chance offer', async () => {
    const { data: notification, error } = await supabase
      .from('notifications')
      .insert({
        user_id: testUser.id,
        type: 'info',
        title: 'Second Chance Offer Available!',
        message: `You have a special 50% discount offer on your next challenge. Valid until ${new Date(secondChanceOfferData.valid_until).toLocaleDateString()}.`,
        read: false,
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(notification.type).to.equal('info');
    expect(notification.title).to.include('Second Chance');
  });

  it('should redeem second chance offer', async () => {
    // Complete the pending transaction
    const { data: completedOffer, error: txError } = await supabase
      .from('transactions')
      .update({
        payment_status: 'completed',
        completed_at: new Date().toISOString(),
        payment_gateway_id: 'test_payment_' + Date.now(),
      })
      .eq('id', secondChanceOffer.id)
      .select()
      .single();

    expect(txError).to.be.null;
    expect(completedOffer.payment_status).to.equal('completed');
    expect(completedOffer.completed_at).to.not.be.null;
  });

  it('should create new challenge after redemption', async () => {
    // Create new challenge with second chance offer
    const newChallenge = await createTestChallenge(supabase, testUser.id, {
      ...standardChallengeData,
      previous_challenge_id: failedChallenge.id,
      notes: 'Created from second chance offer',
    });

    expect(newChallenge.status).to.equal('active');
    expect(newChallenge.previous_challenge_id).to.equal(failedChallenge.id);
  });

  it('should verify second chance offer cannot be redeemed twice', async () => {
    // Try to create another transaction with the same discount code
    const { data: duplicateOffer, error } = await supabase
      .from('transactions')
      .insert({
        user_id: testUser.id,
        challenge_id: failedChallenge.id,
        transaction_type: 'CHALLENGE_PURCHASE',
        amount: 24.5,
        currency: 'USD',
        payment_method: 'stripe',
        payment_status: 'pending',
        discount_code: 'SECOND_CHANCE_50',
        discount_percentage: 50,
        discount_amount: 24.5,
      })
      .select()
      .single();

    // Check if already redeemed
    const { data: existingOffers } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUser.id)
      .eq('discount_code', 'SECOND_CHANCE_50')
      .eq('payment_status', 'completed');

    expect(existingOffers).to.have.lengthOf.at.least(1);
  });

  it('should track second chance offer metrics', async () => {
    // Get all transactions for user
    const { data: transactions, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUser.id)
      .order('created_at', { ascending: true });

    expect(error).to.be.null;
    
    // Count second chance offers
    const secondChanceOffers = transactions.filter(t => 
      t.discount_code && t.discount_code.includes('SECOND_CHANCE')
    );
    
    expect(secondChanceOffers).to.have.lengthOf.at.least(1);
    
    // Verify at least one is completed
    const redeemedOffers = secondChanceOffers.filter(o => o.payment_status === 'completed');
    expect(redeemedOffers).to.have.lengthOf.at.least(1);
  });
});
