/*
  # Subscription Plan Schema

  1. New Tables
    - `subscription_products`
      - Stores subscription plan details (monthly, quarterly, VIP)
      - Includes pricing, account sizes, duration, and retry policies
    
    - `subscription_enrollments`
      - Tracks user subscription purchases
      - Links users to subscription products with payment tracking
      - Manages subscription lifecycle (purchased, active, expired, cancelled)
    
    - `subscription_benefits`
      - Tracks usage of subscription benefits
      - Unlimited retries, extended deadlines, etc.

  2. Security
    - RLS enabled on all tables
    - Users can view/manage their own enrollments
    - Admins can view all subscriptions
    - Service role has full access

  3. Features
    - Support for monthly and quarterly subscriptions
    - VIP tier subscriptions with premium features
    - Flexible retry policies stored as JSONB
    - Account size constraints (≥$5k)
    - Automatic expiry calculation based on duration
*/

-- ============================================================
-- 1. SUBSCRIPTION PRODUCTS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS subscription_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  plan_type TEXT NOT NULL CHECK (plan_type IN ('classic_monthly', 'classic_quarterly', 'vip')),
  account_size NUMERIC NOT NULL CHECK (account_size >= 5000),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  price_usd NUMERIC(10,2) NOT NULL CHECK (price_usd >= 0),
  retry_policy JSONB DEFAULT '{"unlimited_retries": true, "same_account_size": true}'::jsonb,
  is_active BOOLEAN DEFAULT true,
  description TEXT,
  features JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for subscription_products
CREATE INDEX IF NOT EXISTS idx_subscription_products_plan_type ON subscription_products(plan_type);
CREATE INDEX IF NOT EXISTS idx_subscription_products_account_size ON subscription_products(account_size);
CREATE INDEX IF NOT EXISTS idx_subscription_products_active ON subscription_products(is_active);
CREATE INDEX IF NOT EXISTS idx_subscription_products_price ON subscription_products(price_usd);

-- Enable RLS
ALTER TABLE subscription_products ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subscription_products
CREATE POLICY "Anyone can view active subscription products"
  ON subscription_products FOR SELECT
  TO authenticated, anon
  USING (is_active = true);

CREATE POLICY "Service role can manage subscription products"
  ON subscription_products FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- 2. SUBSCRIPTION ENROLLMENTS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS subscription_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES subscription_products(id) ON DELETE RESTRICT NOT NULL,
  purchased_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled', 'pending')),
  payment_reference TEXT,
  payment_amount NUMERIC(10,2),
  payment_method TEXT,
  auto_renew BOOLEAN DEFAULT false,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for subscription_enrollments
CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_user_id ON subscription_enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_product_id ON subscription_enrollments(product_id);
CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_status ON subscription_enrollments(status);
CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_expires_at ON subscription_enrollments(expires_at);
CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_purchased_at ON subscription_enrollments(purchased_at);

-- Enable RLS
ALTER TABLE subscription_enrollments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subscription_enrollments
CREATE POLICY "Users can view own subscription enrollments"
  ON subscription_enrollments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own subscription enrollments"
  ON subscription_enrollments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own subscription enrollments"
  ON subscription_enrollments FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all subscription enrollments"
  ON subscription_enrollments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles
      WHERE admin_roles.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage subscription enrollments"
  ON subscription_enrollments FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- 3. SUBSCRIPTION BENEFITS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS subscription_benefits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID REFERENCES subscription_enrollments(id) ON DELETE CASCADE NOT NULL,
  benefit_type TEXT NOT NULL CHECK (benefit_type IN ('unlimited_retries', 'extended_deadline', 'priority_support', 'vip_coaching', 'advanced_analytics', 'custom_rules')),
  usage_limit INTEGER, -- NULL means unlimited
  used_count INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(enrollment_id, benefit_type)
);

-- Create indexes for subscription_benefits
CREATE INDEX IF NOT EXISTS idx_subscription_benefits_enrollment_id ON subscription_benefits(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_subscription_benefits_benefit_type ON subscription_benefits(benefit_type);

-- Enable RLS
ALTER TABLE subscription_benefits ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subscription_benefits
CREATE POLICY "Users can view own subscription benefits"
  ON subscription_benefits FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM subscription_enrollments se
      WHERE se.id = subscription_benefits.enrollment_id
      AND se.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own subscription benefits"
  ON subscription_benefits FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM subscription_enrollments se
      WHERE se.id = subscription_benefits.enrollment_id
      AND se.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM subscription_enrollments se
      WHERE se.id = subscription_benefits.enrollment_id
      AND se.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all subscription benefits"
  ON subscription_benefits FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles
      WHERE admin_roles.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage subscription benefits"
  ON subscription_benefits FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- 4. TRIGGER FUNCTIONS
-- ============================================================

-- Function to set expires_at based on duration_days
CREATE OR REPLACE FUNCTION set_subscription_expiry()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.expires_at IS NULL THEN
    SELECT purchased_at + (duration_days || ' days')::interval
    INTO NEW.expires_at
    FROM subscription_products
    WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_subscription_expiry_trigger
  BEFORE INSERT ON subscription_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION set_subscription_expiry();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_subscription_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_subscription_products_timestamp
  BEFORE UPDATE ON subscription_products
  FOR EACH ROW
  EXECUTE FUNCTION update_subscription_timestamp();

CREATE TRIGGER update_subscription_enrollments_timestamp
  BEFORE UPDATE ON subscription_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION update_subscription_timestamp();

CREATE TRIGGER update_subscription_benefits_timestamp
  BEFORE UPDATE ON subscription_benefits
  FOR EACH ROW
  EXECUTE FUNCTION update_subscription_timestamp();

-- ============================================================
-- 5. SEED SUBSCRIPTION PRODUCTS
-- ============================================================

-- Classic Monthly Plans (30 days)
INSERT INTO subscription_products (name, plan_type, account_size, duration_days, price_usd, retry_policy, description, features) VALUES
  ('Classic Monthly - $5K', 'classic_monthly', 5000, 30, 97.00, 
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   'Monthly subscription with unlimited retries for $5K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support"]'::jsonb),
  
  ('Classic Monthly - $10K', 'classic_monthly', 10000, 30, 147.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   'Monthly subscription with unlimited retries for $10K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support"]'::jsonb),
  
  ('Classic Monthly - $25K', 'classic_monthly', 25000, 30, 247.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   'Monthly subscription with unlimited retries for $25K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support"]'::jsonb),
  
  ('Classic Monthly - $50K', 'classic_monthly', 50000, 30, 347.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   'Monthly subscription with unlimited retries for $50K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support"]'::jsonb),
  
  ('Classic Monthly - $100K', 'classic_monthly', 100000, 30, 447.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   'Monthly subscription with unlimited retries for $100K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support"]'::jsonb),
  
  ('Classic Monthly - $200K', 'classic_monthly', 200000, 30, 597.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   'Monthly subscription with unlimited retries for $200K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support"]'::jsonb)
ON CONFLICT DO NOTHING;

-- Classic Quarterly Plans (90 days)
INSERT INTO subscription_products (name, plan_type, account_size, duration_days, price_usd, retry_policy, description, features) VALUES
  ('Classic Quarterly - $5K', 'classic_quarterly', 5000, 90, 247.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   '3-month subscription with unlimited retries for $5K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support", "15% savings"]'::jsonb),
  
  ('Classic Quarterly - $10K', 'classic_quarterly', 10000, 90, 347.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   '3-month subscription with unlimited retries for $10K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support", "21% savings"]'::jsonb),
  
  ('Classic Quarterly - $25K', 'classic_quarterly', 25000, 90, 597.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   '3-month subscription with unlimited retries for $25K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support", "19% savings"]'::jsonb),
  
  ('Classic Quarterly - $50K', 'classic_quarterly', 50000, 90, 847.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   '3-month subscription with unlimited retries for $50K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support", "18% savings"]'::jsonb),
  
  ('Classic Quarterly - $100K', 'classic_quarterly', 100000, 90, 1097.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   '3-month subscription with unlimited retries for $100K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support", "18% savings"]'::jsonb),
  
  ('Classic Quarterly - $200K', 'classic_quarterly', 200000, 90, 1497.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0}'::jsonb,
   '3-month subscription with unlimited retries for $200K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Standard support", "16% savings"]'::jsonb)
ON CONFLICT DO NOTHING;

-- VIP Plans (30 days)
INSERT INTO subscription_products (name, plan_type, account_size, duration_days, price_usd, retry_policy, description, features) VALUES
  ('VIP - $25K', 'vip', 25000, 30, 997.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0, "extended_deadline_days": 30}'::jsonb,
   'VIP subscription with premium benefits for $25K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Priority support", "VIP coaching", "Extended deadlines", "Advanced analytics"]'::jsonb),
  
  ('VIP - $50K', 'vip', 50000, 30, 1497.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0, "extended_deadline_days": 30}'::jsonb,
   'VIP subscription with premium benefits for $50K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Priority support", "VIP coaching", "Extended deadlines", "Advanced analytics"]'::jsonb),
  
  ('VIP - $100K', 'vip', 100000, 30, 1997.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0, "extended_deadline_days": 30}'::jsonb,
   'VIP subscription with premium benefits for $100K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Priority support", "VIP coaching", "Extended deadlines", "Advanced analytics", "Custom rules"]'::jsonb),
  
  ('VIP - $200K', 'vip', 200000, 30, 2997.00,
   '{"unlimited_retries": true, "same_account_size": true, "retry_cooling_period_hours": 0, "extended_deadline_days": 30}'::jsonb,
   'VIP subscription with premium benefits for $200K accounts',
   '["Unlimited retries", "Same account size", "Instant retry", "Priority support", "VIP coaching", "Extended deadlines", "Advanced analytics", "Custom rules", "Dedicated account manager"]'::jsonb)
ON CONFLICT DO NOTHING;

-- ============================================================
-- 6. ADMIN HELPER FUNCTIONS
-- ============================================================

-- Function to get active subscriptions for a user
CREATE OR REPLACE FUNCTION get_user_active_subscriptions(p_user_id UUID)
RETURNS TABLE (
  enrollment_id UUID,
  product_name TEXT,
  plan_type TEXT,
  account_size NUMERIC,
  purchased_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  days_remaining INTEGER,
  status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    se.id as enrollment_id,
    sp.name as product_name,
    sp.plan_type,
    sp.account_size,
    se.purchased_at,
    se.expires_at,
    EXTRACT(DAY FROM (se.expires_at - NOW()))::INTEGER as days_remaining,
    se.status
  FROM subscription_enrollments se
  JOIN subscription_products sp ON sp.id = se.product_id
  WHERE se.user_id = p_user_id
  AND se.status = 'active'
  AND se.expires_at > NOW()
  ORDER BY se.expires_at DESC;
END;
$$;

-- Function to get all enrollments for admin panel
CREATE OR REPLACE FUNCTION get_all_subscription_enrollments_for_admin()
RETURNS TABLE (
  enrollment_id UUID,
  user_id UUID,
  user_email TEXT,
  product_name TEXT,
  plan_type TEXT,
  account_size NUMERIC,
  price_usd NUMERIC,
  purchased_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  status TEXT,
  payment_reference TEXT,
  auto_renew BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if user is admin
  IF NOT EXISTS (SELECT 1 FROM admin_roles WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  RETURN QUERY
  SELECT 
    se.id as enrollment_id,
    se.user_id,
    au.email::TEXT as user_email,
    sp.name as product_name,
    sp.plan_type,
    sp.account_size,
    sp.price_usd,
    se.purchased_at,
    se.expires_at,
    se.status,
    se.payment_reference,
    se.auto_renew
  FROM subscription_enrollments se
  JOIN subscription_products sp ON sp.id = se.product_id
  LEFT JOIN auth.users au ON au.id = se.user_id
  ORDER BY se.purchased_at DESC;
END;
$$;

-- Function to check if user has active subscription for account size
CREATE OR REPLACE FUNCTION check_user_subscription_for_account_size(p_user_id UUID, p_account_size NUMERIC)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM subscription_enrollments se
    JOIN subscription_products sp ON sp.id = se.product_id
    WHERE se.user_id = p_user_id
    AND sp.account_size = p_account_size
    AND se.status = 'active'
    AND se.expires_at > NOW()
  );
END;
$$;

-- Function to extend billing summary with subscription data
CREATE OR REPLACE FUNCTION get_billing_summary_with_subscriptions(p_user_id UUID)
RETURNS TABLE (
  total_spent NUMERIC,
  total_payouts NUMERIC,
  total_refunds NUMERIC,
  transaction_count BIGINT,
  last_transaction_date TIMESTAMPTZ,
  active_subscriptions_count BIGINT,
  total_subscription_spend NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(SUM(CASE WHEN t.transaction_type = 'CHALLENGE_PURCHASE' THEN t.amount ELSE 0 END), 0) as total_spent,
    COALESCE(SUM(CASE WHEN t.transaction_type = 'PAYOUT' THEN t.amount ELSE 0 END), 0) as total_payouts,
    COALESCE(SUM(CASE WHEN t.transaction_type = 'REFUND' THEN t.refund_amount ELSE 0 END), 0) as total_refunds,
    COUNT(t.*)::BIGINT as transaction_count,
    MAX(t.created_at) as last_transaction_date,
    COUNT(DISTINCT se.id)::BIGINT as active_subscriptions_count,
    COALESCE(SUM(se.payment_amount), 0) as total_subscription_spend
  FROM transactions t
  FULL OUTER JOIN subscription_enrollments se ON se.user_id = p_user_id AND se.status = 'active'
  WHERE (t.user_id = p_user_id AND t.payment_status = 'completed')
  OR se.user_id = p_user_id;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_user_active_subscriptions(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_all_subscription_enrollments_for_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION check_user_subscription_for_account_size(UUID, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION get_billing_summary_with_subscriptions(UUID) TO authenticated;

-- ============================================================
-- 7. VIEWS FOR ADMIN REPORTING
-- ============================================================

-- View: Active subscriptions with user details
CREATE OR REPLACE VIEW active_subscription_enrollments AS
SELECT 
  se.id as enrollment_id,
  se.user_id,
  au.email as user_email,
  au.raw_user_meta_data->>'full_name' as user_name,
  sp.name as product_name,
  sp.plan_type,
  sp.account_size,
  sp.price_usd,
  se.purchased_at,
  se.expires_at,
  EXTRACT(DAY FROM (se.expires_at - NOW()))::INTEGER as days_remaining,
  se.status,
  se.payment_reference,
  se.auto_renew
FROM subscription_enrollments se
JOIN subscription_products sp ON sp.id = se.product_id
LEFT JOIN auth.users au ON au.id = se.user_id
WHERE se.status = 'active'
AND se.expires_at > NOW();

-- View: Subscription revenue summary
CREATE OR REPLACE VIEW subscription_revenue_summary AS
SELECT 
  sp.plan_type,
  sp.account_size,
  COUNT(se.id) as enrollment_count,
  SUM(se.payment_amount) as total_revenue,
  AVG(se.payment_amount) as avg_payment,
  COUNT(CASE WHEN se.status = 'active' THEN 1 END) as active_count,
  COUNT(CASE WHEN se.status = 'expired' THEN 1 END) as expired_count,
  COUNT(CASE WHEN se.status = 'cancelled' THEN 1 END) as cancelled_count
FROM subscription_enrollments se
JOIN subscription_products sp ON sp.id = se.product_id
GROUP BY sp.plan_type, sp.account_size
ORDER BY sp.plan_type, sp.account_size;

-- Grant access to views
GRANT SELECT ON active_subscription_enrollments TO authenticated;
GRANT SELECT ON subscription_revenue_summary TO authenticated;

-- ============================================================
-- 8. COMMENTS FOR DOCUMENTATION
-- ============================================================

COMMENT ON TABLE subscription_products IS 'Stores subscription plan offerings with pricing and features';
COMMENT ON TABLE subscription_enrollments IS 'Tracks user subscription purchases and lifecycle';
COMMENT ON TABLE subscription_benefits IS 'Manages subscription benefit usage tracking';

COMMENT ON COLUMN subscription_products.retry_policy IS 'JSONB containing retry rules: unlimited_retries, same_account_size, retry_cooling_period_hours, extended_deadline_days';
COMMENT ON COLUMN subscription_products.features IS 'JSONB array of feature strings for display';

COMMENT ON COLUMN subscription_enrollments.expires_at IS 'Automatically calculated from purchased_at + duration_days';
COMMENT ON COLUMN subscription_enrollments.metadata IS 'Additional enrollment data like referral source, promotional details';

COMMENT ON COLUMN subscription_benefits.usage_limit IS 'NULL means unlimited usage, otherwise specifies the maximum allowed uses';
COMMENT ON COLUMN subscription_benefits.used_count IS 'Current usage count, incremented each time benefit is used';
