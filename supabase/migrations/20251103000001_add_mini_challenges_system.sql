-- Mini Challenges System
-- Allows users to take quick evaluation challenges

CREATE TABLE IF NOT EXISTS mini_challenges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_type VARCHAR(50) NOT NULL DEFAULT 'quick_start',
  account_size DECIMAL(15,2) NOT NULL,
  challenge_fee DECIMAL(10,2) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  phase VARCHAR(50) NOT NULL DEFAULT 'evaluation',
  start_date TIMESTAMP WITH TIME ZONE,
  end_date TIMESTAMP WITH TIME ZONE,
  completion_date TIMESTAMP WITH TIME ZONE,
  starting_balance DECIMAL(15,2),
  current_balance DECIMAL(15,2),
  peak_balance DECIMAL(15,2),
  profit_target DECIMAL(15,2),
  max_daily_loss DECIMAL(15,2),
  max_total_loss DECIMAL(15,2),
  is_passed BOOLEAN DEFAULT FALSE,
  passed_at TIMESTAMP WITH TIME ZONE,
  failed_reason VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_mini_challenges_user_id ON mini_challenges(user_id);
CREATE INDEX idx_mini_challenges_status ON mini_challenges(status);
CREATE INDEX idx_mini_challenges_created_at ON mini_challenges(created_at);

-- RLS Policies for mini_challenges
ALTER TABLE mini_challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own mini challenges"
  ON mini_challenges FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own mini challenges"
  ON mini_challenges FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own mini challenges"
  ON mini_challenges FOR UPDATE
  USING (auth.uid() = user_id);

-- Admin function to get all mini challenges with user info
CREATE OR REPLACE FUNCTION get_mini_challenges_admin_view()
RETURNS TABLE (
  id UUID,
  user_id UUID,
  user_email TEXT,
  user_name TEXT,
  challenge_type VARCHAR,
  account_size DECIMAL,
  challenge_fee DECIMAL,
  status VARCHAR,
  phase VARCHAR,
  is_passed BOOLEAN,
  current_balance DECIMAL,
  profit_target DECIMAL,
  start_date TIMESTAMP WITH TIME ZONE,
  end_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    mc.id,
    mc.user_id,
    au.email AS user_email,
    COALESCE(up.first_name || ' ' || up.last_name, 'Unknown') AS user_name,
    mc.challenge_type,
    mc.account_size,
    mc.challenge_fee,
    mc.status,
    mc.phase,
    mc.is_passed,
    mc.current_balance,
    mc.profit_target,
    mc.start_date,
    mc.end_date,
    mc.created_at
  FROM mini_challenges mc
  LEFT JOIN auth.users au ON mc.user_id = au.id
  LEFT JOIN user_profile up ON mc.user_id = up.user_id
  ORDER BY mc.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get mini challenge statistics
CREATE OR REPLACE FUNCTION get_mini_challenge_stats()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_challenges', COUNT(*),
    'active_challenges', COUNT(*) FILTER (WHERE status = 'active'),
    'passed_challenges', COUNT(*) FILTER (WHERE is_passed = true),
    'failed_challenges', COUNT(*) FILTER (WHERE status = 'failed'),
    'pending_challenges', COUNT(*) FILTER (WHERE status = 'pending'),
    'total_revenue', COALESCE(SUM(challenge_fee), 0),
    'pass_rate', ROUND(
      (COUNT(*) FILTER (WHERE is_passed = true)::DECIMAL / 
       NULLIF(COUNT(*) FILTER (WHERE status IN ('completed', 'failed')), 0) * 100), 2
    )
  ) INTO result
  FROM mini_challenges;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
