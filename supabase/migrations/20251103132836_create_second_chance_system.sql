/*
  # Second Chance System - Near-miss retries, pauses, VIP memberships, and educational reviews
  
  1. New Tables
    - `challenge_outcomes` - Records how a challenge concluded (profit, losses, reason)
    - `second_chance_offers` - Personalized retry/discount offers for near-misses
    - `challenge_pauses` - Temporary pause functionality for active challenges
    - `vip_memberships` - Premium membership tiers with enhanced benefits
    - `vip_usage_logs` - Tracks VIP benefit consumption per quarter
    - `checkout_addons` - VIP membership SKUs available during checkout
  
  2. Security
    - RLS enabled on all tables
    - Users can only view/modify their own data
    - Admins and service role have full access
  
  3. Features
    - Multiple offer types: near_miss, daily_breach, last_day, progress_preserve, discipline_discount
    - Single active pause constraint per challenge
    - Quarterly VIP benefit tracking
    - Default VIP tiers seeded: baseline, enhanced, elite
*/

-- ============================================================
-- 1. CHALLENGE_OUTCOMES TABLE
-- ============================================================
-- Records the final state when a challenge ends (pass, fail, or in-progress)
CREATE TABLE IF NOT EXISTS challenge_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_challenge_id uuid NOT NULL REFERENCES user_challenges(id) ON DELETE CASCADE,
  
  -- Outcome timing
  concluded_at timestamptz DEFAULT now(),
  
  -- Performance metrics at conclusion
  profit_percent decimal(7,3),
  max_daily_loss_percent decimal(7,3),
  max_total_loss_percent decimal(7,3),
  phase_reached integer DEFAULT 1,
  
  -- Reason for ending
  ended_reason text CHECK (ended_reason IN (
    'profit_target_reached',
    'daily_loss_breach',
    'max_loss_breach',
    'time_expired',
    'user_quit',
    'rule_violation',
    'manual_pass',
    'manual_fail'
  )),
  
  -- Additional context
  notes text,
  reviewed_by_admin boolean DEFAULT false,
  admin_notes text,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Ensure one outcome per challenge
  UNIQUE(user_challenge_id)
);

-- ============================================================
-- 2. SECOND_CHANCE_OFFERS TABLE
-- ============================================================
-- Personalized offers based on how close user came to passing
CREATE TABLE IF NOT EXISTS second_chance_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outcome_id uuid NOT NULL REFERENCES challenge_outcomes(id) ON DELETE CASCADE,
  
  -- Offer type
  offer_type text NOT NULL CHECK (offer_type IN (
    'near_miss',            -- Came very close to passing
    'daily_breach',         -- Only failed on daily loss limit
    'last_day',             -- Failed on last day of challenge
    'progress_preserve',    -- Save progress from failed attempt
    'discipline_discount'   -- Educational review + discount
  )),
  
  -- Offer details
  discount_percent decimal(5,2) DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  stricter_monitoring jsonb DEFAULT '{}',  -- Additional monitoring/rules for retry
  extension_days integer DEFAULT 0,         -- Extra days for retry
  
  -- Expiration and redemption
  expires_at timestamptz NOT NULL,
  redeemed_at timestamptz,
  
  -- Status tracking
  status text DEFAULT 'pending' CHECK (status IN (
    'pending',      -- Offer created, user hasn't seen it
    'viewed',       -- User has viewed the offer
    'accepted',     -- User accepted and redeemed
    'declined',     -- User explicitly declined
    'expired'       -- Offer expired without action
  )),
  
  -- Redemption details
  new_challenge_id uuid REFERENCES user_challenges(id) ON DELETE SET NULL,
  redemption_code text UNIQUE,
  
  -- Metadata
  offer_reason text,  -- Explanation of why this offer was given
  admin_override boolean DEFAULT false,
  created_by_admin_id uuid,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================
-- 3. CHALLENGE_PAUSES TABLE
-- ============================================================
-- Allow users to temporarily pause their challenges (e.g., vacation)
CREATE TABLE IF NOT EXISTS challenge_pauses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_challenge_id uuid NOT NULL REFERENCES user_challenges(id) ON DELETE CASCADE,
  
  -- Pause timing
  requested_at timestamptz DEFAULT now(),
  resumed_at timestamptz,
  expires_at timestamptz NOT NULL,  -- Auto-resume if not manually resumed
  
  -- Fee for pausing
  fee_amount decimal(10,2) DEFAULT 0,
  fee_paid boolean DEFAULT false,
  payment_id uuid,
  
  -- Status
  status text DEFAULT 'pending' CHECK (status IN (
    'pending',    -- Pause requested, awaiting approval/payment
    'active',     -- Challenge is currently paused
    'resumed',    -- Challenge has been resumed
    'expired',    -- Auto-resumed due to expiration
    'cancelled'   -- Pause request was cancelled
  )),
  
  -- Reason and notes
  reason text,
  admin_approved boolean DEFAULT false,
  admin_notes text,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================
-- 4. VIP_MEMBERSHIPS TABLE
-- ============================================================
-- Premium membership tiers with enhanced benefits
CREATE TABLE IF NOT EXISTS vip_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profile(user_id) ON DELETE CASCADE,
  
  -- Membership details
  tier text NOT NULL CHECK (tier IN (
    'baseline',   -- Entry level VIP
    'enhanced',   -- Mid-tier VIP
    'elite'       -- Top-tier VIP
  )),
  
  -- Timing
  purchased_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  
  -- Benefits configuration (JSON)
  included_benefits jsonb DEFAULT '{
    "priority_support": true,
    "educational_content": true,
    "advanced_analytics": false,
    "custom_rules": false,
    "dedicated_mentor": false
  }'::jsonb,
  
  -- Benefit limits
  free_retry_quota integer DEFAULT 0,          -- Number of free retries included
  loss_limit_modifier decimal(5,2) DEFAULT 0,  -- % adjustment to loss limits
  
  -- Status
  status text DEFAULT 'active' CHECK (status IN (
    'active',
    'expired',
    'cancelled',
    'suspended'
  )),
  
  -- Payment tracking
  payment_id uuid,
  price_paid decimal(10,2),
  
  -- Metadata
  notes text,
  admin_notes text,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================
-- 5. VIP_USAGE_LOGS TABLE
-- ============================================================
-- Track consumption of VIP benefits (e.g., free retries used)
CREATE TABLE IF NOT EXISTS vip_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vip_membership_id uuid NOT NULL REFERENCES vip_memberships(id) ON DELETE CASCADE,
  
  -- What benefit was used
  benefit_type text NOT NULL CHECK (benefit_type IN (
    'free_retry',
    'priority_support',
    'educational_access',
    'custom_rule_request',
    'mentor_session',
    'advanced_analytics'
  )),
  
  -- Usage details
  used_at timestamptz DEFAULT now(),
  related_challenge_id uuid REFERENCES user_challenges(id) ON DELETE SET NULL,
  
  -- Quarterly tracking for reporting
  quarter integer NOT NULL,  -- e.g., 1, 2, 3, 4
  year integer NOT NULL,
  
  -- Additional context
  quantity decimal(10,2) DEFAULT 1,  -- How much was consumed
  notes text,
  
  -- Timestamps
  created_at timestamptz DEFAULT now()
);

-- ============================================================
-- 6. CHECKOUT_ADDONS TABLE
-- ============================================================
-- VIP membership SKUs and other add-ons available during checkout
CREATE TABLE IF NOT EXISTS checkout_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Product details
  sku text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  
  -- Addon type
  addon_type text NOT NULL CHECK (addon_type IN (
    'vip_membership',
    'pause_package',
    'retry_bundle',
    'educational_course',
    'custom_rules'
  )),
  
  -- Pricing
  price decimal(10,2) NOT NULL,
  currency text DEFAULT 'USD',
  
  -- VIP-specific fields (if addon_type = 'vip_membership')
  vip_tier text CHECK (vip_tier IN ('baseline', 'enhanced', 'elite')),
  duration_months integer,
  
  -- Benefits configuration
  benefits jsonb DEFAULT '{}'::jsonb,
  
  -- Availability
  is_active boolean DEFAULT true,
  available_for_challenge_types text[],  -- Array of challenge codes, NULL = all
  
  -- Display
  display_order integer DEFAULT 0,
  badge_text text,  -- e.g., "BEST VALUE", "POPULAR"
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_challenge_outcomes_user_challenge ON challenge_outcomes(user_challenge_id);
CREATE INDEX IF NOT EXISTS idx_challenge_outcomes_concluded_at ON challenge_outcomes(concluded_at DESC);
CREATE INDEX IF NOT EXISTS idx_challenge_outcomes_ended_reason ON challenge_outcomes(ended_reason);

CREATE INDEX IF NOT EXISTS idx_second_chance_offers_outcome ON second_chance_offers(outcome_id);
CREATE INDEX IF NOT EXISTS idx_second_chance_offers_status ON second_chance_offers(status);
CREATE INDEX IF NOT EXISTS idx_second_chance_offers_expires_at ON second_chance_offers(expires_at);
CREATE INDEX IF NOT EXISTS idx_second_chance_offers_redemption_code ON second_chance_offers(redemption_code);

CREATE INDEX IF NOT EXISTS idx_challenge_pauses_user_challenge ON challenge_pauses(user_challenge_id);
CREATE INDEX IF NOT EXISTS idx_challenge_pauses_status ON challenge_pauses(status);
CREATE INDEX IF NOT EXISTS idx_challenge_pauses_requested_at ON challenge_pauses(requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_vip_memberships_user_id ON vip_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_vip_memberships_tier ON vip_memberships(tier);
CREATE INDEX IF NOT EXISTS idx_vip_memberships_status ON vip_memberships(status);
CREATE INDEX IF NOT EXISTS idx_vip_memberships_expires_at ON vip_memberships(expires_at);

CREATE INDEX IF NOT EXISTS idx_vip_usage_logs_membership ON vip_usage_logs(vip_membership_id);
CREATE INDEX IF NOT EXISTS idx_vip_usage_logs_quarter_year ON vip_usage_logs(year, quarter);
CREATE INDEX IF NOT EXISTS idx_vip_usage_logs_benefit_type ON vip_usage_logs(benefit_type);

CREATE INDEX IF NOT EXISTS idx_checkout_addons_sku ON checkout_addons(sku);
CREATE INDEX IF NOT EXISTS idx_checkout_addons_type ON checkout_addons(addon_type);
CREATE INDEX IF NOT EXISTS idx_checkout_addons_is_active ON checkout_addons(is_active);

-- ============================================================
-- CONSTRAINTS
-- ============================================================
-- Only one active pause per challenge at a time
CREATE UNIQUE INDEX idx_single_active_pause_per_challenge 
  ON challenge_pauses(user_challenge_id) 
  WHERE status IN ('pending', 'active');

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Challenge Outcomes
ALTER TABLE challenge_outcomes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own challenge outcomes"
  ON challenge_outcomes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_challenges
      WHERE user_challenges.id = challenge_outcomes.user_challenge_id
      AND user_challenges.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role has full access to challenge outcomes"
  ON challenge_outcomes FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Second Chance Offers
ALTER TABLE second_chance_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own second chance offers"
  ON second_chance_offers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM challenge_outcomes co
      JOIN user_challenges uc ON co.user_challenge_id = uc.id
      WHERE co.id = second_chance_offers.outcome_id
      AND uc.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own second chance offers"
  ON second_chance_offers FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM challenge_outcomes co
      JOIN user_challenges uc ON co.user_challenge_id = uc.id
      WHERE co.id = second_chance_offers.outcome_id
      AND uc.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM challenge_outcomes co
      JOIN user_challenges uc ON co.user_challenge_id = uc.id
      WHERE co.id = second_chance_offers.outcome_id
      AND uc.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role has full access to second chance offers"
  ON second_chance_offers FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Challenge Pauses
ALTER TABLE challenge_pauses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own challenge pauses"
  ON challenge_pauses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_challenges
      WHERE user_challenges.id = challenge_pauses.user_challenge_id
      AND user_challenges.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create challenge pauses"
  ON challenge_pauses FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_challenges
      WHERE user_challenges.id = challenge_pauses.user_challenge_id
      AND user_challenges.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own challenge pauses"
  ON challenge_pauses FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_challenges
      WHERE user_challenges.id = challenge_pauses.user_challenge_id
      AND user_challenges.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_challenges
      WHERE user_challenges.id = challenge_pauses.user_challenge_id
      AND user_challenges.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role has full access to challenge pauses"
  ON challenge_pauses FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- VIP Memberships
ALTER TABLE vip_memberships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own vip memberships"
  ON vip_memberships FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own vip memberships"
  ON vip_memberships FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own vip memberships"
  ON vip_memberships FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role has full access to vip memberships"
  ON vip_memberships FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- VIP Usage Logs
ALTER TABLE vip_usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own vip usage logs"
  ON vip_usage_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM vip_memberships
      WHERE vip_memberships.id = vip_usage_logs.vip_membership_id
      AND vip_memberships.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role has full access to vip usage logs"
  ON vip_usage_logs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Checkout Addons
ALTER TABLE checkout_addons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active checkout addons"
  ON checkout_addons FOR SELECT
  TO public
  USING (is_active = true);

CREATE POLICY "Service role has full access to checkout addons"
  ON checkout_addons FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- TRIGGERS
-- ============================================================

-- Auto-update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_challenge_outcomes_timestamp
  BEFORE UPDATE ON challenge_outcomes
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_second_chance_offers_timestamp
  BEFORE UPDATE ON second_chance_offers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_challenge_pauses_timestamp
  BEFORE UPDATE ON challenge_pauses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vip_memberships_timestamp
  BEFORE UPDATE ON vip_memberships
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_checkout_addons_timestamp
  BEFORE UPDATE ON checkout_addons
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Auto-generate redemption codes for second chance offers
CREATE OR REPLACE FUNCTION generate_redemption_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.redemption_code IS NULL THEN
    NEW.redemption_code := 'SC-' || upper(substring(md5(random()::text || clock_timestamp()::text), 1, 8));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_redemption_code
  BEFORE INSERT ON second_chance_offers
  FOR EACH ROW
  EXECUTE FUNCTION generate_redemption_code();

-- ============================================================
-- SEED DATA - Default VIP Tiers
-- ============================================================

-- Insert default VIP tier configurations
INSERT INTO checkout_addons (sku, name, description, addon_type, price, vip_tier, duration_months, benefits, display_order, badge_text) VALUES
  (
    'VIP-BASELINE-3M',
    'Baseline VIP - 3 Months',
    'Entry-level VIP membership with priority support and educational content',
    'vip_membership',
    99.00,
    'baseline',
    3,
    '{
      "priority_support": true,
      "educational_content": true,
      "advanced_analytics": false,
      "custom_rules": false,
      "dedicated_mentor": false,
      "free_retries": 1,
      "loss_limit_bonus": 0.5
    }'::jsonb,
    1,
    'STARTER'
  ),
  (
    'VIP-ENHANCED-6M',
    'Enhanced VIP - 6 Months',
    'Mid-tier VIP with advanced analytics and custom rule requests',
    'vip_membership',
    249.00,
    'enhanced',
    6,
    '{
      "priority_support": true,
      "educational_content": true,
      "advanced_analytics": true,
      "custom_rules": true,
      "dedicated_mentor": false,
      "free_retries": 2,
      "loss_limit_bonus": 1.0
    }'::jsonb,
    2,
    'POPULAR'
  ),
  (
    'VIP-ELITE-12M',
    'Elite VIP - 12 Months',
    'Premium VIP membership with dedicated mentor and all benefits',
    'vip_membership',
    499.00,
    'elite',
    12,
    '{
      "priority_support": true,
      "educational_content": true,
      "advanced_analytics": true,
      "custom_rules": true,
      "dedicated_mentor": true,
      "free_retries": 5,
      "loss_limit_bonus": 2.0
    }'::jsonb,
    3,
    'BEST VALUE'
  )
ON CONFLICT (sku) DO NOTHING;

-- ============================================================
-- HELPER FUNCTIONS
-- ============================================================

-- Function to check if user has active VIP membership
CREATE OR REPLACE FUNCTION has_active_vip_membership(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM vip_memberships
    WHERE user_id = p_user_id
    AND status = 'active'
    AND expires_at > now()
  );
END;
$$;

-- Function to get available free retries for user
CREATE OR REPLACE FUNCTION get_available_free_retries(p_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_quota integer := 0;
  v_used integer := 0;
BEGIN
  -- Get total quota from active memberships
  SELECT COALESCE(SUM(free_retry_quota), 0) INTO v_quota
  FROM vip_memberships
  WHERE user_id = p_user_id
  AND status = 'active'
  AND expires_at > now();
  
  -- Get used count
  SELECT COUNT(*) INTO v_used
  FROM vip_usage_logs vul
  JOIN vip_memberships vm ON vul.vip_membership_id = vm.id
  WHERE vm.user_id = p_user_id
  AND vul.benefit_type = 'free_retry'
  AND vm.status = 'active'
  AND vm.expires_at > now();
  
  RETURN GREATEST(v_quota - v_used, 0);
END;
$$;

-- Function to create second chance offer
CREATE OR REPLACE FUNCTION create_second_chance_offer(
  p_user_challenge_id uuid,
  p_offer_type text,
  p_discount_percent decimal,
  p_extension_days integer DEFAULT 0,
  p_expires_in_days integer DEFAULT 7
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_outcome_id uuid;
  v_offer_id uuid;
BEGIN
  -- Get or create outcome for this challenge
  INSERT INTO challenge_outcomes (user_challenge_id)
  VALUES (p_user_challenge_id)
  ON CONFLICT (user_challenge_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_outcome_id;
  
  -- Create the offer
  INSERT INTO second_chance_offers (
    outcome_id,
    offer_type,
    discount_percent,
    extension_days,
    expires_at,
    status
  ) VALUES (
    v_outcome_id,
    p_offer_type,
    p_discount_percent,
    p_extension_days,
    now() + (p_expires_in_days || ' days')::interval,
    'pending'
  )
  RETURNING id INTO v_offer_id;
  
  RETURN v_offer_id;
END;
$$;

-- ============================================================
-- VIEWS FOR ADMIN DASHBOARD
-- ============================================================

-- View combining challenge outcomes with user info
CREATE OR REPLACE VIEW admin_challenge_outcomes AS
SELECT 
  co.id,
  co.user_challenge_id,
  uc.user_id,
  up.email,
  up.first_name,
  up.last_name,
  uc.challenge_type,
  uc.account_size,
  uc.current_phase,
  co.concluded_at,
  co.profit_percent,
  co.max_daily_loss_percent,
  co.max_total_loss_percent,
  co.phase_reached,
  co.ended_reason,
  co.reviewed_by_admin,
  co.created_at
FROM challenge_outcomes co
JOIN user_challenges uc ON co.user_challenge_id = uc.id
JOIN user_profile up ON uc.user_id = up.user_id;

-- View for active second chance offers
CREATE OR REPLACE VIEW active_second_chance_offers AS
SELECT 
  sco.id,
  sco.outcome_id,
  sco.offer_type,
  sco.discount_percent,
  sco.extension_days,
  sco.expires_at,
  sco.status,
  sco.redemption_code,
  co.user_challenge_id,
  uc.user_id,
  up.email,
  up.first_name,
  up.last_name,
  sco.created_at
FROM second_chance_offers sco
JOIN challenge_outcomes co ON sco.outcome_id = co.id
JOIN user_challenges uc ON co.user_challenge_id = uc.id
JOIN user_profile up ON uc.user_id = up.user_id
WHERE sco.status IN ('pending', 'viewed')
AND sco.expires_at > now();

-- View for VIP membership summary
CREATE OR REPLACE VIEW vip_membership_summary AS
SELECT 
  vm.id,
  vm.user_id,
  up.email,
  up.first_name,
  up.last_name,
  vm.tier,
  vm.purchased_at,
  vm.expires_at,
  vm.status,
  vm.free_retry_quota,
  vm.loss_limit_modifier,
  COALESCE(
    (SELECT COUNT(*) FROM vip_usage_logs WHERE vip_membership_id = vm.id AND benefit_type = 'free_retry'),
    0
  ) as free_retries_used,
  vm.created_at
FROM vip_memberships vm
JOIN user_profile up ON vm.user_id = up.user_id;

-- Grant access to service role
GRANT SELECT ON admin_challenge_outcomes TO service_role;
GRANT SELECT ON active_second_chance_offers TO service_role;
GRANT SELECT ON vip_membership_summary TO service_role;
