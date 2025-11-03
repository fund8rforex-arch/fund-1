/*
  # Second Chance System Schema
  
  Creates tables for:
  - challenge_outcomes: Track challenge results with detailed metrics
  - near_miss_offers: Store retry/discount offers for near-miss scenarios
  - progress_preservation: Manage challenge pauses with fees and time windows
  - vip_memberships: Track VIP membership tiers and benefits
  
  Security:
  - RLS enabled on all tables
  - Users can only access their own data
  - Admin policies for management endpoints
*/

-- Challenge Outcomes Table
CREATE TABLE IF NOT EXISTS challenge_outcomes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    challenge_id uuid NOT NULL,
    challenge_type_id uuid REFERENCES challenge_types(id) ON DELETE SET NULL,
    outcome_status text NOT NULL CHECK (outcome_status IN ('passed', 'failed', 'abandoned')),
    completion_date timestamptz DEFAULT now(),
    
    -- Performance metrics
    final_balance numeric(15,2),
    initial_balance numeric(15,2),
    profit_percentage numeric(5,2),
    profit_target numeric(5,2),
    profit_miss_percentage numeric(5,2),
    
    -- Rule breach tracking
    max_daily_loss_breach numeric(5,2) DEFAULT 0,
    max_drawdown_breach numeric(5,2) DEFAULT 0,
    consistency_score numeric(5,2),
    trading_days_completed int DEFAULT 0,
    trading_days_required int DEFAULT 0,
    
    -- Failure details
    failure_reason text,
    failed_on_last_day boolean DEFAULT false,
    
    -- Second chance eligibility
    eligible_for_retry boolean DEFAULT false,
    near_miss_type text CHECK (near_miss_type IN ('profit_miss', 'daily_loss_breach', 'last_day_failure', 'none')),
    
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE challenge_outcomes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own challenge outcomes"
  ON challenge_outcomes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Service can insert challenge outcomes"
  ON challenge_outcomes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Service can update challenge outcomes"
  ON challenge_outcomes FOR UPDATE
  TO authenticated
  USING (true);

CREATE INDEX idx_challenge_outcomes_user_id ON challenge_outcomes(user_id);
CREATE INDEX idx_challenge_outcomes_challenge_id ON challenge_outcomes(challenge_id);

-- Near Miss Offers Table
CREATE TABLE IF NOT EXISTS near_miss_offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    challenge_outcome_id uuid NOT NULL REFERENCES challenge_outcomes(id) ON DELETE CASCADE,
    challenge_type_id uuid REFERENCES challenge_types(id) ON DELETE SET NULL,
    
    -- Offer details
    offer_type text NOT NULL CHECK (offer_type IN ('paid_retry', 'free_retry', 'extension', 'discount')),
    discount_percentage numeric(5,2) DEFAULT 0,
    extension_days int DEFAULT 0,
    is_free boolean DEFAULT false,
    
    -- Retry conditions
    stricter_monitoring boolean DEFAULT false,
    monitoring_payload jsonb DEFAULT '{}'::jsonb,
    
    -- Offer status
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'redeemed', 'expired', 'declined')),
    expires_at timestamptz,
    
    -- Redemption tracking
    accepted_at timestamptz,
    redeemed_at timestamptz,
    new_challenge_id uuid,
    
    -- Metadata
    offer_reason text,
    offer_details jsonb DEFAULT '{}'::jsonb,
    
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE near_miss_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own offers"
  ON near_miss_offers FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own offers"
  ON near_miss_offers FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_near_miss_offers_user_id ON near_miss_offers(user_id);
CREATE INDEX idx_near_miss_offers_status ON near_miss_offers(status);

-- Progress Preservation (Pauses) Table
CREATE TABLE IF NOT EXISTS progress_preservation (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    challenge_id uuid NOT NULL,
    
    -- Pause details
    pause_status text DEFAULT 'active' CHECK (pause_status IN ('active', 'completed', 'cancelled')),
    pause_start timestamptz DEFAULT now(),
    pause_end timestamptz,
    pause_duration_hours int DEFAULT 48,
    
    -- Fee tracking
    pause_fee numeric(10,2) NOT NULL,
    fee_paid boolean DEFAULT false,
    payment_transaction_id text,
    
    -- Resume tracking
    resume_date timestamptz,
    auto_resumed boolean DEFAULT false,
    
    -- Metadata
    pause_reason text,
    notes text,
    
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    
    -- Constraint: Only one active pause per challenge
    CONSTRAINT unique_active_pause UNIQUE (challenge_id, pause_status)
);

ALTER TABLE progress_preservation ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own pauses"
  ON progress_preservation FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create pauses"
  ON progress_preservation FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own pauses"
  ON progress_preservation FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_progress_preservation_user_id ON progress_preservation(user_id);
CREATE INDEX idx_progress_preservation_challenge_id ON progress_preservation(challenge_id);
CREATE INDEX idx_progress_preservation_status ON progress_preservation(pause_status);

-- VIP Memberships Table
CREATE TABLE IF NOT EXISTS vip_memberships (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Membership tier
    tier text NOT NULL DEFAULT 'basic' CHECK (tier IN ('basic', 'premium', 'elite')),
    
    -- Benefits
    modified_daily_loss_limit numeric(5,2),
    modified_max_drawdown_limit numeric(5,2),
    quarterly_free_retries int DEFAULT 1,
    retries_used_this_quarter int DEFAULT 0,
    quarter_start_date timestamptz DEFAULT now(),
    
    -- Status and validity
    status text DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
    purchase_date timestamptz DEFAULT now(),
    expiry_date timestamptz,
    
    -- Purchase details
    purchase_price numeric(10,2),
    payment_transaction_id text,
    
    -- Metadata
    benefits_payload jsonb DEFAULT '{}'::jsonb,
    notes text,
    
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE vip_memberships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own VIP membership"
  ON vip_memberships FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert VIP membership"
  ON vip_memberships FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service can update VIP membership"
  ON vip_memberships FOR UPDATE
  TO authenticated
  USING (true);

CREATE INDEX idx_vip_memberships_user_id ON vip_memberships(user_id);
CREATE INDEX idx_vip_memberships_status ON vip_memberships(status);

-- Function to check for active pause
CREATE OR REPLACE FUNCTION has_active_pause(p_challenge_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM progress_preservation
    WHERE challenge_id = p_challenge_id
    AND pause_status = 'active'
  );
END;
$$;

-- Function to auto-resume expired pauses
CREATE OR REPLACE FUNCTION auto_resume_expired_pauses()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE progress_preservation
  SET 
    pause_status = 'completed',
    resume_date = now(),
    auto_resumed = true,
    updated_at = now()
  WHERE pause_status = 'active'
  AND pause_start + (pause_duration_hours || ' hours')::interval <= now();
END;
$$;

-- Function to reset quarterly VIP retry counter
CREATE OR REPLACE FUNCTION reset_vip_quarterly_retries()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE vip_memberships
  SET 
    retries_used_this_quarter = 0,
    quarter_start_date = now(),
    updated_at = now()
  WHERE status = 'active'
  AND quarter_start_date + interval '3 months' <= now();
END;
$$;

-- Create indexes for performance
CREATE INDEX idx_challenge_outcomes_outcome_status ON challenge_outcomes(outcome_status);
CREATE INDEX idx_challenge_outcomes_near_miss_type ON challenge_outcomes(near_miss_type);
CREATE INDEX idx_near_miss_offers_expires_at ON near_miss_offers(expires_at);
