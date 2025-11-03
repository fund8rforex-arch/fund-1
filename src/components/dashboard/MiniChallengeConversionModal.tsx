import { useState } from 'react';
import { X, Zap, Gift, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  runId: string;
  discountPercentage?: number;
}

export default function MiniChallengeConversionModal({ 
  isOpen, 
  onClose, 
  runId,
  discountPercentage = 20 
}: Props) {
  const navigate = useNavigate();
  const [selectedChallenge, setSelectedChallenge] = useState<string | null>(null);

  if (!isOpen) return null;

  const challengeOptions = [
    {
      code: 'CLASSIC_2STEP',
      name: 'Classic 2-Step',
      icon: '🏆',
      description: 'Industry standard evaluation',
      originalPrice: 19,
      discountedPrice: 15.20,
      popular: true
    },
    {
      code: 'RAPID_FIRE',
      name: 'Rapid Fire',
      icon: '⚡',
      description: '1-Step instant funding',
      originalPrice: 14,
      discountedPrice: 11.20,
      popular: false
    },
    {
      code: 'PAYG_2STEP',
      name: 'Pay-As-You-Go',
      icon: '💳',
      description: 'Split payment option',
      originalPrice: 12,
      discountedPrice: 9.60,
      popular: false
    },
    {
      code: 'AGGRESSIVE_2STEP',
      name: 'Aggressive 2-Step',
      icon: '🔥',
      description: 'High risk, high reward',
      originalPrice: 16,
      discountedPrice: 12.80,
      popular: false
    },
    {
      code: 'SWING_PRO',
      name: 'Swing Trader Pro',
      icon: '📈',
      description: 'Weekend holds allowed',
      originalPrice: 18,
      discountedPrice: 14.40,
      popular: false
    },
    {
      code: 'ELITE_ROYAL',
      name: 'Elite Royal',
      icon: '👑',
      description: 'High stakes premium',
      originalPrice: 1699,
      discountedPrice: 1359.20,
      popular: false
    }
  ];

  function handleUpgrade() {
    if (!selectedChallenge) {
      alert('Please select a challenge type');
      return;
    }

    const challenge = challengeOptions.find(c => c.code === selectedChallenge);
    if (challenge) {
      navigate('/challenge-types', { 
        state: { 
          preselectedChallenge: challenge.code,
          discountCode: `MINI20_${runId}`,
          discountPercentage: discountPercentage
        } 
      });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="glass-card max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-deep-space/95 backdrop-blur-md p-6 border-b border-white/10 flex items-center justify-between z-10">
          <div>
            <h2 className="text-3xl font-bold flex items-center space-x-2">
              <Gift className="text-neon-green" size={32} />
              <span>Congratulations!</span>
            </h2>
            <p className="text-gray-400 mt-1">You've unlocked an exclusive {discountPercentage}% discount</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6">
          <div className="bg-gradient-to-r from-electric-blue/20 to-neon-green/20 border border-electric-blue/30 rounded-lg p-6 mb-8 text-center">
            <div className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-neon-green mb-2">
              {discountPercentage}% OFF
            </div>
            <p className="text-lg text-gray-300">
              Exclusive offer for completing the mini challenge!
            </p>
            <p className="text-sm text-gray-400 mt-2">
              This discount applies to your first paid challenge purchase
            </p>
          </div>

          <h3 className="text-xl font-bold mb-4">Choose Your Challenge Type</h3>
          <p className="text-gray-400 mb-6">
            Select a challenge below to apply your discount automatically at checkout
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {challengeOptions.map((challenge) => (
              <div
                key={challenge.code}
                onClick={() => setSelectedChallenge(challenge.code)}
                className={`relative p-4 border-2 rounded-lg cursor-pointer transition-all ${
                  selectedChallenge === challenge.code
                    ? 'border-electric-blue bg-electric-blue/10'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                {challenge.popular && (
                  <div className="absolute -top-2 right-4 px-2 py-1 bg-blue-500 text-white text-xs font-bold rounded">
                    POPULAR
                  </div>
                )}
                
                <div className="flex items-start space-x-3">
                  <div className="text-3xl">{challenge.icon}</div>
                  <div className="flex-1">
                    <h4 className="font-bold mb-1">{challenge.name}</h4>
                    <p className="text-xs text-gray-400 mb-2">{challenge.description}</p>
                    <div className="flex items-baseline space-x-2">
                      <span className="text-sm text-gray-500 line-through">
                        ${challenge.originalPrice}
                      </span>
                      <span className="text-lg font-bold text-neon-green">
                        ${challenge.discountedPrice}
                      </span>
                      <span className="text-xs text-neon-green">
                        (5k account)
                      </span>
                    </div>
                  </div>
                  {selectedChallenge === challenge.code && (
                    <div className="flex-shrink-0">
                      <div className="w-6 h-6 bg-electric-blue rounded-full flex items-center justify-center">
                        <div className="w-3 h-3 bg-white rounded-full"></div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 mb-6">
            <div className="flex items-start space-x-3">
              <Zap className="text-yellow-400 flex-shrink-0 mt-0.5" size={20} />
              <div>
                <h4 className="font-semibold text-yellow-400 mb-1">Limited Time Offer</h4>
                <p className="text-sm text-gray-300">
                  Your {discountPercentage}% discount is ready to use. Complete your purchase within 7 days to claim this exclusive offer.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-6 py-3 glass-card hover:bg-white/5 font-semibold transition-all"
            >
              Maybe Later
            </button>
            <button
              onClick={handleUpgrade}
              disabled={!selectedChallenge}
              className="flex-1 btn-gradient px-6 py-3 font-semibold flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>Claim Discount & Upgrade</span>
              <ArrowRight size={20} />
            </button>
          </div>

          <p className="text-center text-xs text-gray-500 mt-4">
            By proceeding, you'll be redirected to the challenge selection page with your discount pre-applied
          </p>
        </div>
      </div>
    </div>
  );
}
