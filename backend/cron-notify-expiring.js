#!/usr/bin/env node
import subscriptionService from './services/subscriptionService.js';

console.log('📧 Running upcoming expiry notification check...');

try {
  await subscriptionService.notifyUpcomingExpiry();
  console.log('✅ Completed upcoming expiry notifications');
  process.exit(0);
} catch (error) {
  console.error('❌ Error sending notifications:', error);
  process.exit(1);
}
