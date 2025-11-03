import { apiService } from './apiService';

export interface CartItem {
  challenge_type: string;
  challenge_name?: string;
  account_size: number;
  price: number;
}

export interface LineItem {
  challenge_type: string;
  account_size: number;
  unit_price: number;
  discount_amount: number;
  final_price: number;
  is_free: boolean;
  promotion_applied?: string | null;
  coupon_applied?: string | null;
}

export interface BundlePromotion {
  promotion_id: string;
  promotion_code: string;
  promotion_name: string;
  free_items_count: number;
}

export interface CartCalculation {
  line_items: LineItem[];
  bundle_promotion: BundlePromotion | null;
  pricing: {
    subtotal: number;
    bundle_discount: number;
    coupon_discount: number;
    total_discount: number;
    final_total: number;
  };
  validation: {
    eligible: boolean;
    message: string;
    items_needed?: number;
  };
}

export interface PurchaseResult {
  order_id: string;
  billing_transaction: any;
  user_challenges: any[];
  line_items: LineItem[];
  pricing: CartCalculation['pricing'];
  bundle_promotion: BundlePromotion | null;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const cartService = {
  /**
   * Validate cart and check bundle promotion eligibility
   */
  async validateCart(cartItems: CartItem[]) {
    try {
      const response = await fetch(`${API_URL}/cart/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cart_items: cartItems
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to validate cart');
      }

      return result.data;
    } catch (error) {
      console.error('Error validating cart:', error);
      throw error;
    }
  },

  /**
   * Calculate cart totals with discounts
   */
  async calculateCart(cartItems: CartItem[], couponCode?: string): Promise<CartCalculation> {
    try {
      const response = await fetch(`${API_URL}/cart/calculate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cart_items: cartItems,
          coupon_code: couponCode
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to calculate cart');
      }

      return result.data;
    } catch (error) {
      console.error('Error calculating cart:', error);
      throw error;
    }
  },

  /**
   * Purchase cart items
   */
  async purchaseCart(
    userId: string,
    cartItems: CartItem[],
    couponCode?: string,
    paymentDetails?: any
  ): Promise<PurchaseResult> {
    try {
      const response = await fetch(`${API_URL}/cart/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: userId,
          cart_items: cartItems,
          coupon_code: couponCode,
          payment_details: paymentDetails
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to purchase cart');
      }

      return result.data;
    } catch (error) {
      console.error('Error purchasing cart:', error);
      throw error;
    }
  },

  /**
   * Get active bundle promotions
   */
  async getActivePromotions() {
    try {
      const response = await fetch(`${API_URL}/cart/promotions`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to fetch promotions');
      }

      return result.data;
    } catch (error) {
      console.error('Error fetching promotions:', error);
      return [];
    }
  },

  /**
   * Get user's promotion usage history
   */
  async getUserPromotions(userId: string) {
    try {
      const response = await fetch(`${API_URL}/cart/user-promotions/${userId}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to fetch user promotions');
      }

      return result.data;
    } catch (error) {
      console.error('Error fetching user promotions:', error);
      return [];
    }
  }
};

export default cartService;
