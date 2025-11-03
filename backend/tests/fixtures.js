// Shared test fixtures for backend integration tests

export const testUser = {
  email: 'test@example.com',
  password: 'TestPassword123!',
  full_name: 'Test User',
};

export const testAdmin = {
  email: 'admin@example.com',
  password: 'AdminPassword123!',
  full_name: 'Admin User',
  role: 'admin',
};

export const miniChallengeData = {
  challenge_type: 'mini',
  account_size: 1000,
  initial_balance: 1000,
  current_balance: 1000,
  profit_target: 8,
  max_daily_loss: 3,
  max_total_loss: 6,
  phase: 1,
  status: 'active',
};

export const standardChallengeData = {
  challenge_type: 'standard',
  account_size: 5000,
  initial_balance: 5000,
  current_balance: 5000,
  profit_target: 8,
  max_daily_loss: 5,
  max_total_loss: 10,
  phase: 1,
  status: 'active',
};

export const secondChanceOfferData = {
  discount_percent: 50,
  valid_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  status: 'pending',
};

export const subscriptionData = {
  plan_type: 'monthly',
  price: 99,
  status: 'active',
  retry_credits: 3,
  current_period_start: new Date().toISOString(),
  current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
};

export const exitIntentOfferData = {
  offer_type: 'discount',
  discount_percent: 20,
  valid_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  status: 'pending',
};

export const transactionData = {
  transaction_type: 'CHALLENGE_PURCHASE',
  amount: 49,
  currency: 'USD',
  payment_method: 'stripe',
  payment_status: 'completed',
};

export const emailTemplates = {
  challengeCompleted: 'challenge_completed',
  secondChance: 'second_chance_offer',
  subscriptionConfirmed: 'subscription_confirmed',
  exitIntentOffer: 'exit_intent_offer',
};
