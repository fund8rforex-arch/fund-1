/*
  # Create Mini Challenge System
  
  1. New Tables
    - `mini_challenge_templates` - Free mini challenge templates/definitions
    - `mini_challenge_runs` - User enrollments and run lifecycle
    - `mini_challenge_progress` - Trading progress tracking
    - `mini_challenge_offers` - Conversion offers for completed challenges
  
  2. Security
    - Enable RLS on all tables
    - Users can only view their own data
    - Public can view templates
*/

-- Table 1: Mini Challenge Templates
CREATE TABLE IF NOT EXISTS mini_challenge_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_name text NOT NULL,
  description text,
  duration_days integer NOT NULL DEFAULT 7,
  initial_balance decimal(10,2) NOT NULL DEFAULT 10000,
  profit_target_pct decimal(5,2) NOT NULL,
  profit_target_amount decimal(10,2) NOT NULL,
  max_daily_loss_pct decimal(5,2) NOT NULL,
  max_total_loss_pct decimal(5,2) NOT NULL,
  min_trading_days integer DEFAULT 3,
  is_active boolean DEFAULT true,
  conversion_offer_pct integer DEFAULT 20,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Table 2: Mini Challenge Runs (User Enrollments)
CREATE TABLE IF NOT EXISTS mini_challenge_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  template_id uuid REFERENCES mini_challenge_templates(id) NOT NULL,
  status text NOT NULL DEFAULT 'active',
  start_at timestamptz DEFAULT now(),
  end_at timestamptz NOT NULL,
  completed_at timestamptz,
  failed_at timestamptz,
  failure_reason text,
  mt5_login text,
  mt5_password text,
  mt5_server text,
  initial_balance decimal(10,2) NOT NULL,
  current_balance decimal(10,2),
  profit_loss decimal(10,2) DEFAULT 0,
  profit_target_met boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_status CHECK (status IN ('active', 'completed', 'failed', 'expired', 'converted'))
);

-- Table 3: Mini Challenge Progress (Trade Logs)
CREATE TABLE IF NOT EXISTS mini_challenge_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid REFERENCES mini_challenge_runs(id) ON DELETE CASCADE NOT NULL,
  timestamp timestamptz DEFAULT now(),
  balance decimal(10,2) NOT NULL,
  equity decimal(10,2) NOT NULL,
  profit_loss decimal(10,2) NOT NULL,
  daily_drawdown_pct decimal(5,2),
  max_drawdown_pct decimal(5,2),
  trade_count integer DEFAULT 0,
  trading_days integer DEFAULT 0,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Table 4: Mini Challenge Conversion Offers
CREATE TABLE IF NOT EXISTS mini_challenge_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid REFERENCES mini_challenge_runs(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  offer_type text NOT NULL DEFAULT 'upgrade_discount',
  discount_pct integer NOT NULL,
  challenge_type_code text,
  issued_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  is_redeemed boolean DEFAULT false,
  redeemed_at timestamptz,
  redeemed_challenge_id uuid REFERENCES user_challenges(id),
  redemption_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT valid_offer_type CHECK (offer_type IN ('upgrade_discount', 'free_retry', 'bonus_credit'))
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_mini_templates_active ON mini_challenge_templates(is_active);
CREATE INDEX IF NOT EXISTS idx_mini_runs_user ON mini_challenge_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_mini_runs_status ON mini_challenge_runs(status);
CREATE INDEX IF NOT EXISTS idx_mini_runs_end_at ON mini_challenge_runs(end_at);
CREATE INDEX IF NOT EXISTS idx_mini_progress_run ON mini_challenge_progress(run_id);
CREATE INDEX IF NOT EXISTS idx_mini_progress_timestamp ON mini_challenge_progress(timestamp);
CREATE INDEX IF NOT EXISTS idx_mini_offers_user ON mini_challenge_offers(user_id);
CREATE INDEX IF NOT EXISTS idx_mini_offers_run ON mini_challenge_offers(run_id);
CREATE INDEX IF NOT EXISTS idx_mini_offers_redeemed ON mini_challenge_offers(is_redeemed);

-- Enable RLS
ALTER TABLE mini_challenge_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE mini_challenge_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE mini_challenge_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE mini_challenge_offers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for mini_challenge_templates
CREATE POLICY "Anyone can view active templates"
  ON mini_challenge_templates FOR SELECT
  TO public
  USING (is_active = true);

-- RLS Policies for mini_challenge_runs
CREATE POLICY "Users can view their own runs"
  ON mini_challenge_runs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own runs"
  ON mini_challenge_runs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own runs"
  ON mini_challenge_runs FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for mini_challenge_progress
CREATE POLICY "Users can view their run progress"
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

-- RLS Policies for mini_challenge_offers
CREATE POLICY "Users can view their offers"
  ON mini_challenge_offers FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "System can create offers"
  ON mini_challenge_offers FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their offers"
  ON mini_challenge_offers FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Insert default mini challenge templates
INSERT INTO mini_challenge_templates (
  template_name,
  description,
  duration_days,
  initial_balance,
  profit_target_pct,
  profit_target_amount,
  max_daily_loss_pct,
  max_total_loss_pct,
  min_trading_days,
  conversion_offer_pct
) VALUES 
(
  '7-Day Mini Challenge',
  'Prove your trading skills with a free 7-day challenge. Hit your profit target and get 20% off your first paid challenge!',
  7,
  10000.00,
  8.00,
  800.00,
  5.00,
  10.00,
  3,
  20
),
(
  '3-Day Quick Challenge',
  'Fast-track mini challenge perfect for experienced traders. Complete in 3 days and unlock exclusive discounts.',
  3,
  5000.00,
  10.00,
  500.00,
  5.00,
  10.00,
  2,
  20
),
(
  '14-Day Extended Challenge',
  'Take your time to demonstrate consistent profitability over 2 weeks. Ideal for part-time traders.',
  14,
  10000.00,
  10.00,
  1000.00,
  5.00,
  10.00,
  5,
  25
)
ON CONFLICT DO NOTHING;

-- Create function to auto-expire runs
CREATE OR REPLACE FUNCTION expire_mini_challenge_runs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE mini_challenge_runs
  SET 
    status = 'expired',
    updated_at = now()
  WHERE 
    status = 'active'
    AND end_at < now()
    AND completed_at IS NULL
    AND failed_at IS NULL;
END;
$$;

-- Create function to check and generate offers for completed runs
CREATE OR REPLACE FUNCTION generate_completion_offers()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Generate offers for completed runs that don't have offers yet
  INSERT INTO mini_challenge_offers (
    run_id,
    user_id,
    offer_type,
    discount_pct,
    expires_at
  )
  SELECT 
    r.id,
    r.user_id,
    'upgrade_discount',
    t.conversion_offer_pct,
    now() + interval '30 days'
  FROM mini_challenge_runs r
  JOIN mini_challenge_templates t ON r.template_id = t.id
  WHERE 
    r.status = 'completed'
    AND r.profit_target_met = true
    AND NOT EXISTS (
      SELECT 1 FROM mini_challenge_offers o
      WHERE o.run_id = r.id
    );
END;
$$;

COMMENT ON TABLE mini_challenge_templates IS 'Templates for free mini challenges';
COMMENT ON TABLE mini_challenge_runs IS 'User enrollments and active mini challenge runs';
COMMENT ON TABLE mini_challenge_progress IS 'Trading progress and metrics for mini challenges';
COMMENT ON TABLE mini_challenge_offers IS 'Conversion offers issued after successful mini challenge completion';
