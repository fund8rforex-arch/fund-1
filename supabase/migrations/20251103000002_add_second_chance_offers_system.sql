-- Second Chance Offers System
-- Allows users who failed challenges to get discounted retry offers

CREATE TABLE IF NOT EXISTS second_chance_offers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_challenge_id UUID,
  offer_type VARCHAR(50) NOT NULL DEFAULT 'second_chance',
  discount_percentage INTEGER NOT NULL DEFAULT 50,
  original_price DECIMAL(10,2) NOT NULL,
  offered_price DECIMAL(10,2) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  redeemed_at TIMESTAMP WITH TIME ZONE,
  redemption_challenge_id UUID,
  email_sent BOOLEAN DEFAULT FALSE,
  email_opened BOOLEAN DEFAULT FALSE,
  email_clicked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_second_chance_offers_user_id ON second_chance_offers(user_id);
CREATE INDEX idx_second_chance_offers_status ON second_chance_offers(status);
CREATE INDEX idx_second_chance_offers_expires_at ON second_chance_offers(expires_at);

-- RLS Policies
ALTER TABLE second_chance_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own offers"
  ON second_chance_offers FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own offers"
  ON second_chance_offers FOR UPDATE
  USING (auth.uid() = user_id);

-- Admin function to get all second chance offers
CREATE OR REPLACE FUNCTION get_second_chance_offers_admin()
RETURNS TABLE (
  id UUID,
  user_id UUID,
  user_email TEXT,
  user_name TEXT,
  offer_type VARCHAR,
  discount_percentage INTEGER,
  original_price DECIMAL,
  offered_price DECIMAL,
  status VARCHAR,
  expires_at TIMESTAMP WITH TIME ZONE,
  sent_at TIMESTAMP WITH TIME ZONE,
  redeemed_at TIMESTAMP WITH TIME ZONE,
  email_sent BOOLEAN,
  email_opened BOOLEAN,
  email_clicked BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sco.id,
    sco.user_id,
    au.email AS user_email,
    COALESCE(up.first_name || ' ' || up.last_name, 'Unknown') AS user_name,
    sco.offer_type,
    sco.discount_percentage,
    sco.original_price,
    sco.offered_price,
    sco.status,
    sco.expires_at,
    sco.sent_at,
    sco.redeemed_at,
    sco.email_sent,
    sco.email_opened,
    sco.email_clicked,
    sco.created_at
  FROM second_chance_offers sco
  LEFT JOIN auth.users au ON sco.user_id = au.id
  LEFT JOIN user_profile up ON sco.user_id = up.user_id
  ORDER BY sco.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get second chance offer statistics
CREATE OR REPLACE FUNCTION get_second_chance_offer_stats()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_offers', COUNT(*),
    'pending_offers', COUNT(*) FILTER (WHERE status = 'pending' AND expires_at > NOW()),
    'redeemed_offers', COUNT(*) FILTER (WHERE status = 'redeemed'),
    'expired_offers', COUNT(*) FILTER (WHERE status = 'expired' OR (status = 'pending' AND expires_at <= NOW())),
    'conversion_rate', ROUND(
      (COUNT(*) FILTER (WHERE status = 'redeemed')::DECIMAL / 
       NULLIF(COUNT(*), 0) * 100), 2
    ),
    'total_revenue', COALESCE(SUM(offered_price) FILTER (WHERE status = 'redeemed'), 0),
    'email_open_rate', ROUND(
      (COUNT(*) FILTER (WHERE email_opened = true)::DECIMAL / 
       NULLIF(COUNT(*) FILTER (WHERE email_sent = true), 0) * 100), 2
    ),
    'email_click_rate', ROUND(
      (COUNT(*) FILTER (WHERE email_clicked = true)::DECIMAL / 
       NULLIF(COUNT(*) FILTER (WHERE email_sent = true), 0) * 100), 2
    )
  ) INTO result
  FROM second_chance_offers;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create a second chance offer for a failed challenge
CREATE OR REPLACE FUNCTION create_second_chance_offer(
  p_user_id UUID,
  p_original_challenge_id UUID,
  p_original_price DECIMAL,
  p_discount_percentage INTEGER DEFAULT 50
)
RETURNS UUID AS $$
DECLARE
  v_offer_id UUID;
  v_offered_price DECIMAL;
BEGIN
  v_offered_price := p_original_price * (1 - p_discount_percentage::DECIMAL / 100);
  
  INSERT INTO second_chance_offers (
    user_id,
    original_challenge_id,
    offer_type,
    discount_percentage,
    original_price,
    offered_price,
    expires_at,
    status
  ) VALUES (
    p_user_id,
    p_original_challenge_id,
    'second_chance',
    p_discount_percentage,
    p_original_price,
    v_offered_price,
    NOW() + INTERVAL '7 days',
    'pending'
  ) RETURNING id INTO v_offer_id;
  
  RETURN v_offer_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to redeem a second chance offer
CREATE OR REPLACE FUNCTION redeem_second_chance_offer(
  p_offer_id UUID,
  p_redemption_challenge_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_offer second_chance_offers%ROWTYPE;
BEGIN
  SELECT * INTO v_offer FROM second_chance_offers WHERE id = p_offer_id;
  
  IF v_offer.id IS NULL THEN
    RAISE EXCEPTION 'Offer not found';
  END IF;
  
  IF v_offer.status != 'pending' THEN
    RAISE EXCEPTION 'Offer is not available for redemption';
  END IF;
  
  IF v_offer.expires_at < NOW() THEN
    RAISE EXCEPTION 'Offer has expired';
  END IF;
  
  UPDATE second_chance_offers
  SET 
    status = 'redeemed',
    redeemed_at = NOW(),
    redemption_challenge_id = p_redemption_challenge_id,
    updated_at = NOW()
  WHERE id = p_offer_id;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
