import React, { useEffect, useState } from 'react';
import { ShoppingCart, X, Gift, Tag, AlertCircle, CheckCircle2 } from 'lucide-react';
import { CartItem, CartCalculation, cartService } from '../services/cartService';
import GradientText from './ui/GradientText';

interface CartProps {
  items: CartItem[];
  onRemoveItem: (index: number) => void;
  onClearCart: () => void;
  onCheckout: (calculation: CartCalculation) => void;
  couponCode?: string;
  onCouponChange?: (code: string) => void;
}

export default function Cart({
  items,
  onRemoveItem,
  onClearCart,
  onCheckout,
  couponCode,
  onCouponChange
}: CartProps) {
  const [calculation, setCalculation] = useState<CartCalculation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localCouponCode, setLocalCouponCode] = useState(couponCode || '');

  useEffect(() => {
    if (items.length > 0) {
      calculateCart();
    }
  }, [items, couponCode]);

  const calculateCart = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await cartService.calculateCart(items, couponCode);
      setCalculation(result);
    } catch (err: any) {
      setError(err.message || 'Failed to calculate cart');
      console.error('Cart calculation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyCoupon = () => {
    if (onCouponChange) {
      onCouponChange(localCouponCode.trim());
    }
  };

  const handleCheckout = () => {
    if (calculation) {
      onCheckout(calculation);
    }
  };

  const formatCurrency = (amount: number) => {
    return `$${amount.toFixed(2)}`;
  };

  const getChallengeDisplayName = (challengeType: string): string => {
    const names: Record<string, string> = {
      'CLASSIC_2STEP': 'Classic 2-Step',
      'RAPID_FIRE': 'Rapid Fire',
      'PAYG_2STEP': 'Pay-As-You-Go',
      'AGGRESSIVE_2STEP': 'Aggressive 2-Step',
      'SWING_PRO': 'Swing Pro',
      'ELITE_ROYAL': 'Elite Royal'
    };
    return names[challengeType] || challengeType;
  };

  const formatAccountSize = (size: number): string => {
    if (size >= 1000000) {
      return `$${(size / 1000000).toFixed(1)}M`;
    }
    return `$${(size / 1000).toFixed(0)}K`;
  };

  if (items.length === 0) {
    return (
      <div className="glass-card p-8 text-center">
        <ShoppingCart className="mx-auto mb-4 text-gray-500" size={48} />
        <h3 className="text-xl font-bold mb-2">Your cart is empty</h3>
        <p className="text-gray-400">Add challenges to get started</p>
      </div>
    );
  }

  return (
    <div className="glass-card p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold flex items-center space-x-2">
          <ShoppingCart size={24} />
          <span>Shopping Cart</span>
          <span className="text-sm text-gray-400">({items.length} items)</span>
        </h2>
        <button
          onClick={onClearCart}
          className="text-sm text-red-400 hover:text-red-300 transition-colors"
        >
          Clear Cart
        </button>
      </div>

      {/* Bundle Promotion Banner */}
      {calculation?.validation && !calculation.validation.eligible && calculation.validation.items_needed && (
        <div className="mb-4 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg flex items-start space-x-3">
          <AlertCircle className="text-blue-400 flex-shrink-0 mt-0.5" size={20} />
          <div>
            <p className="text-sm text-blue-300 font-semibold">
              {calculation.validation.message}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Eligible for account sizes $10K+ with Classic or Rapid Fire challenges
            </p>
          </div>
        </div>
      )}

      {calculation?.bundle_promotion && (
        <div className="mb-4 p-4 bg-green-500/10 border border-green-500/30 rounded-lg flex items-start space-x-3">
          <Gift className="text-green-400 flex-shrink-0 mt-0.5" size={20} />
          <div>
            <p className="text-sm text-green-300 font-semibold">
              🎉 {calculation.bundle_promotion.promotion_name} Applied!
            </p>
            <p className="text-xs text-gray-400 mt-1">
              You're getting {calculation.bundle_promotion.free_items_count} challenge{calculation.bundle_promotion.free_items_count > 1 ? 's' : ''} for free
            </p>
          </div>
        </div>
      )}

      {/* Cart Items */}
      <div className="space-y-3 mb-6">
        {calculation?.line_items.map((item, index) => (
          <div
            key={index}
            className={`p-4 rounded-lg border transition-all ${
              item.is_free
                ? 'bg-green-500/5 border-green-500/30'
                : 'bg-white/5 border-white/10'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <h3 className="font-semibold">
                    {getChallengeDisplayName(item.challenge_type)}
                  </h3>
                  {item.is_free && (
                    <span className="px-2 py-0.5 bg-green-500 text-white text-xs font-bold rounded-full">
                      FREE
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-400">
                  Account Size: {formatAccountSize(item.account_size)}
                </p>
                {item.coupon_applied && (
                  <p className="text-xs text-blue-400 mt-1 flex items-center space-x-1">
                    <Tag size={12} />
                    <span>Coupon "{item.coupon_applied}" applied</span>
                  </p>
                )}
              </div>
              <div className="text-right flex flex-col items-end space-y-1">
                {item.discount_amount > 0 && !item.is_free && (
                  <span className="text-xs text-gray-500 line-through">
                    {formatCurrency(item.unit_price)}
                  </span>
                )}
                <span className={`font-bold ${item.is_free ? 'text-green-400' : 'text-white'}`}>
                  {formatCurrency(item.final_price)}
                </span>
                <button
                  onClick={() => onRemoveItem(index)}
                  className="text-red-400 hover:text-red-300 transition-colors"
                  title="Remove from cart"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Coupon Input */}
      <div className="mb-6 p-4 bg-white/5 rounded-lg">
        <label className="block text-sm font-semibold mb-2">Have a coupon code?</label>
        <div className="flex space-x-2">
          <input
            type="text"
            value={localCouponCode}
            onChange={(e) => setLocalCouponCode(e.target.value.toUpperCase())}
            placeholder="Enter code"
            className="flex-1 px-4 py-2 bg-white/10 border border-white/20 rounded-lg focus:outline-none focus:border-neon-green"
          />
          <button
            onClick={handleApplyCoupon}
            disabled={!localCouponCode.trim()}
            className="px-6 py-2 bg-gradient-to-r from-neon-green to-electric-blue rounded-lg font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Apply
          </button>
        </div>
      </div>

      {/* Price Breakdown */}
      {calculation && (
        <div className="space-y-3 mb-6 p-4 bg-white/5 rounded-lg">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Subtotal</span>
            <span>{formatCurrency(calculation.pricing.subtotal)}</span>
          </div>

          {calculation.pricing.bundle_discount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-green-400 flex items-center space-x-1">
                <Gift size={14} />
                <span>Bundle Discount</span>
              </span>
              <span className="text-green-400">
                -{formatCurrency(calculation.pricing.bundle_discount)}
              </span>
            </div>
          )}

          {calculation.pricing.coupon_discount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-blue-400 flex items-center space-x-1">
                <Tag size={14} />
                <span>Coupon Discount</span>
              </span>
              <span className="text-blue-400">
                -{formatCurrency(calculation.pricing.coupon_discount)}
              </span>
            </div>
          )}

          {calculation.pricing.total_discount > 0 && (
            <div className="pt-3 border-t border-white/10">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Total Savings</span>
                <span className="text-green-400 font-semibold">
                  -{formatCurrency(calculation.pricing.total_discount)}
                </span>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-white/10">
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>
                <GradientText>{formatCurrency(calculation.pricing.final_total)}</GradientText>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start space-x-3">
          <AlertCircle className="text-red-400 flex-shrink-0 mt-0.5" size={20} />
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {/* Checkout Button */}
      <button
        onClick={handleCheckout}
        disabled={loading || !calculation}
        className="w-full py-4 bg-gradient-to-r from-neon-green to-electric-blue rounded-lg font-bold text-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
      >
        {loading ? (
          <>
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
            <span>Calculating...</span>
          </>
        ) : (
          <>
            <CheckCircle2 size={20} />
            <span>Proceed to Checkout</span>
          </>
        )}
      </button>

      {/* Security Notice */}
      <p className="text-xs text-gray-500 text-center mt-4">
        🔒 Secure checkout with 256-bit SSL encryption
      </p>
    </div>
  );
}
