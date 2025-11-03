/*
  # Add increment_promotion_usage function
  
  Function to safely increment promotion usage counter
*/

CREATE OR REPLACE FUNCTION increment_promotion_usage(
  p_promotion_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE promotions
  SET 
    current_total_uses = COALESCE(current_total_uses, 0) + 1,
    updated_at = NOW()
  WHERE id = p_promotion_id;
END;
$$;

GRANT EXECUTE ON FUNCTION increment_promotion_usage(UUID) TO authenticated;
