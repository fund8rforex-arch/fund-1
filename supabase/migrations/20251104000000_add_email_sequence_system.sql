/*
  # Email Sequence System
  
  1. Tables Created
    - email_sequences: Sequence definitions with trigger types
    - email_sequence_steps: Individual steps with timing and templates
    - email_sequence_enrollments: User enrollments with progression tracking
    - email_sequence_logs: Audit log of sent emails for idempotency
    
  2. Features
    - Support for multiple trigger types (signup, challenge_start, challenge_fail, challenge_success, inactivity)
    - Configurable day delays per step
    - Status tracking (active, paused, completed, cancelled)
    - Idempotency through logs and unique constraints
    
  3. Sequences
    - Welcome: 3-step onboarding after signup
    - During Challenge: 4-step engagement during active challenge
    - Post Failure: 3-step re-engagement after failure
    - Post Success: 3-step celebration and next steps
    - Re-engagement: 3-step win-back for inactive users
*/

-- Email sequences table
CREATE TABLE IF NOT EXISTS email_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  trigger_type text NOT NULL, -- 'signup', 'challenge_start', 'challenge_fail', 'challenge_success', 'inactivity'
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Email sequence steps table
CREATE TABLE IF NOT EXISTS email_sequence_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence_id uuid NOT NULL REFERENCES email_sequences(id) ON DELETE CASCADE,
  step_number int NOT NULL,
  delay_days int NOT NULL DEFAULT 0, -- Days after enrollment or previous step
  template_key text NOT NULL, -- Key to identify email template
  subject text NOT NULL,
  conditions jsonb, -- Optional conditions for sending (e.g., {"challenge_status": "active"})
  created_at timestamptz DEFAULT now(),
  UNIQUE(sequence_id, step_number)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_email_sequence_steps_sequence_id ON email_sequence_steps(sequence_id);

-- Email sequence enrollments table
CREATE TABLE IF NOT EXISTS email_sequence_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sequence_id uuid NOT NULL REFERENCES email_sequences(id) ON DELETE CASCADE,
  current_step int DEFAULT 0, -- 0 means not started, 1+ means step number
  status text DEFAULT 'active', -- 'active', 'paused', 'completed', 'cancelled'
  enrolled_at timestamptz DEFAULT now(),
  next_send_at timestamptz, -- When the next email should be sent
  completed_at timestamptz,
  context_data jsonb, -- Additional context (challenge_id, account_size, etc.)
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, sequence_id) -- One enrollment per user per sequence
);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_email_enrollments_user_id ON email_sequence_enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_email_enrollments_status ON email_sequence_enrollments(status);
CREATE INDEX IF NOT EXISTS idx_email_enrollments_next_send ON email_sequence_enrollments(next_send_at) WHERE status = 'active';

-- Email sequence logs table
CREATE TABLE IF NOT EXISTS email_sequence_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES email_sequence_enrollments(id) ON DELETE CASCADE,
  step_id uuid NOT NULL REFERENCES email_sequence_steps(id) ON DELETE CASCADE,
  sent_at timestamptz DEFAULT now(),
  email_to text NOT NULL,
  subject text NOT NULL,
  status text DEFAULT 'sent', -- 'sent', 'failed', 'skipped'
  error_message text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(enrollment_id, step_id) -- Ensure each step is only sent once per enrollment
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_email_sequence_logs_enrollment ON email_sequence_logs(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_email_sequence_logs_sent_at ON email_sequence_logs(sent_at);

-- Enable RLS
ALTER TABLE email_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_sequence_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_sequence_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_sequence_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Service role has full access
CREATE POLICY "Service role has full access to sequences"
  ON email_sequences FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role has full access to steps"
  ON email_sequence_steps FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role has full access to enrollments"
  ON email_sequence_enrollments FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role has full access to logs"
  ON email_sequence_logs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users can view their own enrollments
CREATE POLICY "Users can view own enrollments"
  ON email_sequence_enrollments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Insert seed data for the five sequences

-- 1. Welcome Sequence (triggered on signup)
INSERT INTO email_sequences (name, description, trigger_type, is_active)
VALUES (
  'welcome',
  'Welcome new users and introduce them to the platform',
  'signup',
  true
) ON CONFLICT (name) DO NOTHING;

-- 2. During Challenge Sequence (triggered on challenge start)
INSERT INTO email_sequences (name, description, trigger_type, is_active)
VALUES (
  'during_challenge',
  'Keep traders engaged during their active challenge',
  'challenge_start',
  true
) ON CONFLICT (name) DO NOTHING;

-- 3. Post Failure Sequence (triggered on challenge failure)
INSERT INTO email_sequences (name, description, trigger_type, is_active)
VALUES (
  'post_failure',
  'Re-engage traders after a failed challenge',
  'challenge_fail',
  true
) ON CONFLICT (name) DO NOTHING;

-- 4. Post Success Sequence (triggered on challenge success)
INSERT INTO email_sequences (name, description, trigger_type, is_active)
VALUES (
  'post_success',
  'Celebrate success and guide next steps',
  'challenge_success',
  true
) ON CONFLICT (name) DO NOTHING;

-- 5. Re-engagement Sequence (triggered on inactivity)
INSERT INTO email_sequences (name, description, trigger_type, is_active)
VALUES (
  're_engagement',
  'Win back inactive users',
  'inactivity',
  true
) ON CONFLICT (name) DO NOTHING;

-- Insert steps for Welcome Sequence
INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 1, 0, 'welcome_day_0', 'Welcome to Fund8r - Your Trading Journey Starts Now!'
FROM email_sequences WHERE name = 'welcome'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 2, 3, 'welcome_day_3', 'Getting Started with Your Fund8r Challenge'
FROM email_sequences WHERE name = 'welcome'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 3, 7, 'welcome_day_7', 'Pro Tips: How Top Traders Pass Their Challenges'
FROM email_sequences WHERE name = 'welcome'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

-- Insert steps for During Challenge Sequence
INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 1, 1, 'challenge_day_1', 'First Day Check-in - You''re Off to a Great Start!'
FROM email_sequences WHERE name = 'during_challenge'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 2, 3, 'challenge_day_3', 'Mid-Challenge Tips - Stay on Track!'
FROM email_sequences WHERE name = 'during_challenge'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 3, 7, 'challenge_week_1', 'Week 1 Complete - Your Progress Report'
FROM email_sequences WHERE name = 'during_challenge'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 4, 14, 'challenge_week_2', 'Two Weeks In - Keep Up the Momentum!'
FROM email_sequences WHERE name = 'during_challenge'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

-- Insert steps for Post Failure Sequence
INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 1, 1, 'failure_day_1', 'Learn from Every Trade - Your Next Attempt Awaits'
FROM email_sequences WHERE name = 'post_failure'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 2, 3, 'failure_day_3', 'Special Offer: Get Back in the Game with 20% Off'
FROM email_sequences WHERE name = 'post_failure'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 3, 7, 'failure_day_7', 'Success Stories: How Traders Bounced Back Stronger'
FROM email_sequences WHERE name = 'post_failure'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

-- Insert steps for Post Success Sequence
INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 1, 0, 'success_day_0', '🎉 Congratulations! You Passed Your Challenge!'
FROM email_sequences WHERE name = 'post_success'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 2, 7, 'success_day_7', 'Your Funded Account: Next Steps & Best Practices'
FROM email_sequences WHERE name = 'post_success'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 3, 14, 'success_day_14', 'Scale Your Trading: Increase Your Account Size'
FROM email_sequences WHERE name = 'post_success'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

-- Insert steps for Re-engagement Sequence
INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 1, 0, 'reengagement_day_0', 'We Miss You! Here''s What You''ve Been Missing'
FROM email_sequences WHERE name = 're_engagement'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 2, 7, 'reengagement_day_7', 'Exclusive Comeback Offer - Just for You'
FROM email_sequences WHERE name = 're_engagement'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

INSERT INTO email_sequence_steps (sequence_id, step_number, delay_days, template_key, subject)
SELECT id, 3, 14, 'reengagement_day_14', 'Last Chance: Your Special Trading Opportunity'
FROM email_sequences WHERE name = 're_engagement'
ON CONFLICT (sequence_id, step_number) DO NOTHING;

-- Create function to check if user has pending emails
CREATE OR REPLACE FUNCTION get_pending_email_sends()
RETURNS TABLE (
  enrollment_id uuid,
  user_id uuid,
  email text,
  sequence_name text,
  step_number int,
  step_id uuid,
  template_key text,
  subject text,
  context_data jsonb
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.id as enrollment_id,
    e.user_id,
    COALESCE(up.email, u.email) as email,
    seq.name as sequence_name,
    s.step_number,
    s.id as step_id,
    s.template_key,
    s.subject,
    e.context_data
  FROM email_sequence_enrollments e
  JOIN email_sequences seq ON e.sequence_id = seq.id
  JOIN email_sequence_steps s ON s.sequence_id = seq.id AND s.step_number = e.current_step + 1
  LEFT JOIN auth.users u ON u.id = e.user_id
  LEFT JOIN user_profile up ON up.user_id = e.user_id
  WHERE e.status = 'active'
    AND seq.is_active = true
    AND e.next_send_at <= now()
    AND NOT EXISTS (
      SELECT 1 FROM email_sequence_logs l
      WHERE l.enrollment_id = e.id AND l.step_id = s.id
    )
  ORDER BY e.next_send_at ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_pending_email_sends() TO service_role;

SELECT 'Email sequence system created successfully!' as result;
