/*
  # Subscription System

  1. New Tables
    - `subscription_products`
      - Product definitions (plans, pricing, duration)
      - Supports monthly/annual plans
      - Can filter by plan type and account size
    
    - `subscription_enrollments`
      - User subscription records
      - Tracks status, start/end dates, auto-renewal
      - Links to products and transactions
    
    - `subscription_benefits`
      - Benefit usage tracking
      - Tracks challenge fee waivers, retry usage
      - Handles both unlimited and capped benefits
    
    - `vip_memberships`
      - VIP tier memberships for second-chance features
      - Extended deadlines, increased loss limits
      - Links to subscription enrollments

  2. Security
    - RLS enabled on all tables
    - Users can only view their own data
    - Admins can view all

  3. Features
    - Flexible product catalog
    - Benefit consumption tracking
    - VIP tier management
    - Auto-expiry handling
    - Audit logging
*/

-- Subscription Products (SKU catalog)
CREATE TABLE IF NOT EXISTS subscription_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  
  -- Product Configuration
  plan_type text NOT NULL CHECK (plan_type IN ('basic', 'pro', 'vip', 'unlimited')),
  billing_period text NOT NULL CHECK (billing_period IN ('monthly', 'annual', 'lifetime')),
  price numeric NOT NULL,
  currency text DEFAULT 'USD',
  
  -- Product Filters
  applicable_challenge_types text[], -- null means all types
  applicable_account_sizes numeric[], -- null means all sizes
  
  -- Benefits Configuration
  benefits jsonb NOT NULL DEFAULT '{}', -- {fee_waiver: true, retries: 'unlimited' | number, vip_tier: 'gold' | 'platinum'}
  
  -- Status
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_subscription_products_plan_type ON subscription_products(plan_type);
CREATE INDEX idx_subscription_products_active ON subscription_products(is_active);

-- Enable RLS
ALTER TABLE subscription_products ENABLE ROW LEVEL SECURITY;

-- Anyone can view active products
CREATE POLICY "Anyone can view active subscription products"
  ON subscription_products FOR SELECT
  TO authenticated, anon
  USING (is_active = true);

-- Admins can manage products
CREATE POLICY "Admins can manage subscription products"
  ON subscription_products FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Subscription Enrollments (user subscriptions)
CREATE TABLE IF NOT EXISTS subscription_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  product_id uuid REFERENCES subscription_products(id) ON DELETE RESTRICT NOT NULL,
  transaction_id uuid REFERENCES transactions(id) ON DELETE SET NULL,
  
  -- Enrollment Status
  status text DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled', 'suspended')),
  
  -- Dates
  start_date timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  cancelled_at timestamptz,
  
  -- Renewal
  auto_renew boolean DEFAULT false,
  next_billing_date timestamptz,
  
  -- Metadata
  purchase_ip text,
  purchase_metadata jsonb,
  cancellation_reason text,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_subscription_enrollments_user_id ON subscription_enrollments(user_id);
CREATE INDEX idx_subscription_enrollments_status ON subscription_enrollments(status);
CREATE INDEX idx_subscription_enrollments_expires ON subscription_enrollments(expires_at);
CREATE INDEX idx_subscription_enrollments_product ON subscription_enrollments(product_id);

-- Enable RLS
ALTER TABLE subscription_enrollments ENABLE ROW LEVEL SECURITY;

-- Users can view own enrollments
CREATE POLICY "Users can view own subscription enrollments"
  ON subscription_enrollments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert own enrollments
CREATE POLICY "Users can insert own subscription enrollments"
  ON subscription_enrollments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admins can view all enrollments
CREATE POLICY "Admins can view all subscription enrollments"
  ON subscription_enrollments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Admins can manage enrollments
CREATE POLICY "Admins can manage subscription enrollments"
  ON subscription_enrollments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Subscription Benefits (benefit usage tracking)
CREATE TABLE IF NOT EXISTS subscription_benefits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid REFERENCES subscription_enrollments(id) ON DELETE CASCADE NOT NULL,
  user_challenge_id uuid REFERENCES user_challenges(id) ON DELETE SET NULL,
  
  -- Benefit Type
  benefit_type text NOT NULL CHECK (benefit_type IN ('fee_waiver', 'retry', 'vip_access', 'priority_support')),
  
  -- Usage Tracking
  usage_count integer DEFAULT 0,
  usage_limit integer, -- null means unlimited
  consumed_at timestamptz,
  
  -- Metadata
  metadata jsonb,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_subscription_benefits_enrollment ON subscription_benefits(enrollment_id);
CREATE INDEX idx_subscription_benefits_challenge ON subscription_benefits(user_challenge_id);
CREATE INDEX idx_subscription_benefits_type ON subscription_benefits(benefit_type);

-- Enable RLS
ALTER TABLE subscription_benefits ENABLE ROW LEVEL SECURITY;

-- Users can view benefits for their enrollments
CREATE POLICY "Users can view own subscription benefits"
  ON subscription_benefits FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM subscription_enrollments
      WHERE subscription_enrollments.id = subscription_benefits.enrollment_id
      AND subscription_enrollments.user_id = auth.uid()
    )
  );

-- Admins can view all benefits
CREATE POLICY "Admins can view all subscription benefits"
  ON subscription_benefits FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- VIP Memberships (second-chance features)
CREATE TABLE IF NOT EXISTS vip_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  enrollment_id uuid REFERENCES subscription_enrollments(id) ON DELETE CASCADE NOT NULL,
  
  -- VIP Tier
  tier text NOT NULL CHECK (tier IN ('gold', 'platinum', 'diamond')),
  
  -- Perks Configuration
  extended_deadline_days integer DEFAULT 0,
  increased_loss_limit_percent numeric DEFAULT 0,
  priority_support boolean DEFAULT true,
  dedicated_account_manager boolean DEFAULT false,
  
  -- Status
  status text DEFAULT 'active' CHECK (status IN ('active', 'expired', 'suspended')),
  expires_at timestamptz NOT NULL,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_vip_memberships_user_id ON vip_memberships(user_id);
CREATE INDEX idx_vip_memberships_enrollment ON vip_memberships(enrollment_id);
CREATE INDEX idx_vip_memberships_tier ON vip_memberships(tier);
CREATE INDEX idx_vip_memberships_status ON vip_memberships(status);

-- Enable RLS
ALTER TABLE vip_memberships ENABLE ROW LEVEL SECURITY;

-- Users can view own VIP memberships
CREATE POLICY "Users can view own vip memberships"
  ON vip_memberships FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins can view all VIP memberships
CREATE POLICY "Admins can view all vip memberships"
  ON vip_memberships FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Admins can manage VIP memberships
CREATE POLICY "Admins can manage vip memberships"
  ON vip_memberships FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- Add subscription tracking fields to user_challenges
ALTER TABLE user_challenges 
  ADD COLUMN IF NOT EXISTS enrollment_id uuid REFERENCES subscription_enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS retry_attempt integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS benefit_applied boolean DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_user_challenges_enrollment ON user_challenges(enrollment_id);

-- Update trigger for subscription tables
CREATE OR REPLACE FUNCTION update_subscription_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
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

CREATE TRIGGER update_vip_memberships_timestamp
  BEFORE UPDATE ON vip_memberships
  FOR EACH ROW
  EXECUTE FUNCTION update_subscription_timestamp();

-- Function to check active subscription for user
CREATE OR REPLACE FUNCTION get_active_subscription(p_user_id uuid, p_challenge_type text DEFAULT NULL, p_account_size numeric DEFAULT NULL)
RETURNS TABLE (
  enrollment_id uuid,
  product_id uuid,
  plan_type text,
  benefits jsonb,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    se.id as enrollment_id,
    se.product_id,
    sp.plan_type,
    sp.benefits,
    se.expires_at
  FROM subscription_enrollments se
  JOIN subscription_products sp ON sp.id = se.product_id
  WHERE se.user_id = p_user_id
    AND se.status = 'active'
    AND se.expires_at > now()
    AND (p_challenge_type IS NULL OR sp.applicable_challenge_types IS NULL OR p_challenge_type = ANY(sp.applicable_challenge_types))
    AND (p_account_size IS NULL OR sp.applicable_account_sizes IS NULL OR p_account_size = ANY(sp.applicable_account_sizes))
  ORDER BY se.expires_at DESC
  LIMIT 1;
END;
$$;

-- Function to consume a benefit
CREATE OR REPLACE FUNCTION consume_subscription_benefit(
  p_enrollment_id uuid,
  p_user_challenge_id uuid,
  p_benefit_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_benefit_record subscription_benefits%ROWTYPE;
  v_enrollment subscription_enrollments%ROWTYPE;
  v_product subscription_products%ROWTYPE;
  v_benefit_config jsonb;
  v_result jsonb;
BEGIN
  -- Get enrollment and verify it's active
  SELECT * INTO v_enrollment
  FROM subscription_enrollments
  WHERE id = p_enrollment_id
    AND status = 'active'
    AND expires_at > now();
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Subscription not found or expired');
  END IF;
  
  -- Get product and benefits
  SELECT * INTO v_product
  FROM subscription_products
  WHERE id = v_enrollment.product_id;
  
  -- Check if benefit exists and is available
  SELECT * INTO v_benefit_record
  FROM subscription_benefits
  WHERE enrollment_id = p_enrollment_id
    AND benefit_type = p_benefit_type
    AND (usage_limit IS NULL OR usage_count < usage_limit);
  
  -- If benefit doesn't exist, create it
  IF NOT FOUND THEN
    -- Get benefit limit from product config
    v_benefit_config := v_product.benefits->p_benefit_type;
    
    IF v_benefit_config IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Benefit not included in subscription');
    END IF;
    
    -- Create benefit record
    INSERT INTO subscription_benefits (enrollment_id, user_challenge_id, benefit_type, usage_count, usage_limit)
    VALUES (
      p_enrollment_id,
      p_user_challenge_id,
      p_benefit_type,
      1,
      CASE 
        WHEN v_benefit_config::text = '"unlimited"' THEN NULL
        ELSE (v_benefit_config)::integer
      END
    )
    RETURNING * INTO v_benefit_record;
  ELSE
    -- Increment usage count
    UPDATE subscription_benefits
    SET usage_count = usage_count + 1,
        user_challenge_id = p_user_challenge_id,
        consumed_at = now()
    WHERE id = v_benefit_record.id
    RETURNING * INTO v_benefit_record;
  END IF;
  
  v_result := jsonb_build_object(
    'success', true,
    'benefit_id', v_benefit_record.id,
    'usage_count', v_benefit_record.usage_count,
    'usage_limit', v_benefit_record.usage_limit,
    'is_unlimited', v_benefit_record.usage_limit IS NULL
  );
  
  RETURN v_result;
END;
$$;

-- Function to expire subscriptions (to be called by scheduled job)
CREATE OR REPLACE FUNCTION expire_subscriptions()
RETURNS TABLE (
  expired_count integer,
  expired_ids uuid[]
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_expired_ids uuid[];
  v_count integer;
BEGIN
  -- Update expired enrollments
  WITH expired AS (
    UPDATE subscription_enrollments
    SET status = 'expired',
        updated_at = now()
    WHERE status = 'active'
      AND expires_at <= now()
    RETURNING id
  )
  SELECT array_agg(id), count(*)
  INTO v_expired_ids, v_count
  FROM expired;
  
  -- Expire associated VIP memberships
  UPDATE vip_memberships
  SET status = 'expired',
      updated_at = now()
  WHERE enrollment_id = ANY(v_expired_ids)
    AND status = 'active';
  
  RETURN QUERY SELECT v_count, v_expired_ids;
END;
$$;

-- Insert default subscription products
INSERT INTO subscription_products (sku, name, description, plan_type, billing_period, price, benefits) VALUES
  -- Basic Monthly Plan
  ('SUB-BASIC-MONTHLY', 'Basic Monthly', 'Monthly subscription with 3 retries per account size', 'basic', 'monthly', 49.99, 
   '{"fee_waiver": true, "retries": 3}'::jsonb),
  
  -- Pro Monthly Plan
  ('SUB-PRO-MONTHLY', 'Pro Monthly', 'Monthly subscription with unlimited retries', 'pro', 'monthly', 99.99, 
   '{"fee_waiver": true, "retries": "unlimited"}'::jsonb),
  
  -- VIP Gold Annual Plan
  ('SUB-VIP-GOLD-ANNUAL', 'VIP Gold Annual', 'Annual VIP membership with gold-tier perks', 'vip', 'annual', 999.99, 
   '{"fee_waiver": true, "retries": "unlimited", "vip_tier": "gold", "extended_deadline_days": 7, "increased_loss_limit": 1.0}'::jsonb),
  
  -- VIP Platinum Annual Plan
  ('SUB-VIP-PLATINUM-ANNUAL', 'VIP Platinum Annual', 'Annual VIP membership with platinum-tier perks', 'vip', 'annual', 1999.99, 
   '{"fee_waiver": true, "retries": "unlimited", "vip_tier": "platinum", "extended_deadline_days": 14, "increased_loss_limit": 2.0}'::jsonb),
  
  -- Unlimited Lifetime Plan
  ('SUB-UNLIMITED-LIFETIME', 'Unlimited Lifetime', 'One-time payment for lifetime unlimited retries', 'unlimited', 'lifetime', 2999.99, 
   '{"fee_waiver": true, "retries": "unlimited"}'::jsonb)
ON CONFLICT (sku) DO NOTHING;
