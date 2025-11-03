-- Subscriptions System
-- Manage VIP memberships and subscription enrollments

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subscription_type VARCHAR(50) NOT NULL DEFAULT 'vip',
  plan_name VARCHAR(100) NOT NULL,
  billing_cycle VARCHAR(20) NOT NULL DEFAULT 'monthly',
  price DECIMAL(10,2) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'active',
  start_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  end_date TIMESTAMP WITH TIME ZONE,
  next_billing_date TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  cancellation_reason TEXT,
  payment_method VARCHAR(50),
  stripe_subscription_id VARCHAR(255),
  features JSON,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_next_billing_date ON subscriptions(next_billing_date);
CREATE INDEX idx_subscriptions_subscription_type ON subscriptions(subscription_type);

-- RLS Policies
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own subscriptions"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own subscriptions"
  ON subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own subscriptions"
  ON subscriptions FOR UPDATE
  USING (auth.uid() = user_id);

-- Admin function to get all subscriptions
CREATE OR REPLACE FUNCTION get_subscriptions_admin()
RETURNS TABLE (
  id UUID,
  user_id UUID,
  user_email TEXT,
  user_name TEXT,
  subscription_type VARCHAR,
  plan_name VARCHAR,
  billing_cycle VARCHAR,
  price DECIMAL,
  status VARCHAR,
  start_date TIMESTAMP WITH TIME ZONE,
  end_date TIMESTAMP WITH TIME ZONE,
  next_billing_date TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    s.id,
    s.user_id,
    au.email AS user_email,
    COALESCE(up.first_name || ' ' || up.last_name, 'Unknown') AS user_name,
    s.subscription_type,
    s.plan_name,
    s.billing_cycle,
    s.price,
    s.status,
    s.start_date,
    s.end_date,
    s.next_billing_date,
    s.cancelled_at,
    s.created_at
  FROM subscriptions s
  LEFT JOIN auth.users au ON s.user_id = au.id
  LEFT JOIN user_profile up ON s.user_id = up.user_id
  ORDER BY s.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get subscription statistics
CREATE OR REPLACE FUNCTION get_subscription_stats()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_subscriptions', COUNT(*),
    'active_subscriptions', COUNT(*) FILTER (WHERE status = 'active'),
    'cancelled_subscriptions', COUNT(*) FILTER (WHERE status = 'cancelled'),
    'expired_subscriptions', COUNT(*) FILTER (WHERE status = 'expired'),
    'vip_members', COUNT(*) FILTER (WHERE subscription_type = 'vip' AND status = 'active'),
    'monthly_revenue', COALESCE(
      SUM(price) FILTER (WHERE status = 'active' AND billing_cycle = 'monthly'), 0
    ),
    'annual_revenue', COALESCE(
      SUM(price) FILTER (WHERE status = 'active' AND billing_cycle = 'annual'), 0
    ),
    'churn_rate', ROUND(
      (COUNT(*) FILTER (WHERE status = 'cancelled' AND cancelled_at >= NOW() - INTERVAL '30 days')::DECIMAL / 
       NULLIF(COUNT(*) FILTER (WHERE status = 'active' OR (status = 'cancelled' AND cancelled_at >= NOW() - INTERVAL '30 days')), 0) * 100), 2
    )
  ) INTO result
  FROM subscriptions;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to cancel a subscription
CREATE OR REPLACE FUNCTION cancel_subscription(
  p_subscription_id UUID,
  p_cancellation_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE subscriptions
  SET 
    status = 'cancelled',
    cancelled_at = NOW(),
    cancellation_reason = p_cancellation_reason,
    updated_at = NOW()
  WHERE id = p_subscription_id;
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
