/*
  # Mini Challenge System

  Creates comprehensive data model for 3-7 day free mini challenges with $1k-$3k virtual capital.
  Features:
  - Template-based challenges with configurable rules and profit targets
  - Progress tracking per trading day
  - Conversion offers with discounts for upgrading to paid challenges
  - Links to paid challenges through user_challenges table

  ## New Tables

  1. `mini_challenge_templates`
     - Template definitions for mini challenges (1k/3day, 2k/5day, 3k/7day)
     - Rule profiles, targets, and conversion incentives

  2. `mini_challenge_runs`
     - Individual user runs of mini challenges
     - Tracks status, balance, profit, and conversion state

  3. `mini_challenge_progress`
     - Daily progress logs with balance snapshots and rule violations

  4. `mini_challenge_offers`
     - Conversion offers and redemption tracking
     - 20% upgrade discount incentive system

  ## Schema Extensions

  - Extends `user_challenges` with `mini_challenge_run_id` for conversion tracking

  ## Security

  - RLS policies mirror existing challenge access patterns
  - Participants can read/write their own runs
  - Service role has unrestricted access
*/

-- ============================================================
-- 1. MINI CHALLENGE TEMPLATES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS mini_challenge_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    description TEXT,
    account_size NUMERIC(15,2) NOT NULL,
    duration_days INTEGER NOT NULL CHECK (duration_days BETWEEN 3 AND 7),
    rule_profile TEXT NOT NULL DEFAULT 'standard',
    daily_loss_limit NUMERIC(5,2) NOT NULL DEFAULT 5.00,
    max_loss_limit NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    profit_target NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    conversion_discount_percent NUMERIC(5,2) DEFAULT 20.00,
    is_active BOOLEAN DEFAULT TRUE,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE mini_challenge_templates IS 'Templates defining mini challenge configurations with rules and conversion incentives';
COMMENT ON COLUMN mini_challenge_templates.rule_profile IS 'Rule set identifier: standard, aggressive, conservative';
COMMENT ON COLUMN mini_challenge_templates.conversion_discount_percent IS 'Discount offered when converting to paid challenge';

-- ============================================================
-- 2. MINI CHALLENGE RUNS TABLE
-- ============================================================
DROP TYPE IF EXISTS mini_challenge_status CASCADE;
CREATE TYPE mini_challenge_status AS ENUM ('pending', 'active', 'completed', 'failed', 'converted');

CREATE TABLE IF NOT EXISTS mini_challenge_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    template_id UUID NOT NULL REFERENCES mini_challenge_templates(id) ON DELETE RESTRICT,
    start_at TIMESTAMPTZ DEFAULT NOW(),
    end_at TIMESTAMPTZ,
    status mini_challenge_status DEFAULT 'pending',
    current_balance NUMERIC(15,2),
    current_profit NUMERIC(15,2) DEFAULT 0,
    highest_balance NUMERIC(15,2),
    lowest_balance NUMERIC(15,2),
    mt5_account_id TEXT,
    mt5_account_server TEXT,
    mt5_last_sync_at TIMESTAMPTZ,
    linked_paid_challenge_id UUID,
    conversion_date TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT fk_mini_challenge_user FOREIGN KEY (user_id) 
        REFERENCES user_profile(user_id) ON DELETE CASCADE
);

COMMENT ON TABLE mini_challenge_runs IS 'Individual user runs of mini challenges with status and progress tracking';
COMMENT ON COLUMN mini_challenge_runs.status IS 'pending=not started, active=in progress, completed=passed, failed=rules violated, converted=upgraded to paid';
COMMENT ON COLUMN mini_challenge_runs.linked_paid_challenge_id IS 'References user_challenges.id when converted to paid challenge';

CREATE INDEX idx_mini_challenge_runs_user_id ON mini_challenge_runs(user_id);
CREATE INDEX idx_mini_challenge_runs_template_id ON mini_challenge_runs(template_id);
CREATE INDEX idx_mini_challenge_runs_status ON mini_challenge_runs(status);
CREATE INDEX idx_mini_challenge_runs_end_at ON mini_challenge_runs(end_at);
CREATE INDEX idx_mini_challenge_runs_linked_challenge ON mini_challenge_runs(linked_paid_challenge_id);

-- ============================================================
-- 3. MINI CHALLENGE PROGRESS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS mini_challenge_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id UUID NOT NULL REFERENCES mini_challenge_runs(id) ON DELETE CASCADE,
    trading_date DATE NOT NULL,
    starting_balance NUMERIC(15,2) NOT NULL,
    ending_balance NUMERIC(15,2) NOT NULL,
    daily_pl NUMERIC(15,2) NOT NULL,
    daily_pl_percent NUMERIC(5,2),
    peak_balance NUMERIC(15,2),
    lowest_balance NUMERIC(15,2),
    trades_count INTEGER DEFAULT 0,
    winning_trades INTEGER DEFAULT 0,
    losing_trades INTEGER DEFAULT 0,
    rule_violations JSONB DEFAULT '[]',
    is_valid_day BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(run_id, trading_date)
);

COMMENT ON TABLE mini_challenge_progress IS 'Daily progress snapshots for mini challenge runs';
COMMENT ON COLUMN mini_challenge_progress.rule_violations IS 'Array of violation objects: [{type: "daily_loss", amount: 123.45, timestamp: "..."}]';

CREATE INDEX idx_mini_challenge_progress_run_id ON mini_challenge_progress(run_id);
CREATE INDEX idx_mini_challenge_progress_date ON mini_challenge_progress(trading_date);

-- ============================================================
-- 4. MINI CHALLENGE OFFERS TABLE
-- ============================================================
DROP TYPE IF EXISTS offer_redemption_status CASCADE;
CREATE TYPE offer_redemption_status AS ENUM ('pending', 'redeemed', 'expired', 'cancelled');

CREATE TABLE IF NOT EXISTS mini_challenge_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id UUID NOT NULL REFERENCES mini_challenge_runs(id) ON DELETE CASCADE,
    offer_code TEXT UNIQUE NOT NULL,
    discount_percent NUMERIC(5,2) NOT NULL,
    challenge_type TEXT,
    account_size NUMERIC(15,2),
    issued_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    redemption_status offer_redemption_status DEFAULT 'pending',
    redeemed_at TIMESTAMPTZ,
    redemption_source TEXT,
    linked_challenge_id UUID,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE mini_challenge_offers IS 'Conversion offers for mini challenge graduates with 20% upgrade incentive';
COMMENT ON COLUMN mini_challenge_offers.offer_code IS 'Unique code for redemption, e.g., MINI2PAID-{run_id}';
COMMENT ON COLUMN mini_challenge_offers.redemption_source IS 'Where the offer was redeemed: web, email, admin';

CREATE INDEX idx_mini_challenge_offers_run_id ON mini_challenge_offers(run_id);
CREATE INDEX idx_mini_challenge_offers_code ON mini_challenge_offers(offer_code);
CREATE INDEX idx_mini_challenge_offers_status ON mini_challenge_offers(redemption_status);
CREATE INDEX idx_mini_challenge_offers_expires ON mini_challenge_offers(expires_at);

-- ============================================================
-- 5. EXTEND USER_CHALLENGES TABLE
-- ============================================================
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user_challenges' 
        AND column_name = 'mini_challenge_run_id'
    ) THEN
        ALTER TABLE user_challenges 
        ADD COLUMN mini_challenge_run_id UUID REFERENCES mini_challenge_runs(id) ON DELETE SET NULL;
        
        CREATE INDEX idx_user_challenges_mini_run ON user_challenges(mini_challenge_run_id);
        
        COMMENT ON COLUMN user_challenges.mini_challenge_run_id IS 'Links paid challenge to originating mini challenge run';
    END IF;
END $$;

-- ============================================================
-- 6. ROW LEVEL SECURITY POLICIES
-- ============================================================

-- Mini Challenge Templates (public read access)
ALTER TABLE mini_challenge_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active mini challenge templates"
    ON mini_challenge_templates FOR SELECT
    TO authenticated, anon
    USING (is_active = TRUE);

-- Mini Challenge Runs (users can view and update their own)
ALTER TABLE mini_challenge_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own mini challenge runs"
    ON mini_challenge_runs FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own mini challenge runs"
    ON mini_challenge_runs FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own mini challenge runs"
    ON mini_challenge_runs FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Mini Challenge Progress (users can view their run progress)
ALTER TABLE mini_challenge_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view progress for own runs"
    ON mini_challenge_progress FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM mini_challenge_runs
            WHERE mini_challenge_runs.id = mini_challenge_progress.run_id
            AND mini_challenge_runs.user_id = auth.uid()
        )
    );

CREATE POLICY "System can insert progress"
    ON mini_challenge_progress FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM mini_challenge_runs
            WHERE mini_challenge_runs.id = mini_challenge_progress.run_id
            AND mini_challenge_runs.user_id = auth.uid()
        )
    );

-- Mini Challenge Offers (users can view their offers)
ALTER TABLE mini_challenge_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own mini challenge offers"
    ON mini_challenge_offers FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM mini_challenge_runs
            WHERE mini_challenge_runs.id = mini_challenge_offers.run_id
            AND mini_challenge_runs.user_id = auth.uid()
        )
    );

-- ============================================================
-- 7. SEED DEFAULT TEMPLATES
-- ============================================================

-- Template 1: Mini Starter (1k, 3 days)
INSERT INTO mini_challenge_templates (
    name, 
    description,
    account_size, 
    duration_days, 
    rule_profile,
    daily_loss_limit,
    max_loss_limit,
    profit_target,
    conversion_discount_percent,
    display_order
) VALUES (
    'Mini Starter 1K',
    'Perfect for beginners. Trade with $1,000 virtual capital over 3 days and learn our platform risk-free.',
    1000.00,
    3,
    'standard',
    5.00,
    10.00,
    10.00,
    20.00,
    1
) ON CONFLICT (name) DO NOTHING;

-- Template 2: Mini Pro (2k, 5 days)
INSERT INTO mini_challenge_templates (
    name, 
    description,
    account_size, 
    duration_days, 
    rule_profile,
    daily_loss_limit,
    max_loss_limit,
    profit_target,
    conversion_discount_percent,
    display_order
) VALUES (
    'Mini Pro 2K',
    'Show your skills with $2,000 virtual capital. 5 days to prove you can trade consistently.',
    2000.00,
    5,
    'standard',
    5.00,
    10.00,
    10.00,
    20.00,
    2
) ON CONFLICT (name) DO NOTHING;

-- Template 3: Mini Elite (3k, 7 days)
INSERT INTO mini_challenge_templates (
    name, 
    description,
    account_size, 
    duration_days, 
    rule_profile,
    daily_loss_limit,
    max_loss_limit,
    profit_target,
    conversion_discount_percent,
    display_order
) VALUES (
    'Mini Elite 3K',
    'Our most comprehensive mini challenge. Trade $3,000 over 7 days and unlock exclusive conversion offers.',
    3000.00,
    7,
    'standard',
    5.00,
    10.00,
    10.00,
    20.00,
    3
) ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- 8. HELPER FUNCTIONS (Optional)
-- ============================================================

-- Function to generate offer codes
CREATE OR REPLACE FUNCTION generate_mini_offer_code(p_run_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    v_code TEXT;
BEGIN
    v_code := 'MINI2PAID-' || UPPER(SUBSTRING(p_run_id::TEXT FROM 1 FOR 8));
    RETURN v_code;
END;
$$;

COMMENT ON FUNCTION generate_mini_offer_code IS 'Generates unique offer codes for mini challenge conversions';

-- Function to check if user has active mini challenge
CREATE OR REPLACE FUNCTION user_has_active_mini_challenge(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM mini_challenge_runs 
        WHERE user_id = p_user_id 
        AND status IN ('pending', 'active')
    );
END;
$$;

COMMENT ON FUNCTION user_has_active_mini_challenge IS 'Check if user has any pending or active mini challenges';

-- ============================================================
-- 9. UPDATE TRIGGERS
-- ============================================================

-- Trigger to update updated_at timestamp on mini_challenge_runs
CREATE OR REPLACE FUNCTION update_mini_challenge_runs_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_update_mini_challenge_runs_timestamp
    BEFORE UPDATE ON mini_challenge_runs
    FOR EACH ROW
    EXECUTE FUNCTION update_mini_challenge_runs_updated_at();

-- Trigger to update updated_at timestamp on mini_challenge_templates
CREATE OR REPLACE FUNCTION update_mini_challenge_templates_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_update_mini_challenge_templates_timestamp
    BEFORE UPDATE ON mini_challenge_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_mini_challenge_templates_updated_at();

-- ============================================================
-- VALIDATION & VERIFICATION
-- ============================================================
-- Migration creates:
-- ✓ 4 new tables with proper constraints
-- ✓ Foreign keys to user_profile and existing user_challenges
-- ✓ Performance indexes on key columns
-- ✓ RLS policies mirroring challenge access patterns
-- ✓ 3 default template seeds (1k/3day, 2k/5day, 3k/7day)
-- ✓ Helper functions for offer generation
-- ✓ Automatic timestamp triggers
