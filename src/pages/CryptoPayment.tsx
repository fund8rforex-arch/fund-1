import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../lib/auth';
import { db, supabase } from '../lib/db';
import { Copy, Check, Loader, AlertCircle, CheckCircle2, ExternalLink } from 'lucide-react';
import GradientText from '../components/ui/GradientText';

const WALLETS = {
  ETH: '0x461bBf1B66978fE97B1A2bcEc52FbaB6aEDDF256',
  SOL: 'GZGsfmqx6bAYdXiVQs3QYfPFPjyfQggaMtBp5qm5R7r3'
};

const API_KEYS = {
  ETHERSCAN: 'R4ME8GMBMNT47DYT6E8E3ZQWA9NYXISBHR',
  SOLSCAN: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJjcmVhdGVkQXQiOjE3NTU4NjQ1OTM3MDYsImVtYWlsIjoidHJhZGVycmVkZ2Vwcm9AZ21haWwuY29tIiwiYWN0aW9uIjoidG9rZW4tYXBpIiwiYXBpVmVyc2lvbiI6InYyIiwiaWF0IjoxNzU1ODY0NTkzfQ.r01wCcgg5IHtPqyFVyllfo2YZcyP55Cc6szaQuHre9c'
};

// Use localhost for development, production URL for deployed version
const API_URL = 'https://fund-backend-pbde.onrender.com/api';

export default function CryptoPayment() {
  const navigate = useNavigate();
  const location = useLocation();

  // Try to get data from location.state first, then fall back to URL params
  const urlParams = new URLSearchParams(location.search);
  const accountSize = location.state?.accountSize || Number(urlParams.get('accountSize'));
  const challengeType = location.state?.challengeType || urlParams.get('challengeType');
  const regularPrice = location.state?.regularPrice || Number(urlParams.get('regularPrice'));
  const discountPrice = location.state?.discountPrice || Number(urlParams.get('discountPrice'));
  const originalPrice = location.state?.originalPrice !== undefined
    ? location.state.originalPrice
    : Number(urlParams.get('originalPrice'));
  const isPayAsYouGo = location.state?.isPayAsYouGo || urlParams.get('isPayAsYouGo') === 'true';
  const phase2Price = location.state?.phase2Price || Number(urlParams.get('phase2Price'));

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [selectedCrypto, setSelectedCrypto] = useState<'ETH' | 'SOL'>('ETH');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState('');
  const [copied, setCopied] = useState(false);
  const [transactionHash, setTransactionHash] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'checking' | 'success' | 'failed'>('idle');
  const [cryptoPrices, setCryptoPrices] = useState({ ETH: 0, SOL: 0 });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!accountSize || !challengeType) {
      navigate('/pricing');
    }
  }, [accountSize, challengeType]);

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

  const applyCoupon = async () => {
    setCouponError('');
    if (!couponCode.trim()) return;
    if (!supabase) {
      setCouponError('Database connection not available');
      return;
    }

    try {
      // Call Supabase RPC function directly
      const { data, error } = await supabase.rpc('validate_coupon', {
        coupon_code: couponCode.toUpperCase(),
        challenge_type: challengeType
      });

      if (error) {
        console.error('Coupon validation error:', error);
        setCouponError('Error validating coupon');
        setAppliedCoupon(null);
        return;
      }

      if (data && data.valid) {
        setAppliedCoupon(data);
        setCouponError('');
      } else {
        setCouponError(data?.message || 'Invalid coupon');
        setAppliedCoupon(null);
      }
    } catch (error: any) {
      console.error('Error validating coupon:', error);
      setCouponError('Error validating coupon');
      setAppliedCoupon(null);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
  };

  // The discountPrice is the actual price from the purchase button (already includes base discount)
  const basePrice = discountPrice || originalPrice;
  const fullPrice = regularPrice || (basePrice * 2); // Original price before any discounts
  
  // Special handling for Freetrial100 - it overrides everything and gives 100% off the FULL price
  const couponDiscountedPrice = appliedCoupon
    ? appliedCoupon.discount_percent === 100
      ? 0 // Freetrial100 makes it completely free
      : basePrice * (1 - appliedCoupon.discount_percent / 100)
    : basePrice;

  const finalPrice = couponDiscountedPrice;

  const cryptoAmount = selectedCrypto === 'ETH'
    ? (finalPrice / cryptoPrices.ETH).toFixed(6)
    : (finalPrice / cryptoPrices.SOL).toFixed(4);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const verifyPayment = async () => {
    if (!transactionHash.trim() && appliedCoupon?.discount_percent !== 100) {
      setVerificationStatus('failed');
      return;
    }
    if (!supabase) {
      setVerificationStatus('failed');
      return;
    }

    setVerifying(true);
    setVerificationStatus('checking');

    try {
      let isValid = false;

      if (appliedCoupon?.discount_percent === 100) {
        isValid = true;
      } else {
        isValid = selectedCrypto === 'ETH'
          ? await verifyEthereumTransaction(transactionHash)
          : await verifySolanaTransaction(transactionHash);
      }

      if (isValid) {
        // Ensure user profile exists before creating payment
        let profile = null;
        const { data: existingProfile, error: profileError } = await supabase
          .from('user_profile')
          .select('user_id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (profileError) {
          console.error('Error checking for user profile:', profileError);
        }

        if (!existingProfile) {
          console.log('User profile not found, creating it now...');
          // Create profile if it doesn't exist using backend API to bypass RLS issues
          try {
            const API_URL = import.meta.env.VITE_API_URL || 'https://fund-backend-pbde.onrender.com/api';
            const response = await fetch(`${API_URL}/users/profile`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                user_id: user.id,
                email: user.email,
                first_name: user.first_name || '',
                last_name: user.last_name || '',
                friendly_id: `USER${Date.now()}`
              })
            });

            if (!response.ok) {
              throw new Error('Failed to create profile via API');
            }

            const result = await response.json();
            profile = result.data;
            console.log('Created new user profile via API:', profile);
          } catch (apiError) {
            console.error('API profile creation failed, trying direct insert:', apiError);
            // Fallback to direct insert (will work if RLS policies are fixed)
            const { data: newProfile, error: createError } = await supabase
              .from('user_profile')
              .insert({
                user_id: user.id,
                email: user.email,
                first_name: user.first_name || '',
                last_name: user.last_name || '',
                friendly_id: `USER${Date.now()}`
              })
              .select('user_id')
              .maybeSingle();

            if (createError) {
              console.error('Failed to create user profile:', createError);
              throw new Error('Failed to create user profile. Please contact support or try the SQL fix in CRITICAL_FIX_INSTRUCTIONS.md');
            }

            profile = newProfile;
            console.log('Created new user profile:', profile);
          }
        } else {
          profile = existingProfile;
          console.log('Found existing user profile:', profile);
        }

        const paymentNotes = `Account: $${accountSize?.toLocaleString()}, Challenge: ${challengeType}${
          appliedCoupon ? `, Coupon: ${couponCode.toUpperCase()} (${appliedCoupon.discount_percent}% off)` : ''
        }${finalPrice > 0 ? `, Crypto: ${cryptoAmount} ${selectedCrypto}` : ', Free Access'}`;

        const { data: payment, error } = await supabase
          .from('payments')
          .insert({
            user_id: user.id,
            amount: finalPrice,
            currency: 'USD',
            payment_method: finalPrice > 0 ? `crypto_${selectedCrypto.toLowerCase()}` : 'coupon',
            transaction_id: transactionHash || 'FREE_' + Date.now(),
            status: 'completed',
            completed_at: new Date().toISOString(),
            notes: paymentNotes
          })
          .select()
          .maybeSingle();

        if (error) throw error;

        if (appliedCoupon) {
          await fetch(`${API_URL}/challenges/coupons/increment-usage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              coupon_code: couponCode.toUpperCase()
            })
          });
        }

        // Validate challengeType before proceeding
        if (!challengeType) {
          console.error('Challenge type is missing!', { 
            locationState: location.state,
            urlParams: Object.fromEntries(urlParams.entries())
          });
          alert('Error: Challenge type is missing. Please go back and select a challenge again.');
          setVerificationStatus('failed');
          setVerifying(false);
          return;
        }

        // Define challenge type mapping (used for lookup and insert)
        const typeNameMap: Record<string, string> = {
          'ELITE_ROYAL': 'elite',
          'ELITE': 'elite',
          'CLASSIC_2STEP': 'standard',
          'RAPID_FIRE': 'rapid',
          'PAYG_2STEP': 'professional',
          'AGGRESSIVE_2STEP': 'swing',
          'SWING_PRO': 'scaling'
        };

        // Get challenge type ID and details - try multiple lookup strategies
        let challengeTypeData = null;
        
        // Strategy 1: Try by challenge_code
        const { data: allChallengeTypes } = await db.queryAll('challenge_types');
        const dataByCode = allChallengeTypes.find((c: any) => c.challenge_code === challengeType);
        
        if (dataByCode) {
          challengeTypeData = dataByCode;
          console.log('Found challenge by challenge_code:', challengeTypeData);
        } else {
          // Strategy 2: Try by type_name (for backward compatibility)
          const typeName = typeNameMap[challengeType] || challengeType.toLowerCase();
          const dataByTypeName = allChallengeTypes.find((c: any) => c.type_name === typeName);
          
          if (dataByTypeName) {
            challengeTypeData = dataByTypeName;
            console.log('Found challenge by type_name:', typeName, challengeTypeData);
          }
        }

        console.log('Challenge type lookup:', { challengeType, challengeTypeData });

        // If challenge type not found in database, this is a critical error
        if (!challengeTypeData) {
          console.error('Challenge type not found in database:', challengeType);
          alert(`Error: Challenge type "${challengeType}" not found in database. Please contact support.`);
          setVerificationStatus('failed');
          setVerifying(false);
          return;
        }

        // Create user challenge record using challenge_type_id
        // Derive challenge_type text from challengeTypeData or map
        const challengeTypeText = challengeTypeData.type_name || 
                                  typeNameMap[challengeType] || 
                                  challengeType.toLowerCase();
        
        const challengeInsertData: any = {
          user_id: user.id,
          challenge_type: challengeTypeText,
          challenge_type_id: challengeTypeData.id,
          account_size: accountSize,
          amount_paid: finalPrice,
          payment_id: payment?.id,
          discount_applied: appliedCoupon ? true : false,
          status: 'active',
          current_phase: isPayAsYouGo ? 1 : null,
          phase_2_paid: false
        };

        // Only include phase_2_price if it's a Pay-As-You-Go challenge
        if (isPayAsYouGo && phase2Price) {
          challengeInsertData.phase_2_price = phase2Price;
        }

        console.log('Challenge insert data:', challengeInsertData);

        let userChallenge = null;
        let userChallengeError = null;

        // Try inserting with all fields first
        const insertResult = await supabase
          .from('user_challenges')
          .insert(challengeInsertData)
          .select()
          .single();

        userChallenge = insertResult.data;
        userChallengeError = insertResult.error;

        // If phase_2_price column error occurs, try without it and update later
        if (userChallengeError && userChallengeError.message?.includes('phase_2_price')) {
          console.warn('Schema cache issue detected, trying alternative approach...');

          const dataWithoutPhase2 = { ...challengeInsertData };
          delete dataWithoutPhase2.phase_2_price;

          const retryResult = await supabase
            .from('user_challenges')
            .insert(dataWithoutPhase2)
            .select()
            .single();

          userChallenge = retryResult.data;
          userChallengeError = retryResult.error;

          // If successful, try to update with phase_2_price using RPC function
          if (!userChallengeError && userChallenge && isPayAsYouGo && phase2Price) {
            try {
              const { error: updateError } = await supabase.rpc('update_challenge_phase2_price', {
                challenge_id: userChallenge.id,
                new_price: phase2Price
              });
              if (updateError) {
                console.warn('Could not update phase_2_price via RPC:', updateError);
              } else {
                console.log('Successfully updated phase_2_price via RPC');
              }
            } catch (updateError) {
              console.warn('Could not update phase_2_price, but challenge was created:', updateError);
            }
          }
        }

        console.log('User challenge creation:', { userChallenge, userChallengeError });

        if (userChallengeError) {
          console.error('Failed to create user challenge:', userChallengeError);
          console.error('Challenge insert data was:', JSON.stringify(challengeInsertData, null, 2));

          // More detailed error message
          const errorMsg = userChallengeError.message || 'Unknown error';
          const errorDetails = userChallengeError.details || '';
          const errorHint = userChallengeError.hint || '';

          console.error('Error details:', { errorMsg, errorDetails, errorHint });

          alert(`Error creating challenge: ${errorMsg}. ${errorDetails} ${errorHint}. Please contact support with your payment ID: ${payment?.id}`);
          setVerificationStatus('failed');
          setVerifying(false);
          return;
        }

        if (!userChallenge) {
          console.error('User challenge was not created - no data returned');
          console.error('Challenge insert data was:', JSON.stringify(challengeInsertData, null, 2));
          alert('Error: Challenge was not created. Please contact support with your payment ID: ' + payment?.id);
          setVerificationStatus('failed');
          setVerifying(false);
          return;
        }
        
        if (userChallenge) {
            // Generate welcome certificate
            try {
              const { error: certError } = await supabase
                .from('downloads')
                .insert({
                  user_id: user.id,
                  challenge_id: userChallenge.id,
                  document_type: 'WELCOME_CERTIFICATE',
                  title: 'Welcome Certificate',
                  description: `Welcome to your ${challengeType} challenge!`,
                  document_number: `WELCOME-${Date.now()}`,
                  issue_date: new Date().toISOString(),
                  status: 'ready'
                });

              if (certError) {
                console.error('Failed to generate purchase certificate:', certError);
              }
            } catch (certError) {
              console.error('Certificate generation error:', certError);
            }

            // Generate purchase invoice
            try {
              const invoiceNumber = `INV-${Date.now()}`;
              const { error: invoiceError } = await supabase
                .from('downloads')
                .insert({
                  user_id: user.id,
                  challenge_id: userChallenge.id,
                  document_type: 'INVOICE',
                  title: 'Purchase Invoice',
                  description: `Invoice for ${challengeType} challenge purchase`,
                  document_number: invoiceNumber,
                  issue_date: new Date().toISOString(),
                  status: 'ready'
                });

              if (invoiceError) {
                console.error('Failed to generate invoice:', invoiceError);
              }
            } catch (invoiceError) {
              console.error('Invoice generation error:', invoiceError);
            }

            // Generate payment receipt
            try {
              const receiptNumber = `RCPT-${Date.now()}`;
              const { error: receiptError } = await supabase
                .from('downloads')
                .insert({
                  user_id: user.id,
                  challenge_id: userChallenge.id,
                  document_type: 'PAYOUT_RECEIPT',
                  title: 'Payment Receipt',
                  description: `Payment receipt for ${challengeType} challenge`,
                  document_number: receiptNumber,
                  issue_date: new Date().toISOString(),
                  status: 'ready'
                });

              if (receiptError) {
                console.error('Failed to generate receipt:', receiptError);
              }
            } catch (receiptError) {
              console.error('Receipt generation error:', receiptError);
            }
          }

        setVerificationStatus('success');

        setTimeout(() => {
          navigate('/dashboard', {
            state: {
              showWelcome: true,
              accountSize,
              challengeType,
              paymentId: payment.id
            }
          });
        }, 2000);
      } else {
        setVerificationStatus('failed');
      }
    } catch (error) {
      console.error('Verification error:', error);
      setVerificationStatus('failed');
    } finally {
      setVerifying(false);
    }
  };

  const verifyEthereumTransaction = async (txHash: string): Promise<boolean> => {
    try {
      const response = await fetch(
        `https://api.etherscan.io/api?module=proxy&action=eth_getTransactionByHash&txhash=${txHash}&apikey=${API_KEYS.ETHERSCAN}`
      );
      const data = await response.json();

      if (data.result) {
        const tx = data.result;
        const toAddress = tx.to?.toLowerCase();
        const valueInEth = parseInt(tx.value, 16) / 1e18;
        const expectedAmount = parseFloat(cryptoAmount);
        const tolerance = expectedAmount * 0.02;

        return (
          toAddress === WALLETS.ETH.toLowerCase() &&
          Math.abs(valueInEth - expectedAmount) <= tolerance
        );
      }
      return false;
    } catch (error) {
      console.error('Ethereum verification error:', error);
      return false;
    }
  };

  const verifySolanaTransaction = async (txHash: string): Promise<boolean> => {
    try {
      const response = await fetch(
        `https://pro-api.solscan.io/v2.0/transaction/${txHash}`,
        {
          headers: {
            'token': API_KEYS.SOLSCAN
          }
        }
      );
      const data = await response.json();

      if (data.data) {
        const tx = data.data;
        const expectedAmount = parseFloat(cryptoAmount);
        const tolerance = expectedAmount * 0.02;

        const transfer = tx.tokenTransfers?.find((t: any) =>
          t.destination === WALLETS.SOL
        );

        if (transfer) {
          const amount = transfer.amount / 1e9;
          return Math.abs(amount - expectedAmount) <= tolerance;
        }
      }
      return false;
    } catch (error) {
      console.error('Solana verification error:', error);
      return false;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-deep-space flex items-center justify-center">
        <Loader className="animate-spin text-electric-blue" size={48} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0C1F] text-white relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#1A233A] via-transparent to-[#0A0C1F]"></div>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold mb-4 text-white">
            Complete Your Payment
          </h1>
          <p className="text-xl text-gray-400">Secure crypto payment with instant verification</p>
        </div>

        <div className="bg-[#10122B]/80 p-8 mb-6 rounded-lg border-2 border-[#2A3B64] shadow-lg shadow-blue-500/10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="text-center">
              <p className="text-sm text-gray-400 mb-1">Account Size</p>
              <p className="text-2xl font-bold text-[#A6C8FF]">${accountSize?.toLocaleString()}</p>
            </div>
            <div className="text-center">
              <p className="text-sm text-gray-400 mb-1">Challenge Type</p>
              <p className="text-2xl font-bold capitalize text-[#A6C8FF]">{challengeType}</p>
            </div>
            <div className="text-center">
              <p className="text-sm text-gray-400 mb-1">Total Amount</p>
              {!appliedCoupon && (
                <>
                  <p className="text-sm text-gray-400 line-through">${fullPrice}</p>
                  <p className="text-2xl font-bold text-[#A6C8FF]">${basePrice}</p>
                  <p className="text-xs text-[#66FF66] mt-1">
                    50% OFF (Base Discount)
                  </p>
                </>
              )}
              {appliedCoupon && (
                <>
                  <p className="text-sm text-gray-400 line-through">${fullPrice}</p>
                  <p className="text-lg text-gray-300 line-through">${basePrice}</p>
                  <p className="text-2xl font-bold text-[#A6C8FF]">${finalPrice.toFixed(2)}</p>
                  <p className="text-xs text-[#66FF66] mt-1">
                    {appliedCoupon.discount_percent}% OFF (Coupon Discount)
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="bg-[#1A233A]/50 border border-[#2A3B64] rounded-lg p-4 mb-6">
            <h3 className="font-semibold text-[#66FF66] mb-2 flex items-center">
              <CheckCircle2 size={18} className="mr-2" />
              Apply Coupon Code
            </h3>
            <div className="flex space-x-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Enter Coupon Code"
                className="flex-1 px-4 py-2 bg-[#0A0C1F]/80 border border-[#2A3B64] rounded-lg focus:border-[#A6C8FF] focus:outline-none uppercase"
                disabled={!!appliedCoupon}
              />
              {!appliedCoupon ? (
                <button
                  onClick={applyCoupon}
                  className="bg-blue-600 hover:bg-blue-500 px-6 rounded-lg transition-colors"
                  disabled={!couponCode.trim()}
                >
                  Apply
                </button>
              ) : (
                <button
                  onClick={removeCoupon}
                  className="bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 px-6 py-2 rounded-lg transition-all"
                >
                  Remove
                </button>
              )}
            </div>
            {couponError && (
              <p className="text-red-400 text-sm mt-2">{couponError}</p>
            )}
            {appliedCoupon && (
              <div className="bg-[#1A233A]/30 border border-[#2A3B64] rounded p-2 mt-2">
                <p className="text-[#66FF66] text-sm font-semibold">
                  ✓ Coupon Applied: {couponCode.toUpperCase()}
                </p>
                <p className="text-[#66FF66]/80 text-xs mt-1">
                  {appliedCoupon.discount_percent}% discount active. Only one coupon allowed per purchase.
                </p>
              </div>
            )}
            {!appliedCoupon && (
              <p className="text-xs text-gray-500 mt-2">
                Have a coupon code? Enter it above • Only one coupon per purchase
              </p>
            )}
          </div>

          {finalPrice === 0 && appliedCoupon && (
            <div className="bg-[#1A233A]/50 border border-[#2A3B64] rounded-lg p-6 mb-6 text-center">
              <CheckCircle2 className="mx-auto mb-3 text-[#66FF66]" size={48} />
              <h3 className="text-2xl font-bold mb-2 text-[#66FF66]">Free Access Granted!</h3>
              <p className="text-gray-300">Your special coupon gives you 100% discount. Click below to continue to your dashboard.</p>
            </div>
          )}

          {finalPrice > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold mb-4">Select Cryptocurrency</h3>
            <div className="grid grid-cols-2 gap-4">
              {(['ETH', 'SOL'] as const).map((crypto) => (
                <button
                  key={crypto}
                  onClick={() => setSelectedCrypto(crypto)}
                  className={`p-6 rounded-lg border-2 transition-all ${
                    selectedCrypto === crypto
                      ? 'border-blue-500 bg-[#1A233A]'
                      : 'border-[#2A3B64] bg-[#10122B]/80 hover:border-blue-500/50'
                  }`}
                >
                  <div className="text-2xl font-bold mb-2">{crypto}</div>
                  <div className="text-sm text-gray-400">
                    {crypto === 'ETH' ? 'Ethereum' : 'Solana'}
                  </div>
                  <div className="text-lg font-semibold mt-2">
                    ${cryptoPrices[crypto].toLocaleString()}
                  </div>
                </button>
              ))}
            </div>
            </div>
          )}

          {finalPrice > 0 && (
            <div className="bg-[#0A0C1F]/80 p-6 rounded-lg border border-[#2A3B64] mb-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold">Send Payment To</h3>
              <span className="text-xs text-gray-400">{selectedCrypto} Network</span>
            </div>

            <div className="bg-[#10122B]/80 p-4 rounded-lg mb-4">
              <p className="text-xs text-gray-400 mb-2">Wallet Address</p>
              <div className="flex items-center space-x-2">
                <code className="flex-1 text-sm break-all">{WALLETS[selectedCrypto]}</code>
                <button
                  onClick={() => copyToClipboard(WALLETS[selectedCrypto])}
                  className="p-2 bg-[#1A233A]/50 rounded hover:bg-[#1A233A] transition-all"
                >
                  {copied ? (
                    <Check size={18} className="text-[#66FF66]" />
                  ) : (
                    <Copy size={18} />
                  )}
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-r from-[#1A233A] to-[#10122B] p-6 rounded-lg border border-[#2A3B64]">
              <div className="text-center">
                <p className="text-sm text-gray-400 mb-2">Amount to Send</p>
                <p className="text-4xl font-bold mb-1 text-[#A6C8FF]">
                  {cryptoAmount} {selectedCrypto}
                </p>
                <p className="text-xs text-gray-400">≈ ${finalPrice} USD</p>
              </div>
            </div>
            </div>
          )}

          {finalPrice > 0 && (
            <div className="mb-6">
              <label className="block text-sm font-semibold mb-2">
                Transaction Hash
              </label>
              <input
                type="text"
              value={transactionHash}
              onChange={(e) => setTransactionHash(e.target.value)}
              placeholder="Paste your transaction hash here"
              className="w-full px-4 py-3 bg-[#0A0C1F]/80 border border-[#2A3B64] rounded-lg focus:border-[#A6C8FF] focus:outline-none"
              disabled={verifying}
            />
            <p className="text-xs text-gray-500 mt-2">
              After sending the payment, paste the transaction hash here to verify
            </p>
            </div>
          )}

          {verificationStatus === 'failed' && finalPrice > 0 && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-6 flex items-start">
              <AlertCircle className="text-red-400 mr-3 flex-shrink-0" size={20} />
              <div>
                <p className="font-semibold text-red-400">Verification Failed</p>
                <p className="text-sm text-gray-400 mt-1">
                  Please check your transaction hash and ensure the correct amount was sent to the correct address.
                </p>
              </div>
            </div>
          )}

          {verificationStatus === 'success' && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 mb-6 flex items-start">
              <CheckCircle2 className="text-green-400 mr-3 flex-shrink-0" size={20} />
              <div>
                <p className="font-semibold text-green-400">Payment Verified!</p>
                <p className="text-sm text-gray-400 mt-1">
                  Redirecting to your dashboard...
                </p>
              </div>
            </div>
          )}

          <button
            onClick={verifyPayment}
            disabled={(finalPrice > 0 && !transactionHash.trim()) || verifying || verificationStatus === 'success'}
            className="w-full bg-blue-600 hover:bg-blue-500 py-4 text-lg font-semibold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
          >
            {verifying ? (
              <>
                <Loader className="animate-spin mr-2" size={20} />
                {finalPrice > 0 ? 'Verifying Payment...' : 'Processing...'}
              </>
            ) : verificationStatus === 'success' ? (
              <>
                <CheckCircle2 className="mr-2" size={20} />
                {finalPrice > 0 ? 'Payment Verified' : 'Access Granted'}
              </>
            ) : (
              finalPrice > 0 ? 'Verify Payment' : 'Continue to Dashboard'
            )}
          </button>

          <div className="mt-4 flex items-center justify-center space-x-4 text-sm text-gray-400">
            <a
              href={selectedCrypto === 'ETH'
                ? `https://etherscan.io/address/${WALLETS.ETH}`
                : `https://solscan.io/account/${WALLETS.SOL}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center hover:text-[#A6C8FF] transition-colors"
            >
              <ExternalLink size={14} className="mr-1" />
              View Wallet on Explorer
            </a>
          </div>
        </div>

        <div className="text-center text-sm text-gray-500">
          <p>Payments are verified in real-time using blockchain APIs</p>
          <p className="mt-1">Your challenge account will be activated immediately after verification</p>
        </div>
      </div>
    </div>
  );
}
