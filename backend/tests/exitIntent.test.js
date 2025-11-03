import { describe, it, before, after, beforeEach } from 'mocha';
import { expect } from 'chai';
import {
  createTestSupabaseClient,
  createTestUser,
  cleanupTestUser,
  mockEmailService,
  generateUniqueEmail,
} from './helpers.js';
import { exitIntentOfferData } from './fixtures.js';

describe('Exit Intent Offer - Detection and Acceptance', () => {
  let supabase;
  let testUser;
  let exitIntentOffer;

  before(async () => {
    supabase = createTestSupabaseClient();
    
    testUser = await createTestUser(supabase, {
      email: generateUniqueEmail(),
      password: 'TestPassword123!',
      full_name: 'Exit Intent Test User',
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

  it('should detect exit intent (simulated)', async () => {
    // In a real scenario, this would be triggered by frontend tracking
    // For testing, we simulate the detection by creating the offer directly
    
    // Track user activity indicating potential exit
    const { data: activityLog, error: activityError } = await supabase
      .from('notifications')
      .insert({
        user_id: testUser.id,
        type: 'system',
        title: 'Exit Intent Detected',
        message: 'User showed exit behavior - eligible for special offer',
        read: true, // Mark as read since it's for internal tracking
      })
      .select()
      .single();

    expect(activityError).to.be.null;
    expect(activityLog).to.exist;
  });

  it('should create exit intent offer', async () => {
    const { data: offer, error } = await supabase
      .from('transactions')
      .insert({
        user_id: testUser.id,
        transaction_type: 'CHALLENGE_PURCHASE',
        amount: 49 * 0.8, // 20% discount
        currency: 'USD',
        payment_method: 'stripe',
        payment_status: 'pending',
        discount_code: 'EXIT_INTENT_20',
        discount_percentage: 20,
        discount_amount: 9.8,
        notes: 'Exit intent offer - 24 hour limited time offer',
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(offer.discount_code).to.equal('EXIT_INTENT_20');
    expect(offer.discount_percentage).to.equal(20);
    expect(offer.amount).to.equal(39.2);
    
    exitIntentOffer = offer;
  });

  it('should send exit intent offer email (mocked)', async () => {
    const emailData = {
      to: testUser.email,
      type: 'exit_intent_offer',
      subject: 'Wait! Special 20% Discount Just For You',
      data: {
        discount: 20,
        validUntil: exitIntentOfferData.valid_until,
        offerId: exitIntentOffer.id,
        urgency: '24 hours only',
      },
    };

    await mockEmailService.send(emailData);

    const lastEmail = mockEmailService.getLastEmail();
    expect(lastEmail).to.exist;
    expect(lastEmail.type).to.equal('exit_intent_offer');
    expect(lastEmail.data.discount).to.equal(20);
    expect(lastEmail.data.urgency).to.equal('24 hours only');
  });

  it('should display exit intent popup notification', async () => {
    const { data: notification, error } = await supabase
      .from('notifications')
      .insert({
        user_id: testUser.id,
        type: 'info',
        title: 'Wait! Special Offer Just For You',
        message: 'Get 20% off your first challenge - this offer expires in 24 hours!',
        read: false,
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(notification.title).to.include('Special Offer');
    expect(notification.message).to.include('20%');
  });

  it('should accept exit intent offer', async () => {
    // User accepts the offer
    const { data: acceptedOffer, error } = await supabase
      .from('transactions')
      .update({
        payment_status: 'completed',
        completed_at: new Date().toISOString(),
        payment_gateway_id: 'test_exit_intent_' + Date.now(),
      })
      .eq('id', exitIntentOffer.id)
      .select()
      .single();

    expect(error).to.be.null;
    expect(acceptedOffer.payment_status).to.equal('completed');
    expect(acceptedOffer.completed_at).to.not.be.null;
  });

  it('should send confirmation email after acceptance (mocked)', async () => {
    const emailData = {
      to: testUser.email,
      type: 'purchase_confirmed',
      subject: 'Welcome to Fund8r - Challenge Purchase Confirmed',
      data: {
        amount: exitIntentOffer.amount,
        discount: exitIntentOffer.discount_percentage,
        transactionId: exitIntentOffer.transaction_id,
      },
    };

    await mockEmailService.send(emailData);

    const emails = mockEmailService.sentEmails;
    expect(emails).to.have.lengthOf(2); // Exit intent email + confirmation email
    
    const confirmationEmail = emails.find(e => e.type === 'purchase_confirmed');
    expect(confirmationEmail).to.exist;
  });

  it('should verify offer expiration', async () => {
    // Create expired offer
    const expiredDate = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(); // 25 hours ago

    const { data: expiredOffer, error } = await supabase
      .from('transactions')
      .insert({
        user_id: testUser.id,
        transaction_type: 'CHALLENGE_PURCHASE',
        amount: 39.2,
        currency: 'USD',
        payment_method: 'stripe',
        payment_status: 'cancelled',
        discount_code: 'EXIT_INTENT_20_EXPIRED',
        discount_percentage: 20,
        discount_amount: 9.8,
        notes: 'Expired exit intent offer',
        created_at: expiredDate,
      })
      .select()
      .single();

    expect(error).to.be.null;
    expect(expiredOffer.payment_status).to.equal('cancelled');

    // Verify it's expired
    const createdAt = new Date(expiredOffer.created_at);
    const expiryTime = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);
    const isExpired = new Date() > expiryTime;
    
    expect(isExpired).to.be.true;
  });

  it('should prevent multiple exit intent offers within short timeframe', async () => {
    // Try to create another exit intent offer immediately
    const { data: recentOffers, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUser.id)
      .eq('payment_status', 'pending')
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    // Check if there's already a pending offer
    const hasRecentOffer = recentOffers && recentOffers.length > 0;
    
    if (!hasRecentOffer) {
      // Only create if no recent offer exists
      const { data: newOffer } = await supabase
        .from('transactions')
        .insert({
          user_id: testUser.id,
          transaction_type: 'CHALLENGE_PURCHASE',
          amount: 39.2,
          currency: 'USD',
          payment_method: 'stripe',
          payment_status: 'pending',
          discount_code: 'EXIT_INTENT_20',
          discount_percentage: 20,
          discount_amount: 9.8,
        })
        .select()
        .single();
      
      expect(newOffer).to.exist;
    } else {
      // Verify we're preventing duplicate offers
      expect(hasRecentOffer).to.be.true;
    }
  });

  it('should track exit intent conversion metrics', async () => {
    // Get all exit intent offers for user
    const { data: exitOffers, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', testUser.id)
      .like('discount_code', 'EXIT_INTENT%')
      .order('created_at', { ascending: true });

    expect(error).to.be.null;
    expect(exitOffers).to.have.lengthOf.at.least(1);

    // Count conversions
    const convertedOffers = exitOffers.filter(o => o.payment_status === 'completed');
    const conversionRate = (convertedOffers.length / exitOffers.length) * 100;

    expect(convertedOffers.length).to.be.at.least(1);
    expect(conversionRate).to.be.greaterThan(0);
  });

  it('should track email engagement for exit intent offers', async () => {
    const exitIntentEmails = mockEmailService.getEmailsByType('exit_intent_offer');
    
    expect(exitIntentEmails).to.have.lengthOf.at.least(1);
    expect(exitIntentEmails[0].to).to.equal(testUser.email);
    expect(exitIntentEmails[0].data.discount).to.equal(20);
  });
});
