import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import GradientText from '../components/ui/GradientText';
import { ArrowRight, CheckCircle, Clock, Target, Zap, Gift } from 'lucide-react';
import { apiService } from '../services/apiService';
import { supabase } from '../lib/db';

interface MiniChallengeTemplate {
  id: string;
  name: string;
  description: string;
  duration_hours: number;
  starting_balance: number;
  profit_target: number;
  max_drawdown_pct: number;
  daily_loss_limit_pct: number;
}

export default function MiniChallenge() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<MiniChallengeTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    checkAuth();
    fetchTemplates();
  }, []);

  async function checkAuth() {
    try {
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    } catch (error) {
      console.error('Auth check error:', error);
    }
  }

  async function fetchTemplates() {
    try {
      const result = await apiService.getMiniChallengeTemplates();
      if (result.success && result.data) {
        setTemplates(result.data);
      } else {
        setTemplates(getFallbackTemplates());
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
      setTemplates(getFallbackTemplates());
    } finally {
      setLoading(false);
    }
  }

  function getFallbackTemplates(): MiniChallengeTemplate[] {
    return [
      {
        id: 'quick-start',
        name: 'Quick Start Challenge',
        description: 'Perfect for beginners - prove your skills in 24 hours',
        duration_hours: 24,
        starting_balance: 10000,
        profit_target: 500,
        max_drawdown_pct: 5,
        daily_loss_limit_pct: 3
      },
      {
        id: 'standard',
        name: 'Standard Challenge',
        description: 'Test your consistency over 3 days',
        duration_hours: 72,
        starting_balance: 25000,
        profit_target: 1500,
        max_drawdown_pct: 6,
        daily_loss_limit_pct: 3
      },
      {
        id: 'advanced',
        name: 'Advanced Challenge',
        description: 'Higher targets for experienced traders',
        duration_hours: 120,
        starting_balance: 50000,
        profit_target: 4000,
        max_drawdown_pct: 8,
        daily_loss_limit_pct: 4
      }
    ];
  }

  async function handleEnroll(template: MiniChallengeTemplate) {
    if (!user) {
      navigate('/signup', { state: { returnTo: '/mini-challenge' } });
      return;
    }

    setEnrolling(true);
    try {
      const result = await apiService.enrollMiniChallenge(user.id, template.id);
      if (result.success) {
        navigate('/dashboard', { state: { message: 'Successfully enrolled in mini challenge!' } });
      } else {
        alert(result.error || 'Failed to enroll in mini challenge');
      }
    } catch (error) {
      console.error('Enrollment error:', error);
      alert('Failed to enroll in mini challenge');
    } finally {
      setEnrolling(false);
    }
  }

  const benefits = [
    { icon: <Zap className="text-electric-blue" size={24} />, title: 'Completely Free', description: 'No payment required - start trading instantly' },
    { icon: <Clock className="text-neon-green" size={24} />, title: 'Quick Results', description: 'Get feedback on your trading in hours, not weeks' },
    { icon: <Target className="text-cyber-purple" size={24} />, title: 'Real Trading Rules', description: 'Experience our evaluation criteria risk-free' },
    { icon: <Gift className="text-orange-400" size={24} />, title: '20% Upgrade Discount', description: 'Complete the challenge and unlock exclusive savings' }
  ];

  return (
    <div className="min-h-screen bg-deep-space">
      <Navbar />

      <div className="pt-40 pb-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold mb-6">
              Try Our <GradientText>Free Mini Challenge</GradientText>
            </h1>
            <p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-3xl mx-auto">
              Experience our evaluation system with zero risk. Complete the challenge and earn a 20% discount on any paid challenge.
            </p>
            {!user && (
              <div className="inline-block px-4 py-2 bg-blue-500/20 border border-blue-500/50 rounded-lg text-blue-300 text-sm">
                💡 Sign up to start your free mini challenge
              </div>
            )}
          </div>

          <section className="mb-20">
            <h2 className="text-3xl font-bold text-center mb-12">
              <GradientText>Why Take the Mini Challenge?</GradientText>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {benefits.map((benefit, index) => (
                <div key={index} className="glass-card p-6 text-center hover:border-electric-blue/50 transition-all">
                  <div className="flex justify-center mb-4">
                    {benefit.icon}
                  </div>
                  <h3 className="text-lg font-bold mb-2">{benefit.title}</h3>
                  <p className="text-gray-400 text-sm">{benefit.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mb-20">
            <h2 className="text-3xl font-bold text-center mb-12">
              Choose Your <GradientText>Challenge Template</GradientText>
            </h2>
            
            {loading ? (
              <div className="text-center py-12">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-electric-blue"></div>
                <p className="mt-4 text-gray-400">Loading challenges...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
                {templates.map((template) => (
                  <div
                    key={template.id}
                    className="glass-card p-8 hover:border-electric-blue/50 transition-all group"
                  >
                    <div className="mb-6">
                      <h3 className="text-2xl font-bold mb-2">{template.name}</h3>
                      <p className="text-gray-400">{template.description}</p>
                    </div>

                    <div className="space-y-4 mb-6">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Duration</span>
                        <span className="font-semibold">{template.duration_hours} hours</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Starting Balance</span>
                        <span className="font-semibold text-neon-green">${template.starting_balance.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Profit Target</span>
                        <span className="font-semibold text-electric-blue">${template.profit_target.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Max Drawdown</span>
                        <span className="font-semibold">{template.max_drawdown_pct}%</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Daily Loss Limit</span>
                        <span className="font-semibold">{template.daily_loss_limit_pct}%</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleEnroll(template)}
                      disabled={enrolling}
                      className="w-full btn-gradient py-3 font-semibold flex items-center justify-center space-x-2 group-hover:shadow-lg group-hover:shadow-electric-blue/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span>{enrolling ? 'Enrolling...' : 'Start Free Challenge'}</span>
                      <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                    </button>

                    <div className="mt-4 text-center">
                      <span className="inline-flex items-center text-xs text-green-400">
                        <CheckCircle size={14} className="mr-1" />
                        100% Free - No Credit Card
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mb-20">
            <h2 className="text-3xl font-bold text-center mb-12">
              How It <GradientText>Works</GradientText>
            </h2>
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-16 h-16 bg-gradient-to-br from-electric-blue to-cyber-purple rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-4">
                  1
                </div>
                <h3 className="text-xl font-bold mb-2">Choose Template</h3>
                <p className="text-gray-400">Select a challenge that fits your trading style</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-gradient-to-br from-electric-blue to-cyber-purple rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-4">
                  2
                </div>
                <h3 className="text-xl font-bold mb-2">Start Trading</h3>
                <p className="text-gray-400">Trade on a demo account with real evaluation rules</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-gradient-to-br from-electric-blue to-cyber-purple rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-4">
                  3
                </div>
                <h3 className="text-xl font-bold mb-2">Get Your Reward</h3>
                <p className="text-gray-400">Complete successfully and unlock 20% off paid challenges</p>
              </div>
            </div>
          </section>

          <section className="max-w-4xl mx-auto glass-card p-12 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to <GradientText>Test Your Skills?</GradientText>
            </h2>
            <p className="text-xl text-gray-300 mb-8">
              Join thousands of traders who started their funded trading journey with our free mini challenge.
            </p>
            {user ? (
              <button
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="px-12 py-4 btn-gradient font-semibold text-lg inline-flex items-center space-x-2"
              >
                <span>Choose Your Challenge</span>
                <ArrowRight className="group-hover:translate-x-1 transition-transform" />
              </button>
            ) : (
              <a
                href="/signup"
                className="px-12 py-4 btn-gradient font-semibold text-lg inline-flex items-center space-x-2"
              >
                <span>Sign Up Free</span>
                <ArrowRight className="group-hover:translate-x-1 transition-transform" />
              </a>
            )}
            <p className="text-sm text-gray-400 mt-6">
              No credit card required • Start immediately • Cancel anytime
            </p>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
}
