// Shared test fixtures representing Supabase data shapes

export const mockUser = {
  id: 'test-user-123',
  email: 'test@example.com',
  created_at: new Date().toISOString(),
};

export const mockChallenge = {
  id: 'challenge-123',
  user_id: 'test-user-123',
  challenge_type: 'mini',
  account_size: 5000,
  initial_balance: 5000,
  current_balance: 5400,
  status: 'active',
  phase: 1,
  profit_target: 8,
  max_daily_loss: 3,
  max_total_loss: 6,
  created_at: new Date().toISOString(),
};

export const mockMiniChallenge = {
  id: 'mini-challenge-123',
  user_id: 'test-user-123',
  challenge_type: 'mini',
  account_size: 1000,
  initial_balance: 1000,
  current_balance: 1080,
  status: 'completed',
  phase: 1,
  profit_target: 8,
  created_at: new Date().toISOString(),
  completed_at: new Date().toISOString(),
};

export const mockSecondChanceOffer = {
  id: 'second-chance-123',
  user_id: 'test-user-123',
  challenge_id: 'challenge-123',
  discount_percent: 50,
  valid_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  status: 'pending',
  created_at: new Date().toISOString(),
};

export const mockSubscription = {
  id: 'subscription-123',
  user_id: 'test-user-123',
  plan_type: 'monthly',
  price: 99,
  status: 'active',
  retry_credits: 3,
  current_period_start: new Date().toISOString(),
  current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  created_at: new Date().toISOString(),
};

export const mockExitIntentOffer = {
  id: 'exit-intent-123',
  user_id: 'test-user-123',
  offer_type: 'discount',
  discount_percent: 20,
  valid_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  status: 'pending',
  created_at: new Date().toISOString(),
};

export const mockTransaction = {
  id: 'transaction-123',
  user_id: 'test-user-123',
  transaction_type: 'CHALLENGE_PURCHASE',
  amount: 49,
  currency: 'USD',
  payment_method: 'stripe',
  payment_status: 'completed',
  created_at: new Date().toISOString(),
};

export const mockEmailLog = {
  id: 'email-log-123',
  user_id: 'test-user-123',
  email_type: 'challenge_completed',
  recipient: 'test@example.com',
  subject: 'Challenge Completed!',
  status: 'sent',
  sent_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
};

export const mockNotification = {
  id: 'notification-123',
  user_id: 'test-user-123',
  type: 'success',
  title: 'Challenge Completed',
  message: 'Congratulations! You have completed your challenge.',
  read: false,
  created_at: new Date().toISOString(),
};
