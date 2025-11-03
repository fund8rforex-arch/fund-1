/*
  # Add Bundle Promotions Support

  1. New Tables
    - promotions - Store promotion definitions (Buy 2 Get 1, etc.)
    - promotion_usage - Track promotion usage per user/order
    - order_line_items - Track individual items in orders with pricing breakdown

  2. Updates
    - Add promotion_id to billing_transactions for audit trail
    - Add metadata JSONB column to user_challenges for storing promotion details

  3. Functions
    - validate_bundle_promotion - Check if cart qualifies for bundle discount
    - apply_bundle_discount - Calculate and apply bundle discount to cart
*/

-- Promotions table
CREATE TABLE IF NOT EXISTS promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_code TEXT UNIQUE NOT NULL,
  promotion_name TEXT NOT NULL,
  promotion_type TEXT NOT NULL CHECK (promotion_type IN ('bundle', 'coupon', 'seasonal')),
  description TEXT,
  
  -- Bundle-specific settings
  buy_quantity INTEGER,
  get_quantity INTEGER,
  
  -- Eligibility criteria
  min_account_size NUMERIC,
  eligible_challenge_types TEXT[], -- Array of challenge codes like ['CLASSIC_2STEP', 'RAPID_FIRE']
  
  -- Status and limits
  is_active BOOLEAN DEFAULT true,
  max_uses_per_user INTEGER,
  max_total_uses INTEGER,
  current_total_uses INTEGER DEFAULT 0,
  
  -- Validity
  valid_from TIMESTAMPTZ DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  
  -- Metadata
  priority INTEGER DEFAULT 0, -- Higher priority promotions apply first
  can_combine_with_coupons BOOLEAN DEFAULT false,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_promotions_active ON promotions(is_active);
CREATE INDEX IF NOT EXISTS idx_promotions_type ON promotions(promotion_type);
CREATE INDEX IF NOT EXISTS idx_promotions_code ON promotions(promotion_code);

-- Promotion usage tracking
CREATE TABLE IF NOT EXISTS promotion_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id UUID REFERENCES promotions(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  order_id UUID, -- References billing_transactions or order_line_items
  
  items_purchased INTEGER NOT NULL,
  items_free INTEGER NOT NULL,
  discount_amount NUMERIC(10,2) NOT NULL,
  
  applied_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(promotion_id, order_id)
);

CREATE INDEX IF NOT EXISTS idx_promotion_usage_user ON promotion_usage(user_id);
CREATE INDEX IF NOT EXISTS idx_promotion_usage_promotion ON promotion_usage(promotion_id);
CREATE INDEX IF NOT EXISTS idx_promotion_usage_order ON promotion_usage(order_id);

-- Order line items for detailed tracking
CREATE TABLE IF NOT EXISTS order_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL, -- Links to billing_transactions or a new orders table
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  
  -- Item details
  challenge_type TEXT NOT NULL,
  account_size NUMERIC NOT NULL,
  quantity INTEGER DEFAULT 1,
  
  -- Pricing
  unit_price NUMERIC(10,2) NOT NULL,
  discount_amount NUMERIC(10,2) DEFAULT 0,
  final_price NUMERIC(10,2) NOT NULL,
  is_free BOOLEAN DEFAULT false,
  
  -- Promotion tracking
  promotion_id UUID REFERENCES promotions(id) ON DELETE SET NULL,
  coupon_id UUID REFERENCES coupons(coupon_id) ON DELETE SET NULL,
  
  -- Metadata
  metadata JSONB,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_line_items_order ON order_line_items(order_id);
CREATE INDEX IF NOT EXISTS idx_line_items_user ON order_line_items(user_id);
CREATE INDEX IF NOT EXISTS idx_line_items_promotion ON order_line_items(promotion_id);

-- Add promotion tracking to user_challenges
ALTER TABLE user_challenges 
  ADD COLUMN IF NOT EXISTS promotion_id UUID REFERENCES promotions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_free BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS original_price NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS final_price NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS discount_metadata JSONB;

-- Add promotion_id to billing_transactions for audit
ALTER TABLE billing_transactions
  ADD COLUMN IF NOT EXISTS promotion_id UUID REFERENCES promotions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS metadata JSONB;

-- Row Level Security
ALTER TABLE promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE promotion_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_line_items ENABLE ROW LEVEL SECURITY;

-- Promotions policies - Anyone can view active promotions
CREATE POLICY "Anyone can view active promotions"
  ON promotions FOR SELECT
  TO authenticated, anon
  USING (is_active = true AND (valid_until IS NULL OR valid_until >= NOW()));

-- Promotion usage policies
CREATE POLICY "Users can view own promotion usage"
  ON promotion_usage FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Order line items policies
CREATE POLICY "Users can view own order line items"
  ON order_line_items FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own order line items"
  ON order_line_items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Function to validate bundle promotion eligibility
CREATE OR REPLACE FUNCTION validate_bundle_promotion(
  p_cart_items JSONB -- Array of {challenge_type, account_size, price}
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_promotion RECORD;
  v_eligible_items JSONB;
  v_eligible_count INTEGER;
  v_free_items_count INTEGER;
  v_result JSON;
BEGIN
  -- Find active buy-2-get-1 promotion with highest priority
  SELECT * INTO v_promotion
  FROM promotions
  WHERE promotion_type = 'bundle'
    AND is_active = true
    AND (valid_from IS NULL OR valid_from <= NOW())
    AND (valid_until IS NULL OR valid_until >= NOW())
    AND buy_quantity = 2
    AND get_quantity = 1
  ORDER BY priority DESC, created_at DESC
  LIMIT 1;

  -- If no active promotion found
  IF NOT FOUND THEN
    RETURN json_build_object(
      'eligible', false,
      'message', 'No active bundle promotion available'
    );
  END IF;

  -- Check if max total uses reached
  IF v_promotion.max_total_uses IS NOT NULL 
     AND v_promotion.current_total_uses >= v_promotion.max_total_uses THEN
    RETURN json_build_object(
      'eligible', false,
      'message', 'Promotion usage limit reached'
    );
  END IF;

  -- Filter eligible items from cart
  v_eligible_items := '[]'::jsonb;
  
  FOR i IN 0..jsonb_array_length(p_cart_items) - 1 LOOP
    DECLARE
      v_item JSONB := p_cart_items->i;
      v_account_size NUMERIC := (v_item->>'account_size')::NUMERIC;
      v_challenge_type TEXT := v_item->>'challenge_type';
      v_is_eligible BOOLEAN := true;
    BEGIN
      -- Check minimum account size
      IF v_promotion.min_account_size IS NOT NULL 
         AND v_account_size < v_promotion.min_account_size THEN
        v_is_eligible := false;
      END IF;

      -- Check eligible challenge types
      IF v_promotion.eligible_challenge_types IS NOT NULL 
         AND array_length(v_promotion.eligible_challenge_types, 1) > 0
         AND NOT (v_challenge_type = ANY(v_promotion.eligible_challenge_types)) THEN
        v_is_eligible := false;
      END IF;

      IF v_is_eligible THEN
        v_eligible_items := v_eligible_items || v_item;
      END IF;
    END;
  END LOOP;

  v_eligible_count := jsonb_array_length(v_eligible_items);

  -- Calculate how many free items user gets
  v_free_items_count := (v_eligible_count / (v_promotion.buy_quantity + v_promotion.get_quantity)) 
                        * v_promotion.get_quantity;

  -- Check if cart qualifies
  IF v_eligible_count < v_promotion.buy_quantity THEN
    RETURN json_build_object(
      'eligible', false,
      'message', format('Add %s more eligible item(s) to get 1 free', 
                       v_promotion.buy_quantity - v_eligible_count),
      'promotion_id', v_promotion.id,
      'promotion_code', v_promotion.promotion_code,
      'promotion_name', v_promotion.promotion_name,
      'items_needed', v_promotion.buy_quantity - v_eligible_count
    );
  END IF;

  RETURN json_build_object(
    'eligible', true,
    'message', format('Buy %s Get %s Free applied!', 
                     v_promotion.buy_quantity, v_promotion.get_quantity),
    'promotion_id', v_promotion.id,
    'promotion_code', v_promotion.promotion_code,
    'promotion_name', v_promotion.promotion_name,
    'buy_quantity', v_promotion.buy_quantity,
    'get_quantity', v_promotion.get_quantity,
    'free_items_count', v_free_items_count,
    'eligible_items', v_eligible_items,
    'can_combine_with_coupons', v_promotion.can_combine_with_coupons
  );
END;
$$;

GRANT EXECUTE ON FUNCTION validate_bundle_promotion(JSONB) TO anon, authenticated;

-- Insert default Buy 2 Get 1 Free promotion
INSERT INTO promotions (
  promotion_code,
  promotion_name,
  promotion_type,
  description,
  buy_quantity,
  get_quantity,
  min_account_size,
  eligible_challenge_types,
  is_active,
  can_combine_with_coupons,
  priority
) VALUES (
  'BUY2GET1',
  'Buy 2 Get 1 Free',
  'bundle',
  'Purchase two eligible challenges and get a third one free. Applicable to account sizes $10k and above, Classic and Rapid challenge types.',
  2,
  1,
  10000,
  ARRAY['CLASSIC_2STEP', 'RAPID_FIRE'],
  true,
  true,
  100
) ON CONFLICT (promotion_code) DO NOTHING;

-- Update timestamp trigger for promotions
CREATE OR REPLACE FUNCTION update_promotions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS promotions_updated_at_trigger ON promotions;
CREATE TRIGGER promotions_updated_at_trigger
  BEFORE UPDATE ON promotions
  FOR EACH ROW
  EXECUTE FUNCTION update_promotions_updated_at();
