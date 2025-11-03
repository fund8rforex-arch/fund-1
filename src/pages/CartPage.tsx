import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Cart from '../components/Cart';
import { CartItem, CartCalculation } from '../services/cartService';
import GradientText from '../components/ui/GradientText';
import { ArrowLeft, Plus } from 'lucide-react';
import { getCurrentUser } from '../lib/auth';

export default function CartPage() {
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [couponCode, setCouponCode] = useState('');
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    loadCartFromStorage();
    loadUser();
  }, []);

  const loadUser = async () => {
    const currentUser = await getCurrentUser();
    setUser(currentUser);
  };

  const loadCartFromStorage = () => {
    try {
      const savedCart = localStorage.getItem('shopping_cart');
      if (savedCart) {
        const items = JSON.parse(savedCart);
        setCartItems(items);
      }
    } catch (error) {
      console.error('Error loading cart from storage:', error);
    }
  };

  const saveCartToStorage = (items: CartItem[]) => {
    try {
      localStorage.setItem('shopping_cart', JSON.stringify(items));
    } catch (error) {
      console.error('Error saving cart to storage:', error);
    }
  };

  const handleRemoveItem = (index: number) => {
    const newItems = cartItems.filter((_, i) => i !== index);
    setCartItems(newItems);
    saveCartToStorage(newItems);
    window.dispatchEvent(new Event('cartUpdated'));
  };

  const handleClearCart = () => {
    if (confirm('Are you sure you want to clear your cart?')) {
      setCartItems([]);
      localStorage.removeItem('shopping_cart');
      window.dispatchEvent(new Event('cartUpdated'));
    }
  };

  const handleCheckout = (calculation: CartCalculation) => {
    if (!user) {
      // Save cart and redirect to signup
      navigate('/signup', {
        state: {
          returnTo: '/cart',
          cartItems,
          couponCode
        }
      });
      return;
    }

    // Navigate to payment with cart data
    navigate('/payment', {
      state: {
        cartItems,
        calculation,
        couponCode
      }
    });
  };

  const handleCouponChange = (code: string) => {
    setCouponCode(code);
  };

  return (
    <div className="min-h-screen bg-deep-space">
      <Navbar />

      <div className="pt-40 pb-20 px-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={() => navigate('/challenge-types')}
              className="flex items-center space-x-2 text-gray-400 hover:text-white transition-colors mb-4"
            >
              <ArrowLeft size={20} />
              <span>Continue Shopping</span>
            </button>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              <GradientText>Shopping Cart</GradientText>
            </h1>
            <p className="text-xl text-gray-400">
              Review your challenges and apply discounts
            </p>
          </div>

          {/* Bundle Promotion Info Banner */}
          {cartItems.length > 0 && (
            <div className="mb-6 glass-card p-6 border border-neon-green/30">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-br from-neon-green to-electric-blue rounded-full flex items-center justify-center">
                  <Plus size={24} className="font-bold" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold mb-2">🎁 Buy 2 Get 1 Free!</h3>
                  <p className="text-sm text-gray-400 mb-2">
                    Purchase 2 eligible challenges and get a 3rd one absolutely free!
                  </p>
                  <ul className="text-xs text-gray-500 space-y-1">
                    <li>✓ Applies to account sizes $10K and above</li>
                    <li>✓ Valid for Classic 2-Step and Rapid Fire challenges</li>
                    <li>✓ Can be combined with coupon codes</li>
                    <li>✓ Lowest priced item becomes free</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Cart Component */}
          <Cart
            items={cartItems}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onCheckout={handleCheckout}
            couponCode={couponCode}
            onCouponChange={handleCouponChange}
          />

          {/* Add More Items */}
          {cartItems.length > 0 && (
            <div className="mt-8 text-center">
              <button
                onClick={() => navigate('/challenge-types')}
                className="inline-flex items-center space-x-2 text-neon-green hover:text-electric-blue transition-colors font-semibold"
              >
                <Plus size={20} />
                <span>Add More Challenges</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
