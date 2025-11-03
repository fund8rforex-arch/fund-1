import { Menu, X, ShoppingCart } from 'lucide-react';
import { useState, useEffect } from 'react';
import GradientText from './ui/GradientText';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [cartItemCount, setCartItemCount] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // Load cart count from localStorage
    const updateCartCount = () => {
      try {
        const savedCart = localStorage.getItem('shopping_cart');
        if (savedCart) {
          const items = JSON.parse(savedCart);
          setCartItemCount(items.length);
        } else {
          setCartItemCount(0);
        }
      } catch (error) {
        setCartItemCount(0);
      }
    };

    updateCartCount();

    // Listen for storage events (cart updates)
    window.addEventListener('storage', updateCartCount);
    
    // Custom event for same-tab updates
    window.addEventListener('cartUpdated', updateCartCount);

    return () => {
      window.removeEventListener('storage', updateCartCount);
      window.removeEventListener('cartUpdated', updateCartCount);
    };
  }, []);

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 glass-card border-b border-white/10 transition-all duration-300 ${scrolled ? 'py-2' : 'py-0'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <a href="/" className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-gradient-to-br from-electric-blue to-cyber-purple rounded-lg flex items-center justify-center">
              <span className="text-xl font-bold">F8</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-heading font-bold"><GradientText>Fund8r</GradientText></span>
              <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-400 text-xs rounded-full border border-yellow-500/30">
                beta
              </span>
            </div>
          </a>

          <div className="hidden md:flex items-center space-x-8">
            <a href="/#how-it-works" className="hover:text-electric-blue transition-colors">How It Works</a>
            <a href="/challenge-types" className="hover:text-electric-blue transition-colors">Challenges</a>
            <a href="/faq" className="hover:text-electric-blue transition-colors">FAQ</a>
            <a href="/about" className="hover:text-electric-blue transition-colors">About</a>
            <a href="/contact" className="hover:text-electric-blue transition-colors">Contact</a>
          </div>

          <div className="hidden md:flex items-center space-x-4">
            <a href="/cart" className="relative p-2 hover:text-electric-blue transition-colors">
              <ShoppingCart size={24} />
              {cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-neon-green text-deep-space text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                  {cartItemCount}
                </span>
              )}
            </a>
            <a href="/login" className="px-6 py-2 text-white hover:text-electric-blue transition-colors relative group">
              Login
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-electric-blue transition-all group-hover:w-full"></span>
            </a>
            <a href="/signup" className="btn-gradient">
              Get Started
            </a>
          </div>

          <button
            className="md:hidden"
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="md:hidden glass-card border-t border-white/10">
          <div className="px-4 pt-2 pb-4 space-y-3">
            <a href="/#how-it-works" className="block py-2 hover:text-electric-blue transition-colors">How It Works</a>
            <a href="/challenge-types" className="block py-2 hover:text-electric-blue transition-colors">Challenges</a>
            <a href="/faq" className="block py-2 hover:text-electric-blue transition-colors">FAQ</a>
            <a href="/about" className="block py-2 hover:text-electric-blue transition-colors">About</a>
            <a href="/contact" className="block py-2 hover:text-electric-blue transition-colors">Contact</a>
            <div className="pt-4 space-y-2">
              <a href="/cart" className="block w-full px-6 py-2 text-white hover:text-electric-blue transition-colors text-center flex items-center justify-center space-x-2">
                <ShoppingCart size={20} />
                <span>Cart</span>
                {cartItemCount > 0 && (
                  <span className="bg-neon-green text-deep-space text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                    {cartItemCount}
                  </span>
                )}
              </a>
              <a href="/login" className="block w-full px-6 py-2 text-white hover:text-electric-blue transition-colors text-center">
                Login
              </a>
              <a href="/signup" className="block w-full text-center btn-gradient">
                Get Started
              </a>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
