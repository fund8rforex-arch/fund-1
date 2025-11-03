import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../lib/auth';
import { supabase } from '../lib/db';
import { apiService } from '../services/apiService';
import { Copy, Check, Loader, AlertCircle, CheckCircle2, Crown, Zap } from 'lucide-react';
import GradientText from '../components/ui/GradientText';
import GlassCard from '../components/ui/GlassCard';

const WALLETS = {
  ETH: '0x461bBf1B66978fE97B1A2bcEc52FbaB6aEDDF256',
  SOL: 'GZGsfmqx6bAYdXiVQs3QYfPFPjyfQggaMtBp5qm5R7r3'
};

const API_KEYS = {
  ETHERSCAN: 'R4ME8GMBMNT47DYT6E8E3ZQWA9NYXISBHR',
  SOLSCAN: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJjcmVhdGVkQXQiOjE3NTU4NjQ1OTM3MDYsImVtYWlsIjoidHJhZGVycmVkZ2Vwcm9AZ21haWwuY29tIiwiYWN0aW9uIjoidG9rZW4tYXBpIiwiYXBpVmVyc2lvbiI6InYyIiwiaWF0IjoxNzU1ODY0NTkzfQ.r01wCcgg5IHtPqyFVyllfo2YZcyP55Cc6szaQuHre9c'
};

export default function SubscriptionCheckout() {
  const navigate = useNavigate();
  const location = useLocation();
  const plan = location.state?.plan;

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [selectedCrypto, setSelectedCrypto] = useState<'ETH' | 'SOL'>('ETH');
  const [copied, setCopied] = useState(false);
  const [transactionHash, setTransactionHash] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'checking' | 'success' | 'failed'>('idle');
  const [cryptoPrices, setCryptoPrices] = useState({ ETH: 0, SOL: 0 });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!plan) {
      navigate('/pricing');
    }
  }, [plan]);

  const loadData = async () => {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      navigate('/login');
      return;
    }
    setUser(currentUser);
    await fetchCryptoPrices();
    setLoading(false);
  };

  const fetchCryptoPrices = async () => {
    try {
      const response = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=ethereum,solana&vs_currencies=usd'
      );
      const data = await response.json();
      setCryptoPrices({
        ETH: data.ethereum.usd,
        SOL: data.solana.usd
      });
    } catch (error) {
      console.error('Error fetching crypto prices:', error);
    }
  };

  const cryptoAmount = selectedCrypto === 'ETH'
    ? (plan?.total_price / cryptoPrices.ETH).toFixed(6)
    : (plan?.total_price / cryptoPrices.SOL).toFixed(4);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const verifyEthereumTransaction = async (txHash: string): Promise<boolean> => {
    try {
      const response = await fetch(
        `https://api.etherscan.io/api?module=proxy&action=eth_getTransactionByHash&txhash=${txHash}&apikey=${API_KEYS.ETHERSCAN}`
      );
      const data = await response.json();
      
      if (data.result && data.result.to?.toLowerCase() === WALLETS.ETH.toLowerCase()) {
        const valueInEth = parseInt(data.result.value, 16) / 1e18;
        const expectedAmount = parseFloat(cryptoAmount);
        return Math.abs(valueInEth - expectedAmount) < expectedAmount * 0.05;
      }
      return false;
    } catch (error) {
      console.error('Error verifying Ethereum transaction:', error);
      return false;
    }
  };

  const verifySolanaTransaction = async (signature: string): Promise<boolean> => {
    try {
      const response = await fetch('https://api.mainnet-beta.solana.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getTransaction',
          params: [signature, { encoding: 'jsonParsed' }]
        })
      });
      const data = await response.json();
      
      if (data.result) {
        const instructions = data.result.transaction.message.instructions;
        for (const instruction of instructions) {
          if (instruction.parsed?.type === 'transfer') {
            const destination = instruction.parsed.info.destination;
            if (destination === WALLETS.SOL) {
              const amountInSol = instruction.parsed.info.lamports / 1e9;
              const expectedAmount = parseFloat(cryptoAmount);
              return Math.abs(amountInSol - expectedAmount) < expectedAmount * 0.05;
            }
          }
        }
      }
      return false;
    } catch (error) {
      console.error('Error verifying Solana transaction:', error);
      return false;
    }
  };

  const verifyPayment = async () => {
    if (!transactionHash.trim()) {
      setVerificationStatus('failed');
      return;
    }

    setVerifying(true);
    setVerificationStatus('checking');

    try {
      const isValid = selectedCrypto === 'ETH'
        ? await verifyEthereumTransaction(transactionHash)
        : await verifySolanaTransaction(transactionHash);

      if (isValid) {
        const result = await apiService.purchaseSubscription(user.id, plan.id, {
          amount: plan.total_price,
          payment_method: `crypto_${selectedCrypto.toLowerCase()}`,
          transaction_id: transactionHash
        });

        if (result.success) {
          setVerificationStatus('success');
          setTimeout(() => {
            navigate('/dashboard');
          }, 2000);
        } else {
          setVerificationStatus('failed');
          alert('Failed to activate subscription: ' + result.error);
        }
      } else {
        setVerificationStatus('failed');
        alert('Transaction verification failed. Please ensure you sent the correct amount to the right address.');
      }
    } catch (error: any) {
      console.error('Payment verification error:', error);
      setVerificationStatus('failed');
      alert('Error verifying payment: ' + error.message);
    } finally {
      setVerifying(false);
    }
  };

  if (loading || !plan) {
    return (
      <div className="min-h-screen bg-deep-space flex items-center justify-center">
        <Loader className="animate-spin" size={48} />
      </div>
    );
  }

  const isVIP = plan.tier === 'VIP';
  const Icon = isVIP ? Crown : Zap;

  return (
    <div className="min-h-screen bg-deep-space px-4 py-12">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4">
            <GradientText>Complete Your Subscription</GradientText>
          </h1>
          <p className="text-gray-400">
            Follow the steps below to activate your subscription
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          <div>
            <GlassCard className="p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className={`w-12 h-12 rounded-xl ${isVIP ? 'bg-gradient-to-br from-yellow-500/20 to-orange-500/20' : 'bg-gradient-to-br from-neon-green/20 to-electric-blue/20'} flex items-center justify-center`}>
                  <Icon className={isVIP ? 'text-yellow-400' : 'text-neon-green'} size={24} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">{plan.plan_name}</h2>
                  <p className="text-sm text-gray-400">{plan.tier} Tier</p>
                </div>
              </div>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between items-center py-2 border-b border-white/10">
                  <span className="text-gray-400">Duration</span>
                  <span className="font-semibold">{plan.duration_months} month{plan.duration_months > 1 ? 's' : ''}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-white/10">
                  <span className="text-gray-400">Monthly Price</span>
                  <span className="font-semibold">${plan.monthly_price.toFixed(2)}</span>
                </div>
                {plan.discount_percentage > 0 && (
                  <div className="flex justify-between items-center py-2 border-b border-white/10">
                    <span className="text-gray-400">Discount</span>
                    <span className="font-semibold text-neon-green">{plan.discount_percentage}% OFF</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-3 bg-gradient-to-r from-neon-green/10 to-electric-blue/10 rounded-lg px-4">
                  <span className="font-bold">Total Price</span>
                  <span className="text-2xl font-bold">
                    <GradientText>${plan.total_price.toFixed(2)}</GradientText>
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold mb-2">Included Benefits:</h3>
                {plan.included_benefits?.map((benefit: string, index: number) => (
                  <div key={index} className="flex items-start gap-2 text-sm">
                    <Check className={`flex-shrink-0 mt-0.5 ${isVIP ? 'text-yellow-400' : 'text-neon-green'}`} size={16} />
                    <span>{benefit}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>

          <div>
            <GlassCard className="p-8">
              <h2 className="text-2xl font-bold mb-6">Payment Method</h2>

              <div className="space-y-6 mb-8">
                <div>
                  <label className="block text-sm font-medium mb-3">Select Cryptocurrency</label>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      onClick={() => setSelectedCrypto('ETH')}
                      className={`p-4 rounded-lg border-2 transition-all ${
                        selectedCrypto === 'ETH'
                          ? 'border-neon-green bg-neon-green/10'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="font-bold mb-1">Ethereum</div>
                      <div className="text-sm text-gray-400">ETH</div>
                    </button>
                    <button
                      onClick={() => setSelectedCrypto('SOL')}
                      className={`p-4 rounded-lg border-2 transition-all ${
                        selectedCrypto === 'SOL'
                          ? 'border-neon-green bg-neon-green/10'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="font-bold mb-1">Solana</div>
                      <div className="text-sm text-gray-400">SOL</div>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Amount to Send</label>
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="text-2xl font-bold text-neon-green">
                      {cryptoAmount} {selectedCrypto}
                    </div>
                    <div className="text-sm text-gray-400 mt-1">
                      ≈ ${plan.total_price.toFixed(2)} USD
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Send to Address</label>
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10 flex items-center gap-3">
                    <div className="flex-1 font-mono text-sm break-all">
                      {WALLETS[selectedCrypto]}
                    </div>
                    <button
                      onClick={() => copyToClipboard(WALLETS[selectedCrypto])}
                      className="flex-shrink-0 p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                      {copied ? <Check className="text-neon-green" size={20} /> : <Copy size={20} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Transaction Hash</label>
                  <input
                    type="text"
                    value={transactionHash}
                    onChange={(e) => setTransactionHash(e.target.value)}
                    placeholder="Paste your transaction hash here"
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 focus:outline-none focus:border-neon-green transition-colors"
                  />
                </div>
              </div>

              <button
                onClick={verifyPayment}
                disabled={verifying || !transactionHash.trim()}
                className="w-full btn-gradient py-4 rounded-lg font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {verifying ? (
                  <>
                    <Loader className="animate-spin" size={20} />
                    Verifying...
                  </>
                ) : verificationStatus === 'success' ? (
                  <>
                    <CheckCircle2 size={20} />
                    Payment Verified!
                  </>
                ) : verificationStatus === 'failed' ? (
                  <>
                    <AlertCircle size={20} />
                    Verification Failed
                  </>
                ) : (
                  'Verify Payment'
                )}
              </button>

              {verificationStatus === 'success' && (
                <div className="mt-4 p-4 bg-neon-green/10 border border-neon-green/30 rounded-lg">
                  <div className="flex items-center gap-2 text-neon-green mb-2">
                    <CheckCircle2 size={20} />
                    <span className="font-semibold">Subscription Activated!</span>
                  </div>
                  <p className="text-sm text-gray-300">
                    Redirecting to dashboard...
                  </p>
                </div>
              )}
            </GlassCard>
          </div>
        </div>

        <div className="mt-8 text-center text-sm text-gray-400">
          <p>Need help? Contact our support team at support@fund8r.com</p>
        </div>
      </div>
    </div>
  );
}
