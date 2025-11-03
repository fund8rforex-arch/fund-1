#!/usr/bin/env node
import subscriptionService from './services/subscriptionService.js';

console.log('🕐 Running subscription expiry check...');

try {
  const result = await subscriptionService.expireSubscriptions();
  
  if (result.success) {
    console.log(`✅ Completed: Expired ${result.expired_count} subscriptions`);
    if (result.expired_ids.length > 0) {
      console.log(`   IDs: ${result.expired_ids.join(', ')}`);
    }
    process.exit(0);
  } else {
    console.error(`❌ Failed: ${result.error}`);
    process.exit(1);
  }
} catch (error) {
  console.error('❌ Error running expiry check:', error);
  process.exit(1);
}
