/*
  # Subscription System

  1. New Tables
    - `subscriptions`
      - User subscription plans with monthly/3-month duration
      - VIP and standard tiers
      - Unlimited retry tracking
      - Benefit management
    
    - `subscription_plans`
      - Available subscription plans
      - Pricing and benefits configuration
    
  2. Security
    - RLS enabled
    - Users can only view their own subscriptions
    - Admins can view all

  3. Features
    - Multiple plan tiers
    - Retry tracking
    - Auto-renewal support
    - Benefit management
*/

-- Create subscription_plans table
CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code text UNIQUE NOT NULL,
  plan_name text NOT NULL,
  description text,
  duration_months integer NOT NULL CHECK (duration_months > 0),
  monthly_price numeric NOT NULL,
  total_price numeric NOT NULL,
  discount_percentage numeric DEFAULT 0,
  tier text NOT NULL CHECK (tier IN ('STANDARD', 'VIP', 'ELITE')),
  unlimited_retries boolean DEFAULT false,
  max_retries integer,
  included_challenges integer DEFAULT 1,
  included_benefits jsonb DEFAULT '[]'::jsonb,
  features jsonb DEFAULT '[]'::jsonb,
  is_active boolean DEFAULT true,
  is_featured boolean DEFAULT false,
  display_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  plan_id uuid REFERENCES subscription_plans(id) NOT NULL,
  plan_code text NOT NULL,
  
  -- Subscription Status
  status text DEFAULT 'active' CHECK (status IN (
    'active',
    'cancelled',
    'expired',
    'paused',
    'pending'
  )),
  
  -- Duration
  start_date timestamptz DEFAULT now(),
  end_date timestamptz NOT NULL,
  cancelled_at timestamptz,
  
  -- Pricing
  amount_paid numeric NOT NULL,
  currency text DEFAULT 'USD',
  payment_method text,
  transaction_id text,
  
  -- Usage Tracking
  retries_used integer DEFAULT 0,
  unlimited_retries boolean DEFAULT false,
  max_retries integer,
  challenges_used integer DEFAULT 0,
  included_challenges integer DEFAULT 1,
  
  -- Benefits & Features
  included_benefits jsonb DEFAULT '[]'::jsonb,
  features jsonb DEFAULT '[]'::jsonb,
  
  -- Auto-renewal
  auto_renew boolean DEFAULT false,
  renewal_date timestamptz,
  
  -- Metadata
  notes text,
  admin_notes text,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subscription_plans
CREATE POLICY "Anyone can view active subscription plans"
  ON subscription_plans
  FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage subscription plans"
  ON subscription_plans
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- RLS Policies for subscriptions
CREATE POLICY "Users can view own subscriptions"
  ON subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own subscriptions"
  ON subscriptions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own subscriptions"
  ON subscriptions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all subscriptions"
  ON subscriptions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

CREATE POLICY "Admins can manage subscriptions"
  ON subscriptions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_subscription_plans_active ON subscription_plans(is_active);
CREATE INDEX IF NOT EXISTS idx_subscription_plans_tier ON subscription_plans(tier);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_end_date ON subscriptions(end_date);

-- Update trigger for subscriptions
CREATE TRIGGER update_subscriptions_timestamp
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_contract_timestamp();

CREATE TRIGGER update_subscription_plans_timestamp
  BEFORE UPDATE ON subscription_plans
  FOR EACH ROW
  EXECUTE FUNCTION update_contract_timestamp();

-- Function to check subscription expiry
CREATE OR REPLACE FUNCTION check_subscription_expiry()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE subscriptions
  SET status = 'expired'
  WHERE status = 'active'
  AND end_date < now();
END;
$$;

-- Function to get user active subscriptions
CREATE OR REPLACE FUNCTION get_user_active_subscriptions(p_user_id uuid)
RETURNS TABLE (
  subscription_id uuid,
  plan_name text,
  plan_code text,
  tier text,
  status text,
  start_date timestamptz,
  end_date timestamptz,
  retries_used integer,
  unlimited_retries boolean,
  max_retries integer,
  challenges_used integer,
  included_challenges integer,
  included_benefits jsonb,
  features jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    s.id as subscription_id,
    sp.plan_name,
    s.plan_code,
    sp.tier,
    s.status,
    s.start_date,
    s.end_date,
    s.retries_used,
    s.unlimited_retries,
    s.max_retries,
    s.challenges_used,
    s.included_challenges,
    s.included_benefits,
    s.features
  FROM subscriptions s
  JOIN subscription_plans sp ON s.plan_id = sp.id
  WHERE s.user_id = p_user_id
  AND s.status = 'active'
  ORDER BY s.created_at DESC;
END;
$$;

-- Insert default subscription plans
INSERT INTO subscription_plans (
  plan_code,
  plan_name,
  description,
  duration_months,
  monthly_price,
  total_price,
  discount_percentage,
  tier,
  unlimited_retries,
  max_retries,
  included_challenges,
  included_benefits,
  features,
  is_active,
  is_featured,
  display_order
) VALUES
  -- Standard Monthly Plan
  (
    'STANDARD_MONTHLY',
    'Standard Monthly',
    'Perfect for traders who want flexibility with monthly unlimited retries',
    1,
    49.99,
    49.99,
    0,
    'STANDARD',
    true,
    NULL,
    1,
    '["Unlimited retries on one challenge", "Monthly billing", "Cancel anytime", "Full platform access"]'::jsonb,
    '["unlimited_retries", "monthly_billing", "standard_support"]'::jsonb,
    true,
    false,
    1
  ),
  -- Standard 3-Month Plan
  (
    'STANDARD_3MONTH',
    'Standard 3-Month',
    'Save 20% with our quarterly plan featuring unlimited retries',
    3,
    39.99,
    119.97,
    20,
    'STANDARD',
    true,
    NULL,
    1,
    '["Unlimited retries on one challenge", "3-month commitment", "20% discount", "Full platform access"]'::jsonb,
    '["unlimited_retries", "quarterly_billing", "standard_support", "discount_20"]'::jsonb,
    true,
    true,
    2
  ),
  -- VIP Monthly Plan
  (
    'VIP_MONTHLY',
    'VIP Monthly',
    'Premium features with priority support and unlimited retries',
    1,
    99.99,
    99.99,
    0,
    'VIP',
    true,
    NULL,
    2,
    '["Unlimited retries on two challenges", "Priority support", "Monthly billing", "VIP Discord access", "Trading signals"]'::jsonb,
    '["unlimited_retries", "monthly_billing", "priority_support", "vip_discord", "trading_signals", "2_challenges"]'::jsonb,
    true,
    false,
    3
  ),
  -- VIP 3-Month Plan
  (
    'VIP_3MONTH',
    'VIP 3-Month',
    'Best value VIP plan with all premium features and 25% savings',
    3,
    74.99,
    224.97,
    25,
    'VIP',
    true,
    NULL,
    2,
    '["Unlimited retries on two challenges", "Priority support", "3-month commitment", "VIP Discord access", "Trading signals", "25% discount"]'::jsonb,
    '["unlimited_retries", "quarterly_billing", "priority_support", "vip_discord", "trading_signals", "2_challenges", "discount_25"]'::jsonb,
    true,
    true,
    4
  )
ON CONFLICT (plan_code) DO NOTHING;
