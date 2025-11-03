/**
 * Second Chance System Tests
 * 
 * Tests for the second chance service and routes
 * Run with: npm test backend/tests/secondChance.test.js
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import secondChanceService from '../services/secondChanceService.js';
import { supabase } from '../config/supabase.js';

describe('Second Chance Service', () => {
  let testUserId;
  let testChallengeId;
  let testOutcome;

  beforeAll(async () => {
    // Setup test user (mock)
    testUserId = '00000000-0000-0000-0000-000000000001';
    testChallengeId = '00000000-0000-0000-0000-000000000002';
  });

  describe('recordOutcome', () => {
    it('should record a failed challenge with profit miss near-miss', async () => {
      const challengeData = {
        userId: testUserId,
        challengeId: testChallengeId,
        challengeTypeId: '00000000-0000-0000-0000-000000000003',
        outcomeStatus: 'failed',
        finalBalance: 10950,
        initialBalance: 10000,
        profitPercentage: 9.5,
        profitTarget: 10.0,
        maxDailyLossBreach: 0,
        maxDrawdownBreach: 0,
        consistencyScore: 85,
        tradingDaysCompleted: 5,
        tradingDaysRequired: 5,
        failureReason: 'Did not reach profit target',
        failedOnLastDay: false
      };

      const result = await secondChanceService.recordOutcome(challengeData);

      expect(result.outcome).toBeDefined();
      expect(result.outcome.near_miss_type).toBe('profit_miss');
      expect(result.outcome.eligible_for_retry).toBe(true);
      expect(result.offers).toHaveLength(1);
      expect(result.offers[0].offer_type).toBe('paid_retry');
      expect(result.offers[0].discount_percentage).toBe(50);

      testOutcome = result.outcome;
    });

    it('should record a failed challenge with daily loss breach near-miss', async () => {
      const challengeData = {
        userId: testUserId,
        challengeId: testChallengeId + '-2',
        challengeTypeId: '00000000-0000-0000-0000-000000000003',
        outcomeStatus: 'failed',
        finalBalance: 9700,
        initialBalance: 10000,
        profitPercentage: -3.0,
        profitTarget: 10.0,
        maxDailyLossBreach: 0.3, // Only 0.3% over the limit
        maxDrawdownBreach: 0,
        consistencyScore: 75,
        tradingDaysCompleted: 3,
        tradingDaysRequired: 5,
        failureReason: 'Daily loss limit breached',
        failedOnLastDay: false
      };

      const result = await secondChanceService.recordOutcome(challengeData);

      expect(result.outcome).toBeDefined();
      expect(result.outcome.near_miss_type).toBe('daily_loss_breach');
      expect(result.outcome.eligible_for_retry).toBe(true);
      expect(result.offers).toHaveLength(1);
      expect(result.offers[0].offer_type).toBe('free_retry');
      expect(result.offers[0].is_free).toBe(true);
      expect(result.offers[0].stricter_monitoring).toBe(true);
    });

    it('should record a failed challenge with last day failure', async () => {
      const challengeData = {
        userId: testUserId,
        challengeId: testChallengeId + '-3',
        challengeTypeId: '00000000-0000-0000-0000-000000000003',
        outcomeStatus: 'failed',
        finalBalance: 9800,
        initialBalance: 10000,
        profitPercentage: -2.0,
        profitTarget: 10.0,
        maxDailyLossBreach: 0,
        maxDrawdownBreach: 0,
        consistencyScore: 80,
        tradingDaysCompleted: 4,
        tradingDaysRequired: 5,
        failureReason: 'Failed on last trading day',
        failedOnLastDay: true
      };

      const result = await secondChanceService.recordOutcome(challengeData);

      expect(result.outcome).toBeDefined();
      expect(result.outcome.near_miss_type).toBe('last_day_failure');
      expect(result.outcome.eligible_for_retry).toBe(true);
      expect(result.offers).toHaveLength(1);
      expect(result.offers[0].offer_type).toBe('extension');
      expect(result.offers[0].extension_days).toBe(3);
    });

    it('should record a successful challenge without generating offers', async () => {
      const challengeData = {
        userId: testUserId,
        challengeId: testChallengeId + '-4',
        challengeTypeId: '00000000-0000-0000-0000-000000000003',
        outcomeStatus: 'passed',
        finalBalance: 11000,
        initialBalance: 10000,
        profitPercentage: 10.0,
        profitTarget: 10.0,
        maxDailyLossBreach: 0,
        maxDrawdownBreach: 0,
        consistencyScore: 90,
        tradingDaysCompleted: 5,
        tradingDaysRequired: 5,
        failureReason: null,
        failedOnLastDay: false
      };

      const result = await secondChanceService.recordOutcome(challengeData);

      expect(result.outcome).toBeDefined();
      expect(result.outcome.outcome_status).toBe('passed');
      expect(result.outcome.near_miss_type).toBe('none');
      expect(result.outcome.eligible_for_retry).toBe(false);
      expect(result.offers).toHaveLength(0);
    });
  });

  describe('Progress Preservation (Pause)', () => {
    it('should create a pause for a challenge', async () => {
      const pause = await secondChanceService.requestPause(
        testUserId,
        testChallengeId,
        {
          reason: 'Need time to review strategy',
          pauseFee: 50
        }
      );

      expect(pause).toBeDefined();
      expect(pause.pause_status).toBe('active');
      expect(pause.pause_duration_hours).toBe(48);
      expect(pause.pause_fee).toBe(50);
      expect(pause.pause_end).toBeDefined();
    });

    it('should not allow duplicate pauses for same challenge', async () => {
      await expect(
        secondChanceService.requestPause(
          testUserId,
          testChallengeId,
          { reason: 'Second pause attempt' }
        )
      ).rejects.toThrow('Challenge already has an active pause');
    });
  });

  describe('VIP Membership', () => {
    it('should create a VIP membership', async () => {
      const membership = await secondChanceService.purchaseVIPMembership(
        testUserId,
        {
          tier: 'premium',
          purchasePrice: 299,
          paymentTransactionId: 'test-txn-123',
          expiryMonths: 12
        }
      );

      expect(membership).toBeDefined();
      expect(membership.tier).toBe('premium');
      expect(membership.status).toBe('active');
      expect(membership.quarterly_free_retries).toBe(2);
      expect(membership.modified_daily_loss_limit).toBe(1.0);
      expect(membership.modified_max_drawdown_limit).toBe(2.0);
    });

    it('should apply modified limits for VIP users', async () => {
      const baseLimits = {
        max_daily_loss: 3.0,
        max_drawdown: 6.0
      };

      const modifiedLimits = await secondChanceService.getModifiedLimits(
        testUserId,
        baseLimits
      );

      expect(modifiedLimits.max_daily_loss).toBe(4.0); // 3.0 + 1.0 VIP benefit
      expect(modifiedLimits.max_drawdown).toBe(8.0); // 6.0 + 2.0 VIP benefit
      expect(modifiedLimits.vip_benefits_applied).toBe(true);
      expect(modifiedLimits.vip_tier).toBe('premium');
    });

    it('should track VIP free retry usage', async () => {
      const success = await secondChanceService.useVIPFreeRetry(testUserId);
      expect(success).toBe(true);

      // Verify retry counter was incremented
      const membership = await secondChanceService.getActiveVIPMembership(testUserId);
      expect(membership.retries_used_this_quarter).toBe(1);
    });
  });

  describe('Offer Management', () => {
    it('should accept a pending offer', async () => {
      // First create an offer by recording a failure
      const challengeData = {
        userId: testUserId,
        challengeId: testChallengeId + '-offer-test',
        challengeTypeId: '00000000-0000-0000-0000-000000000003',
        outcomeStatus: 'failed',
        finalBalance: 10900,
        initialBalance: 10000,
        profitPercentage: 9.0,
        profitTarget: 10.0,
        maxDailyLossBreach: 0,
        maxDrawdownBreach: 0,
        consistencyScore: 80,
        tradingDaysCompleted: 5,
        tradingDaysRequired: 5,
        failureReason: 'Near miss',
        failedOnLastDay: false
      };

      const result = await secondChanceService.recordOutcome(challengeData);
      const offer = result.offers[0];

      // Accept the offer
      const acceptedOffer = await secondChanceService.acceptOffer(
        testUserId,
        offer.id
      );

      expect(acceptedOffer.status).toBe('accepted');
      expect(acceptedOffer.accepted_at).toBeDefined();
    });

    it('should not accept an already accepted offer', async () => {
      // Try to accept the same offer again
      const result = await secondChanceService.recordOutcome({
        userId: testUserId,
        challengeId: testChallengeId + '-offer-test-2',
        challengeTypeId: '00000000-0000-0000-0000-000000000003',
        outcomeStatus: 'failed',
        finalBalance: 10950,
        initialBalance: 10000,
        profitPercentage: 9.5,
        profitTarget: 10.0,
        maxDailyLossBreach: 0,
        maxDrawdownBreach: 0,
        consistencyScore: 85,
        tradingDaysCompleted: 5,
        tradingDaysRequired: 5,
        failureReason: 'Near miss',
        failedOnLastDay: false
      });

      const offer = result.offers[0];
      await secondChanceService.acceptOffer(testUserId, offer.id);

      // Try to accept again
      await expect(
        secondChanceService.acceptOffer(testUserId, offer.id)
      ).rejects.toThrow('Offer is not available');
    });
  });

  afterAll(async () => {
    // Cleanup test data
    // Note: In a real test environment, you'd clean up the test records
    console.log('Test cleanup complete');
  });
});

describe('Second Chance Routes', () => {
  // Integration tests for API routes would go here
  // These would test the actual HTTP endpoints
  
  describe('GET /api/second-chance/offers/:userId', () => {
    it('should return offers for a user', async () => {
      // TODO: Implement API integration test
    });
  });

  describe('POST /api/second-chance/challenges/:challengeId/pause', () => {
    it('should create a pause request', async () => {
      // TODO: Implement API integration test
    });
  });

  describe('POST /api/second-chance/vip/purchase', () => {
    it('should create a VIP membership', async () => {
      // TODO: Implement API integration test
    });
  });
});

// Export test utilities for use in other test files
export const createMockChallenge = (overrides = {}) => ({
  userId: '00000000-0000-0000-0000-000000000001',
  challengeId: '00000000-0000-0000-0000-000000000002',
  challengeTypeId: '00000000-0000-0000-0000-000000000003',
  outcomeStatus: 'failed',
  finalBalance: 10000,
  initialBalance: 10000,
  profitPercentage: 0,
  profitTarget: 10.0,
  maxDailyLossBreach: 0,
  maxDrawdownBreach: 0,
  consistencyScore: 80,
  tradingDaysCompleted: 5,
  tradingDaysRequired: 5,
  failureReason: 'Test failure',
  failedOnLastDay: false,
  ...overrides
});
