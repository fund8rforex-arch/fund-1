-- Exit Intent Analytics System
-- Track and analyze user exit behavior for optimization

CREATE TABLE IF NOT EXISTS exit_intent_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id VARCHAR(255) NOT NULL,
  page_url TEXT NOT NULL,
  page_title VARCHAR(255),
  trigger_type VARCHAR(50) NOT NULL DEFAULT 'mouse_leave',
  action_taken VARCHAR(50),
  conversion_type VARCHAR(50),
  time_on_page INTEGER,
  scroll_depth INTEGER,
  referrer TEXT,
  user_agent TEXT,
  device_type VARCHAR(50),
  browser VARCHAR(50),
  country_code VARCHAR(10),
  ip_address INET,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_exit_intent_user_id ON exit_intent_events(user_id);
CREATE INDEX idx_exit_intent_session_id ON exit_intent_events(session_id);
CREATE INDEX idx_exit_intent_action_taken ON exit_intent_events(action_taken);
CREATE INDEX idx_exit_intent_created_at ON exit_intent_events(created_at);
CREATE INDEX idx_exit_intent_page_url ON exit_intent_events(page_url);

-- RLS Policies
ALTER TABLE exit_intent_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anonymous users can insert exit intent events"
  ON exit_intent_events FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can view their own exit intent events"
  ON exit_intent_events FOR SELECT
  USING (auth.uid() = user_id OR user_id IS NULL);

-- Admin function to get exit intent analytics
CREATE OR REPLACE FUNCTION get_exit_intent_metrics(
  p_start_date TIMESTAMP WITH TIME ZONE DEFAULT NOW() - INTERVAL '30 days',
  p_end_date TIMESTAMP WITH TIME ZONE DEFAULT NOW()
)
RETURNS TABLE (
  total_events BIGINT,
  unique_sessions BIGINT,
  conversion_rate NUMERIC,
  top_exit_pages JSON,
  actions_breakdown JSON,
  device_breakdown JSON,
  daily_events JSON
) AS $$
BEGIN
  RETURN QUERY
  WITH event_stats AS (
    SELECT 
      COUNT(*) as total_count,
      COUNT(DISTINCT session_id) as unique_sess,
      COUNT(*) FILTER (WHERE action_taken IS NOT NULL AND action_taken != 'none') as converted
    FROM exit_intent_events
    WHERE created_at >= p_start_date AND created_at <= p_end_date
  ),
  page_stats AS (
    SELECT json_agg(
      json_build_object(
        'page_url', page_url,
        'count', count,
        'conversion_rate', ROUND((converted::DECIMAL / count * 100), 2)
      ) ORDER BY count DESC
    ) as pages
    FROM (
      SELECT 
        page_url,
        COUNT(*) as count,
        COUNT(*) FILTER (WHERE action_taken IS NOT NULL AND action_taken != 'none') as converted
      FROM exit_intent_events
      WHERE created_at >= p_start_date AND created_at <= p_end_date
      GROUP BY page_url
      LIMIT 10
    ) sub
  ),
  action_stats AS (
    SELECT json_object_agg(
      COALESCE(action_taken, 'none'),
      count
    ) as actions
    FROM (
      SELECT 
        action_taken,
        COUNT(*) as count
      FROM exit_intent_events
      WHERE created_at >= p_start_date AND created_at <= p_end_date
      GROUP BY action_taken
    ) sub
  ),
  device_stats AS (
    SELECT json_object_agg(
      COALESCE(device_type, 'unknown'),
      count
    ) as devices
    FROM (
      SELECT 
        device_type,
        COUNT(*) as count
      FROM exit_intent_events
      WHERE created_at >= p_start_date AND created_at <= p_end_date
      GROUP BY device_type
    ) sub
  ),
  daily_stats AS (
    SELECT json_agg(
      json_build_object(
        'date', date,
        'events', events,
        'conversions', conversions
      ) ORDER BY date
    ) as daily
    FROM (
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as events,
        COUNT(*) FILTER (WHERE action_taken IS NOT NULL AND action_taken != 'none') as conversions
      FROM exit_intent_events
      WHERE created_at >= p_start_date AND created_at <= p_end_date
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at)
    ) sub
  )
  SELECT 
    es.total_count,
    es.unique_sess,
    ROUND((es.converted::DECIMAL / NULLIF(es.total_count, 0) * 100), 2),
    ps.pages,
    acts.actions,
    ds.devices,
    daily.daily
  FROM event_stats es
  CROSS JOIN page_stats ps
  CROSS JOIN action_stats acts
  CROSS JOIN device_stats ds
  CROSS JOIN daily_stats daily;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to track exit intent event
CREATE OR REPLACE FUNCTION track_exit_intent_event(
  p_session_id VARCHAR,
  p_page_url TEXT,
  p_page_title VARCHAR DEFAULT NULL,
  p_trigger_type VARCHAR DEFAULT 'mouse_leave',
  p_action_taken VARCHAR DEFAULT NULL,
  p_time_on_page INTEGER DEFAULT NULL,
  p_scroll_depth INTEGER DEFAULT NULL,
  p_device_type VARCHAR DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_event_id UUID;
BEGIN
  INSERT INTO exit_intent_events (
    user_id,
    session_id,
    page_url,
    page_title,
    trigger_type,
    action_taken,
    time_on_page,
    scroll_depth,
    device_type,
    user_agent
  ) VALUES (
    auth.uid(),
    p_session_id,
    p_page_url,
    p_page_title,
    p_trigger_type,
    p_action_taken,
    p_time_on_page,
    p_scroll_depth,
    p_device_type,
    p_user_agent
  ) RETURNING id INTO v_event_id;
  
  RETURN v_event_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
