# Bundle Discount Feature - Buy 2 Get 1 Free

## Overview

The Bundle Discount feature implements a "Buy 2 Get 1 Free" promotion system for challenge purchases. This allows users to get a third challenge for free when they purchase two eligible challenges.

## Features

- **Automatic Detection**: The system automatically detects when a cart qualifies for the promotion
- **Eligibility Criteria**:
  - Account size must be ≥$10,000
  - Challenge type must be Classic 2-Step or Rapid Fire
  - No mixing of Pay-As-You-Go challenges with other types
- **Discount Application**: The cheapest eligible item in the cart becomes free
- **Coupon Compatibility**: Can be combined with coupon codes (bundle applies first, then coupon on remaining items)
- **Scalability**: Works with multiple sets (e.g., buy 4 get 2 free, buy 5 get 2 free)

## Architecture

### Database Schema

#### New Tables

1. **promotions** - Stores promotion definitions
   - `id`, `promotion_code`, `promotion_name`
   - `promotion_type` (bundle, coupon, seasonal)
   - `buy_quantity`, `get_quantity` (for bundle type)
   - `min_account_size`, `eligible_challenge_types`
   - `is_active`, `max_uses_per_user`, `max_total_uses`
   - `priority`, `can_combine_with_coupons`

2. **promotion_usage** - Tracks promotion usage
   - Links promotions to orders and users
   - Tracks items purchased/free and discount amount

3. **order_line_items** - Detailed line items for orders
   - Individual challenge details with pricing breakdown
   - Links to promotions and coupons applied

#### Table Modifications

- **user_challenges**: Added `promotion_id`, `is_free`, `original_price`, `final_price`, `discount_metadata`
- **billing_transactions**: Added `promotion_id`, `metadata` for audit trail

### Backend API

#### New Routes (`/api/cart`)

1. **POST /api/cart/validate**
   - Validates cart items
   - Checks bundle promotion eligibility
   - Returns validation status and promotion details

2. **POST /api/cart/calculate**
   - Calculates cart totals with all discounts
   - Accepts optional coupon code
   - Returns line items with pricing breakdown

3. **POST /api/cart/purchase**
   - Processes multi-item cart purchase
   - Creates billing transaction and line items
   - Records promotion usage
   - Creates user challenges with promotion tracking

4. **GET /api/cart/promotions**
   - Returns active bundle promotions

5. **GET /api/cart/user-promotions/:userId**
   - Returns user's promotion usage history

#### Services

**bundleDiscountService.js**
- `validateBundlePromotion(cartItems)` - Check eligibility
- `applyBundleDiscount(cartItems, couponData)` - Calculate final pricing
- `isItemEligible(challengeType, accountSize)` - Check individual item
- `recordPromotionUsage(...)` - Track usage
- `validateCartItems(cartItems)` - Validate cart composition

#### Database Functions

**validate_bundle_promotion(p_cart_items JSONB)**
- Checks active promotions
- Filters eligible items from cart
- Calculates free items count
- Returns eligibility status and details

**increment_promotion_usage(p_promotion_id UUID)**
- Safely increments promotion usage counter

### Frontend

#### Components

**Cart.tsx**
- Displays cart items with pricing
- Shows bundle promotion banner when eligible
- Highlights free items
- Shows discount breakdown
- Supports coupon code entry
- Real-time calculation display

**CartPage.tsx**
- Full cart page with navigation
- Bundle promotion information banner
- Integration with authentication flow
- LocalStorage cart persistence

#### Services

**cartService.ts**
- `validateCart()` - Validate cart items
- `calculateCart()` - Get pricing with discounts
- `purchaseCart()` - Process purchase
- `getActivePromotions()` - Get available promotions
- TypeScript interfaces for type safety

### Navigation Flow

1. **Browse Challenges** → ChallengeTypes page
2. **Add to Cart** → Item added to localStorage, redirect to Cart
3. **Review Cart** → See bundle discount status, apply coupons
4. **Checkout** → Navigate to payment (with signup if needed)
5. **Purchase** → Process order, create challenges, record promotion usage

## Discount Precedence Rules

1. **Bundle Discount First**: Free items are determined based on cart composition
2. **Coupon Second**: Coupon discount applies only to non-free items
3. **Final Total**: Subtotal - Bundle Discount - Coupon Discount

### Example Calculation

Cart:
- Classic 2-Step $10K: $38
- Rapid Fire $25K: $50
- Classic 2-Step $50K: $186

With 10% coupon:

```
Subtotal: $274.00
Bundle Discount (cheapest free): -$38.00
Coupon (10% on $236): -$23.60
Total: $212.40
```

## Usage Examples

### Adding Items to Cart

```typescript
// In ChallengeTypes.tsx
const handleAddToCart = (tier: PricingTier) => {
  const cartItem: CartItem = {
    challenge_type: 'CLASSIC_2STEP',
    account_size: 10000,
    price: 38
  };
  
  let cart = JSON.parse(localStorage.getItem('shopping_cart') || '[]');
  cart.push(cartItem);
  localStorage.setItem('shopping_cart', JSON.stringify(cart));
  
  navigate('/cart');
};
```

### Calculating Cart

```typescript
// Frontend
const result = await cartService.calculateCart(cartItems, 'COUPON10');

console.log(result.bundle_promotion); // { promotion_code: 'BUY2GET1', ... }
console.log(result.pricing.final_total); // Final price after all discounts
```

### Backend Purchase

```javascript
// Backend route
const cartResult = await bundleDiscountService.applyBundleDiscount(
  cart_items, 
  couponData
);

// Create billing transaction
await supabase.from('billing_transactions').insert({
  user_id,
  amount: cartResult.pricing.final_total,
  promotion_id: cartResult.bundle_promotion?.promotion_id,
  metadata: {
    line_items: cartResult.line_items,
    pricing: cartResult.pricing
  }
});

// Record promotion usage
if (cartResult.bundle_promotion) {
  await bundleDiscountService.recordPromotionUsage(
    user_id,
    order_id,
    promotion_id,
    items_purchased,
    items_free,
    discount_amount
  );
}
```

## Validation Rules

### Cart Validation

1. **No Empty Carts**: Must have at least one item
2. **No Duplicates**: Same challenge type + account size combination
3. **No Mixing PAYG**: Pay-As-You-Go cannot be mixed with other types
4. **Valid Items**: All items must exist in database

### Promotion Eligibility

1. **Account Size**: Must be ≥$10,000 (configurable in database)
2. **Challenge Types**: Must be in `eligible_challenge_types` array
3. **Minimum Items**: Need at least 2 qualifying items (buy_quantity)
4. **Usage Limits**: Respects per-user and total usage limits
5. **Active Period**: Promotion must be active and within valid dates

## Admin Configuration

Promotions can be configured in the `promotions` table:

```sql
INSERT INTO promotions (
  promotion_code,
  promotion_name,
  promotion_type,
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
  2,
  1,
  10000,
  ARRAY['CLASSIC_2STEP', 'RAPID_FIRE'],
  true,
  true,
  100
);
```

## Testing

### Unit Tests

Run backend tests:
```bash
node backend/tests/bundleDiscount.test.js
```

Test coverage:
- Cart validation (empty, duplicates, mixing types)
- Bundle discount calculation (2, 3, 6 items)
- Coupon combination
- Mixed eligible/ineligible items
- Discount precedence rules

### Manual Testing Scenarios

1. **Happy Path**
   - Add 3 eligible challenges to cart
   - Verify 1 item shows as FREE
   - Complete purchase
   - Verify challenges created with promotion metadata

2. **Ineligible Items**
   - Add 2 challenges with $5K account size
   - Verify bundle promotion NOT applied
   - Add 1 more $10K+ challenge
   - Still not eligible (only 1 eligible item)

3. **Coupon + Bundle**
   - Add 3 eligible challenges
   - Apply valid coupon code
   - Verify both discounts applied correctly
   - Verify free item doesn't get coupon discount

4. **Edge Cases**
   - Empty cart
   - Duplicate items
   - Mixing PAYG with others
   - 6 items (2 free)
   - Promotion usage limits reached

## Security Considerations

- All price calculations done server-side
- Client cannot manipulate discount amounts
- Promotion validation uses database functions
- Usage tracking prevents abuse
- Row Level Security (RLS) policies protect data
- Audit trail via billing_transactions metadata

## Performance Optimization

- Cart stored in localStorage (fast, no DB calls)
- Calculations use indexed database queries
- Batch operations for multi-item purchases
- Efficient JSONB operations for metadata

## Future Enhancements

1. **Time-Limited Promotions**: Specific start/end dates
2. **Tiered Discounts**: Different percentages by cart value
3. **First Purchase Bonus**: Extra discount for new users
4. **Referral Bonuses**: Additional discount with referral code
5. **VIP Member Perks**: Better discounts for subscription holders
6. **Email Notifications**: Alert users when promotions are active
7. **Admin Dashboard**: Manage promotions via UI

## Troubleshooting

### Common Issues

1. **Promotion not applying**
   - Check account sizes are ≥$10K
   - Verify challenge types are CLASSIC_2STEP or RAPID_FIRE
   - Ensure promotion is active in database

2. **Wrong item marked as free**
   - System always marks cheapest eligible item as free
   - This is intentional to maximize user savings

3. **Coupon not combining**
   - Check `can_combine_with_coupons` flag in promotion
   - Verify coupon is valid for challenge types

## Support

For issues or questions:
- Backend logs: Check `backend/logs/`
- Database: Query `promotion_usage` table for audit trail
- Frontend: Check browser console for cart service errors
