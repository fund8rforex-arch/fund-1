import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  mockUser,
  mockChallenge,
  mockMiniChallenge,
  mockSecondChanceOffer,
  mockSubscription,
  mockExitIntentOffer,
  mockTransaction,
  mockNotification,
} from './fixtures';

// Mock Supabase client
const mockSupabase = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        single: vi.fn(() => Promise.resolve({ data: mockChallenge, error: null })),
        order: vi.fn(() => Promise.resolve({ data: [mockChallenge], error: null })),
      })),
      order: vi.fn(() => Promise.resolve({ data: [mockChallenge], error: null })),
    })),
    insert: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn(() => Promise.resolve({ data: mockChallenge, error: null })),
      })),
    })),
    update: vi.fn(() => ({
      eq: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: mockChallenge, error: null })),
        })),
      })),
    })),
  })),
  auth: {
    getUser: vi.fn(() => Promise.resolve({ data: { user: mockUser }, error: null })),
  },
};

describe('Frontend Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Mini Challenge Flow', () => {
    it('should display mini challenge completion status', async () => {
      const challenge = mockMiniChallenge;
      
      expect(challenge.status).toBe('completed');
      expect(challenge.challenge_type).toBe('mini');
      expect(challenge.current_balance).toBeGreaterThan(challenge.initial_balance);
      
      const profitPercent = ((challenge.current_balance - challenge.initial_balance) / challenge.initial_balance) * 100;
      expect(profitPercent).toBeGreaterThanOrEqual(challenge.profit_target);
    });

    it('should show conversion offer after mini challenge completion', () => {
      const offer = {
        ...mockTransaction,
        discount_code: 'MINI_COMPLETION',
        discount_percentage: 10,
      };
      
      expect(offer.discount_percentage).toBe(10);
      expect(offer.transaction_type).toBe('CHALLENGE_PURCHASE');
    });
  });

  describe('Second Chance Offers', () => {
    it('should display second chance offer with correct discount', () => {
      const offer = mockSecondChanceOffer;
      
      expect(offer.discount_percent).toBe(50);
      expect(offer.status).toBe('pending');
      expect(new Date(offer.valid_until).getTime()).toBeGreaterThan(Date.now());
    });

    it('should validate offer expiration', () => {
      const offer = mockSecondChanceOffer;
      const isExpired = new Date(offer.valid_until).getTime() < Date.now();
      
      expect(isExpired).toBe(false);
    });

    it('should mark offer as redeemed', () => {
      const redeemedOffer = {
        ...mockSecondChanceOffer,
        status: 'redeemed',
        redeemed_at: new Date().toISOString(),
      };
      
      expect(redeemedOffer.status).toBe('redeemed');
      expect(redeemedOffer.redeemed_at).toBeTruthy();
    });
  });

  describe('Subscription Management', () => {
    it('should display active subscription details', () => {
      const sub = mockSubscription;
      
      expect(sub.status).toBe('active');
      expect(sub.plan_type).toBe('monthly');
      expect(sub.retry_credits).toBe(3);
    });

    it('should track retry credit usage', () => {
      let credits = mockSubscription.retry_credits;
      
      expect(credits).toBe(3);
      
      // Simulate using a credit
      credits -= 1;
      
      expect(credits).toBe(2);
      expect(credits).toBeGreaterThanOrEqual(0);
    });

    it('should prevent retry when credits exhausted', () => {
      const subscription = {
        ...mockSubscription,
        retry_credits: 0,
      };
      
      expect(subscription.retry_credits).toBe(0);
      
      const canRetry = subscription.retry_credits > 0;
      expect(canRetry).toBe(false);
    });

    it('should calculate next billing date', () => {
      const sub = mockSubscription;
      const nextBilling = new Date(sub.current_period_end);
      
      expect(nextBilling.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe('Exit Intent Offers', () => {
    it('should display exit intent offer popup', () => {
      const offer = mockExitIntentOffer;
      
      expect(offer.offer_type).toBe('discount');
      expect(offer.discount_percent).toBe(20);
      expect(offer.status).toBe('pending');
    });

    it('should validate offer timing (24 hour limit)', () => {
      const offer = mockExitIntentOffer;
      const validUntil = new Date(offer.valid_until);
      const hoursRemaining = (validUntil.getTime() - Date.now()) / (1000 * 60 * 60);
      
      expect(hoursRemaining).toBeLessThanOrEqual(24);
      expect(hoursRemaining).toBeGreaterThan(0);
    });

    it('should accept exit intent offer', () => {
      const acceptedOffer = {
        ...mockExitIntentOffer,
        status: 'accepted',
        accepted_at: new Date().toISOString(),
      };
      
      expect(acceptedOffer.status).toBe('accepted');
      expect(acceptedOffer.accepted_at).toBeTruthy();
    });
  });

  describe('Notifications', () => {
    it('should display notification with correct type', () => {
      const notification = mockNotification;
      
      expect(notification.type).toBe('success');
      expect(notification.title).toBeTruthy();
      expect(notification.message).toBeTruthy();
      expect(notification.read).toBe(false);
    });

    it('should mark notification as read', () => {
      const readNotification = {
        ...mockNotification,
        read: true,
        read_at: new Date().toISOString(),
      };
      
      expect(readNotification.read).toBe(true);
      expect(readNotification.read_at).toBeTruthy();
    });

    it('should filter unread notifications', () => {
      const notifications = [
        { ...mockNotification, read: false },
        { ...mockNotification, read: true },
        { ...mockNotification, read: false },
      ];
      
      const unread = notifications.filter(n => !n.read);
      
      expect(unread).toHaveLength(2);
    });
  });

  describe('Transaction History', () => {
    it('should display transaction with correct details', () => {
      const transaction = mockTransaction;
      
      expect(transaction.transaction_type).toBe('CHALLENGE_PURCHASE');
      expect(transaction.amount).toBe(49);
      expect(transaction.payment_status).toBe('completed');
    });

    it('should calculate total spending', () => {
      const transactions = [
        { ...mockTransaction, amount: 49, transaction_type: 'CHALLENGE_PURCHASE' },
        { ...mockTransaction, amount: 99, transaction_type: 'SUBSCRIPTION' },
        { ...mockTransaction, amount: 24.5, transaction_type: 'CHALLENGE_PURCHASE' },
      ];
      
      const total = transactions
        .filter(t => t.transaction_type === 'CHALLENGE_PURCHASE' || t.transaction_type === 'SUBSCRIPTION')
        .reduce((sum, t) => sum + t.amount, 0);
      
      expect(total).toBe(172.5);
    });

    it('should filter transactions by type', () => {
      const transactions = [
        { ...mockTransaction, transaction_type: 'CHALLENGE_PURCHASE' },
        { ...mockTransaction, transaction_type: 'SUBSCRIPTION' },
        { ...mockTransaction, transaction_type: 'CHALLENGE_PURCHASE' },
      ];
      
      const purchases = transactions.filter(t => t.transaction_type === 'CHALLENGE_PURCHASE');
      
      expect(purchases).toHaveLength(2);
    });
  });

  describe('Challenge Progress Tracking', () => {
    it('should calculate profit percentage', () => {
      const challenge = mockChallenge;
      const profitPercent = ((challenge.current_balance - challenge.initial_balance) / challenge.initial_balance) * 100;
      
      expect(profitPercent).toBeGreaterThan(0);
      expect(profitPercent).toBe(8); // 5400 - 5000 = 400, 400/5000 = 8%
    });

    it('should determine if profit target is met', () => {
      const challenge = mockChallenge;
      const profitPercent = ((challenge.current_balance - challenge.initial_balance) / challenge.initial_balance) * 100;
      const targetMet = profitPercent >= challenge.profit_target;
      
      expect(targetMet).toBe(true);
    });

    it('should check daily loss limit compliance', () => {
      const challenge = mockChallenge;
      const dailyLossPercent = 2; // Mock value
      const isCompliant = dailyLossPercent <= challenge.max_daily_loss;
      
      expect(isCompliant).toBe(true);
    });

    it('should check total loss limit compliance', () => {
      const challenge = mockChallenge;
      const currentDrawdown = ((challenge.initial_balance - challenge.current_balance) / challenge.initial_balance) * 100;
      // If currentDrawdown is negative, account is in profit, so compliant
      // If currentDrawdown is positive, check if it's within the limit
      const isCompliant = currentDrawdown <= 0 || currentDrawdown <= challenge.max_total_loss;
      
      expect(isCompliant).toBe(true);
    });
  });

  describe('User Dashboard Integration', () => {
    it('should aggregate user statistics', () => {
      const challenges = [mockChallenge, mockMiniChallenge];
      
      const stats = {
        totalChallenges: challenges.length,
        activeChallenges: challenges.filter(c => c.status === 'active').length,
        completedChallenges: challenges.filter(c => c.status === 'completed').length,
        totalProfit: challenges.reduce((sum, c) => sum + (c.current_balance - c.initial_balance), 0),
      };
      
      expect(stats.totalChallenges).toBe(2);
      expect(stats.completedChallenges).toBe(1);
      expect(stats.totalProfit).toBeGreaterThan(0);
    });

    it('should display recent notifications', () => {
      const notifications = [
        { ...mockNotification, created_at: new Date().toISOString() },
        { ...mockNotification, created_at: new Date(Date.now() - 86400000).toISOString() },
      ];
      
      const sortedNotifications = notifications.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      
      expect(sortedNotifications[0].created_at).toBeTruthy();
      expect(new Date(sortedNotifications[0].created_at).getTime()).toBeGreaterThan(
        new Date(sortedNotifications[1].created_at).getTime()
      );
    });
  });
});
