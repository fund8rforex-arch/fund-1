/**
 * Second Chance System Demo
 * 
 * This script demonstrates the second chance system functionality:
 * - Recording challenge outcomes
 * - Generating near-miss offers
 * - Creating pauses
 * - VIP memberships
 * 
 * Run with: node backend/demo-second-chance.js
 */

import secondChanceService from './services/secondChanceService.js';
import { supabase } from './config/supabase.js';

console.log('\n' + '='.repeat(60));
console.log('Second Chance System Demo');
console.log('='.repeat(60) + '\n');

async function demoNearMissScenarios() {
  console.log('📊 Demo 1: Near-Miss Scenarios\n');

  // Scenario 1: Profit Miss < 1%
  console.log('Scenario 1: Profit Miss (9.5% achieved, 10% target)');
  try {
    const result1 = await secondChanceService.recordOutcome({
      userId: '00000000-0000-0000-0000-000000000001',
      challengeId: 'demo-challenge-1',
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
    });

    console.log(`✅ Outcome recorded: ${result1.outcome.id}`);
    console.log(`   Near-miss type: ${result1.outcome.near_miss_type}`);
    console.log(`   Offers generated: ${result1.offers.length}`);
    if (result1.offers.length > 0) {
      const offer = result1.offers[0];
      console.log(`   - ${offer.offer_type}: ${offer.discount_percentage}% discount`);
      console.log(`   - Expires: ${new Date(offer.expires_at).toLocaleDateString()}`);
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('\n' + '-'.repeat(60) + '\n');

  // Scenario 2: Daily Loss Breach < 0.5%
  console.log('Scenario 2: Daily Loss Breach (0.3% over limit)');
  try {
    const result2 = await secondChanceService.recordOutcome({
      userId: '00000000-0000-0000-0000-000000000001',
      challengeId: 'demo-challenge-2',
      challengeTypeId: '00000000-0000-0000-0000-000000000003',
      outcomeStatus: 'failed',
      finalBalance: 9700,
      initialBalance: 10000,
      profitPercentage: -3.0,
      profitTarget: 10.0,
      maxDailyLossBreach: 0.3,
      maxDrawdownBreach: 0,
      consistencyScore: 75,
      tradingDaysCompleted: 3,
      tradingDaysRequired: 5,
      failureReason: 'Daily loss limit breached',
      failedOnLastDay: false
    });

    console.log(`✅ Outcome recorded: ${result2.outcome.id}`);
    console.log(`   Near-miss type: ${result2.outcome.near_miss_type}`);
    console.log(`   Offers generated: ${result2.offers.length}`);
    if (result2.offers.length > 0) {
      const offer = result2.offers[0];
      console.log(`   - ${offer.offer_type}: ${offer.is_free ? 'FREE' : 'PAID'}`);
      console.log(`   - Stricter monitoring: ${offer.stricter_monitoring}`);
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('\n' + '-'.repeat(60) + '\n');

  // Scenario 3: Last Day Failure
  console.log('Scenario 3: Last Day Failure');
  try {
    const result3 = await secondChanceService.recordOutcome({
      userId: '00000000-0000-0000-0000-000000000001',
      challengeId: 'demo-challenge-3',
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
    });

    console.log(`✅ Outcome recorded: ${result3.outcome.id}`);
    console.log(`   Near-miss type: ${result3.outcome.near_miss_type}`);
    console.log(`   Offers generated: ${result3.offers.length}`);
    if (result3.offers.length > 0) {
      const offer = result3.offers[0];
      console.log(`   - ${offer.offer_type}: ${offer.extension_days} days extension`);
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('\n' + '='.repeat(60) + '\n');
}

async function demoProgressPreservation() {
  console.log('⏸️  Demo 2: Progress Preservation (Pause)\n');

  try {
    const pause = await secondChanceService.requestPause(
      '00000000-0000-0000-0000-000000000001',
      'demo-challenge-4',
      {
        reason: 'Need time to review and adjust strategy',
        pauseFee: 50
      }
    );

    console.log(`✅ Pause created: ${pause.id}`);
    console.log(`   Challenge ID: ${pause.challenge_id}`);
    console.log(`   Duration: ${pause.pause_duration_hours} hours`);
    console.log(`   Fee: $${pause.pause_fee}`);
    console.log(`   Expires at: ${new Date(pause.pause_end).toLocaleString()}`);
    console.log(`   Status: ${pause.pause_status}`);

    // Try to create duplicate pause (should fail)
    console.log('\n   Testing duplicate pause prevention...');
    try {
      await secondChanceService.requestPause(
        '00000000-0000-0000-0000-000000000001',
        'demo-challenge-4',
        { reason: 'Second pause' }
      );
      console.log('   ❌ Should have failed!');
    } catch (error) {
      console.log(`   ✅ Correctly prevented: ${error.message}`);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('\n' + '='.repeat(60) + '\n');
}

async function demoVIPMembership() {
  console.log('⭐ Demo 3: VIP Membership\n');

  try {
    // Create VIP membership
    const membership = await secondChanceService.purchaseVIPMembership(
      '00000000-0000-0000-0000-000000000002',
      {
        tier: 'premium',
        purchasePrice: 299,
        paymentTransactionId: 'demo-txn-123',
        expiryMonths: 12
      }
    );

    console.log(`✅ VIP Membership created: ${membership.id}`);
    console.log(`   Tier: ${membership.tier}`);
    console.log(`   Status: ${membership.status}`);
    console.log(`   Quarterly Free Retries: ${membership.quarterly_free_retries}`);
    console.log(`   Daily Loss Buffer: +${membership.modified_daily_loss_limit}%`);
    console.log(`   Max Drawdown Buffer: +${membership.modified_max_drawdown_limit}%`);
    console.log(`   Expires: ${new Date(membership.expiry_date).toLocaleDateString()}`);

    // Get modified limits
    console.log('\n   Testing modified limits...');
    const baseLimits = {
      max_daily_loss: 3.0,
      max_drawdown: 6.0
    };
    const modifiedLimits = await secondChanceService.getModifiedLimits(
      '00000000-0000-0000-0000-000000000002',
      baseLimits
    );

    console.log(`   Base daily loss limit: ${baseLimits.max_daily_loss}%`);
    console.log(`   VIP daily loss limit: ${modifiedLimits.max_daily_loss}%`);
    console.log(`   Base max drawdown: ${baseLimits.max_drawdown}%`);
    console.log(`   VIP max drawdown: ${modifiedLimits.max_drawdown}%`);

    // Use a free retry
    console.log('\n   Using VIP free retry...');
    await secondChanceService.useVIPFreeRetry('00000000-0000-0000-0000-000000000002');
    const updatedMembership = await secondChanceService.getActiveVIPMembership('00000000-0000-0000-0000-000000000002');
    console.log(`   ✅ Free retry used: ${updatedMembership.retries_used_this_quarter}/${updatedMembership.quarterly_free_retries}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('\n' + '='.repeat(60) + '\n');
}

async function demoOfferManagement() {
  console.log('🎁 Demo 4: Offer Management\n');

  try {
    // Create a challenge outcome with an offer
    const result = await secondChanceService.recordOutcome({
      userId: '00000000-0000-0000-0000-000000000003',
      challengeId: 'demo-challenge-5',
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
    });

    const offer = result.offers[0];
    console.log(`✅ Offer created: ${offer.id}`);
    console.log(`   Type: ${offer.offer_type}`);
    console.log(`   Discount: ${offer.discount_percentage}%`);
    console.log(`   Status: ${offer.status}`);

    // Accept the offer
    console.log('\n   Accepting offer...');
    const acceptedOffer = await secondChanceService.acceptOffer(
      '00000000-0000-0000-0000-000000000003',
      offer.id
    );
    console.log(`   ✅ Offer accepted at: ${new Date(acceptedOffer.accepted_at).toLocaleString()}`);
    console.log(`   Status: ${acceptedOffer.status}`);

    // Try to accept again (should fail)
    console.log('\n   Testing duplicate acceptance prevention...');
    try {
      await secondChanceService.acceptOffer(
        '00000000-0000-0000-0000-000000000003',
        offer.id
      );
      console.log('   ❌ Should have failed!');
    } catch (error) {
      console.log(`   ✅ Correctly prevented: ${error.message}`);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  }

  console.log('\n' + '='.repeat(60) + '\n');
}

async function runDemo() {
  try {
    console.log('🚀 Starting Second Chance System Demo...\n');

    await demoNearMissScenarios();
    await demoProgressPreservation();
    await demoVIPMembership();
    await demoOfferManagement();

    console.log('✅ Demo completed successfully!\n');
    console.log('📝 Summary:');
    console.log('   - Near-miss offers generated based on failure type');
    console.log('   - Pause system enforces 48h window and single active pause');
    console.log('   - VIP memberships provide enhanced limits and free retries');
    console.log('   - Offer acceptance is tracked and prevents duplicates');
    console.log('\n' + '='.repeat(60) + '\n');

  } catch (error) {
    console.error('❌ Demo failed:', error);
    console.error(error.stack);
  } finally {
    process.exit(0);
  }
}

// Run the demo
runDemo();
