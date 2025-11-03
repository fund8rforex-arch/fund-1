import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Crown, Star, Zap, ArrowRight, Info } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import GradientText from '../components/ui/GradientText';
import GlassCard from '../components/ui/GlassCard';
import { apiService } from '../services/apiService';

interface SubscriptionPlan {
  id: string;
  plan_code: string;
  plan_name: string;
  description: string;
  duration_months: number;
  monthly_price: number;
  total_price: number;
  discount_percentage: number;
  tier: string;
  unlimited_retries: boolean;
  max_retries: number | null;
  included_challenges: number;
  included_benefits: string[];
  features: string[];
  is_featured: boolean;
}

export default function Pricing() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly'>('quarterly');

  useEffect(() => {
    loadPlans();
  }, []);

  const loadPlans = async () => {
    const result = await apiService.getSubscriptionPlans();
    if (result.success && result.plans) {
      setPlans(result.plans);
    }
    setLoading(false);
  };

  const filteredPlans = plans.filter(plan => {
    if (billingCycle === 'monthly') {
      return plan.duration_months === 1;
    } else {
      return plan.duration_months === 3;
    }
  });

  const standardPlans = filteredPlans.filter(p => p.tier === 'STANDARD');
  const vipPlans = filteredPlans.filter(p => p.tier === 'VIP');

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    navigate('/subscription-checkout', { 
      state: { 
        plan,
        purchaseType: 'subscription'
      } 
    });
  };

  const renderPlanCard = (plan: SubscriptionPlan, isVIP: boolean = false) => {
    const Icon = isVIP ? Crown : Zap;
    
    return (
      <GlassCard 
        key={plan.id} 
        className={`p-8 relative ${plan.is_featured ? 'glow-border' : ''} ${isVIP ? 'border-2 border-yellow-500/30' : ''}`}
      >
        {plan.is_featured && (
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-neon-green to-electric-blue px-4 py-1 rounded-full text-sm font-semibold">
            BEST VALUE
          </div>
        )}
        
        {isVIP && (
          <div className="absolute -top-4 right-4 bg-gradient-to-r from-yellow-500 to-orange-500 px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
            <Crown size={14} />
            VIP
          </div>
        )}

        <div className="flex items-center gap-3 mb-4">
          <div className={`w-12 h-12 rounded-xl ${isVIP ? 'bg-gradient-to-br from-yellow-500/20 to-orange-500/20' : 'bg-gradient-to-br from-neon-green/20 to-electric-blue/20'} flex items-center justify-center`}>
            <Icon className={isVIP ? 'text-yellow-400' : 'text-neon-green'} size={24} />
          </div>
          <div>
            <h3 className="text-2xl font-bold">{plan.plan_name}</h3>
            <p className="text-sm text-gray-400">{plan.tier} Tier</p>
          </div>
        </div>

        <p className="text-gray-400 mb-6 min-h-[60px]">{plan.description}</p>

        <div className="mb-6">
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-5xl font-bold">
              <GradientText>${plan.total_price.toFixed(2)}</GradientText>
            </span>
            {plan.duration_months > 1 && (
              <span className="text-gray-400">
                / {plan.duration_months} months
              </span>
            )}
          </div>
          {plan.duration_months > 1 && (
            <div className="text-sm text-gray-400">
              ${plan.monthly_price.toFixed(2)}/month · Save {plan.discount_percentage}%
            </div>
          )}
          {plan.duration_months === 1 && (
            <div className="text-sm text-gray-400">Billed monthly</div>
          )}
        </div>

        <div className="space-y-3 mb-8">
          {plan.included_benefits?.map((benefit, index) => (
            <div key={index} className="flex items-start gap-3">
              <Check className={`flex-shrink-0 mt-0.5 ${isVIP ? 'text-yellow-400' : 'text-neon-green'}`} size={20} />
              <span className="text-sm">{benefit}</span>
            </div>
          ))}
        </div>

        <button
          onClick={() => handleSelectPlan(plan)}
          className={`w-full py-3 rounded-lg font-semibold transition-all duration-300 flex items-center justify-center gap-2 group ${
            isVIP 
              ? 'bg-gradient-to-r from-yellow-500 to-orange-500 hover:shadow-lg hover:shadow-yellow-500/50' 
              : 'btn-gradient'
          }`}
        >
          Get Started
          <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </GlassCard>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-deep-space flex items-center justify-center">
        <div className="animate-pulse text-xl">Loading subscription plans...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-deep-space">
      <Navbar />
      
      <section className="pt-32 pb-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold mb-6">
              <GradientText>Subscription Plans</GradientText>
            </h1>
            <p className="text-xl text-gray-400 max-w-3xl mx-auto mb-8">
              Choose the perfect plan for your trading journey. Get unlimited retries and focus on becoming profitable.
            </p>
            
            <div className="inline-flex items-center gap-2 p-1 bg-white/5 rounded-lg border border-white/10">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`px-6 py-2 rounded-md font-semibold transition-all ${
                  billingCycle === 'monthly'
                    ? 'bg-gradient-to-r from-neon-green to-electric-blue text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('quarterly')}
                className={`px-6 py-2 rounded-md font-semibold transition-all flex items-center gap-2 ${
                  billingCycle === 'quarterly'
                    ? 'bg-gradient-to-r from-neon-green to-electric-blue text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                3-Month
                <span className="text-xs px-2 py-0.5 bg-neon-green/20 rounded-full">
                  Save up to 25%
                </span>
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8 mb-16">
            {standardPlans.map(plan => renderPlanCard(plan, false))}
            {vipPlans.map(plan => renderPlanCard(plan, true))}
          </div>

          <GlassCard className="p-8 max-w-4xl mx-auto">
            <div className="flex items-start gap-4">
              <Info className="text-electric-blue flex-shrink-0 mt-1" size={24} />
              <div>
                <h3 className="text-xl font-bold mb-4">About Unlimited Retries</h3>
                <div className="space-y-3 text-gray-400">
                  <p>
                    <strong className="text-white">Unlimited Retries:</strong> If you breach your challenge rules, you can instantly restart with the same account size at no additional cost during your subscription period.
                  </p>
                  <p>
                    <strong className="text-white">Fair Usage Policy:</strong> While retries are unlimited, they must be used in good faith for genuine trading attempts. Abuse or system gaming may result in account review.
                  </p>
                  <p>
                    <strong className="text-white">Active Subscription:</strong> Retries are only available while your subscription is active. Once expired or cancelled, standard challenge purchase rules apply.
                  </p>
                  <p>
                    <strong className="text-white">VIP Benefits:</strong> VIP subscribers can run up to 2 challenges simultaneously and get priority customer support with dedicated Discord access.
                  </p>
                </div>
              </div>
            </div>
          </GlassCard>

          <div className="mt-16 text-center">
            <h2 className="text-3xl font-bold mb-6">
              Not ready for a subscription?
            </h2>
            <p className="text-gray-400 mb-8">
              Check out our one-time challenge purchases with various account sizes and trading styles.
            </p>
            <button
              onClick={() => navigate('/challenge-types')}
              className="btn-gradient inline-flex items-center gap-2"
            >
              View Challenge Options
              <ArrowRight size={20} />
            </button>
          </div>

          <div className="mt-20 grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-neon-green/20 to-electric-blue/20 flex items-center justify-center mx-auto mb-4">
                <Star className="text-neon-green" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-2">Flexible Billing</h3>
              <p className="text-gray-400">
                Choose monthly or quarterly billing. Cancel anytime with no penalties.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-neon-green/20 to-electric-blue/20 flex items-center justify-center mx-auto mb-4">
                <Zap className="text-electric-blue" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-2">Instant Access</h3>
              <p className="text-gray-400">
                Get immediate access to your challenge account after subscription activation.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-500/20 to-orange-500/20 flex items-center justify-center mx-auto mb-4">
                <Crown className="text-yellow-400" size={32} />
              </div>
              <h3 className="text-xl font-bold mb-2">VIP Treatment</h3>
              <p className="text-gray-400">
                VIP members get priority support, exclusive signals, and special Discord access.
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
