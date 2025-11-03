import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AdminAuth from '../components/AdminAuth';
import GradientText from '../components/ui/GradientText';
import { Search, Mail, MailOpen, MousePointerClick, Gift, X, RefreshCw } from 'lucide-react';

interface SecondChanceOffer {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  offer_type: string;
  discount_percentage: number;
  original_price: number;
  offered_price: number;
  status: string;
  expires_at: string;
  sent_at: string;
  redeemed_at: string | null;
  email_sent: boolean;
  email_opened: boolean;
  email_clicked: boolean;
  created_at: string;
}

interface OfferStats {
  total_offers: number;
  pending_offers: number;
  redeemed_offers: number;
  expired_offers: number;
  conversion_rate: number;
  total_revenue: number;
  email_open_rate: number;
  email_click_rate: number;
}

export default function AdminOffers() {
  const [offers, setOffers] = useState<SecondChanceOffer[]>([]);
  const [stats, setStats] = useState<OfferStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOffer, setSelectedOffer] = useState<SecondChanceOffer | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [offersRes, statsRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL}/admin/second-chance-offers`),
        fetch(`${import.meta.env.VITE_API_URL}/admin/second-chance-offers/stats`)
      ]);

      const offersData = await offersRes.json();
      const statsData = await statsRes.json();

      if (offersData.success) {
        setOffers(offersData.data || []);
      }

      if (statsData.success) {
        setStats(statsData.data || null);
      }
    } catch (error) {
      console.error('Error loading offers data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmail = async (offerId: string) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/admin/second-chance-offers/${offerId}/resend-email`,
        { method: 'POST' }
      );

      const data = await response.json();

      if (data.success) {
        alert('Email resent successfully!');
        loadData();
      } else {
        alert('Failed to resend email: ' + data.error);
      }
    } catch (error) {
      console.error('Error resending email:', error);
      alert('Error resending email');
    }
  };

  const filteredOffers = offers.filter(o =>
    o.user_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.status?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const activeOffers = filteredOffers.filter(o => o.status === 'pending' && new Date(o.expires_at) > new Date());
  const expiredOffers = filteredOffers.filter(o => o.status === 'expired' || (o.status === 'pending' && new Date(o.expires_at) <= new Date()));
  const redeemedOffers = filteredOffers.filter(o => o.status === 'redeemed');

  if (loading) {
    return (
      <div className="min-h-screen bg-deep-space flex items-center justify-center">
        <div className="loader-spinner"></div>
      </div>
    );
  }

  return (
    <AdminAuth>
      <div className="min-h-screen bg-deep-space">
        <Navbar />

        <div className="pt-40 pb-20 px-4">
          <div className="max-w-7xl mx-auto">
            <div className="mb-8">
              <h1 className="text-4xl font-bold mb-2">
                <GradientText>Second Chance Offers</GradientText>
              </h1>
              <p className="text-gray-400">Manage recovery offers and conversion campaigns</p>
            </div>

            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="glass-card p-6 border border-electric-blue/30">
                  <div className="text-3xl mb-2">🎁</div>
                  <div className="text-sm text-gray-400 mb-1">Total Offers</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.total_offers}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-neon-green/30">
                  <div className="text-3xl mb-2">✅</div>
                  <div className="text-sm text-gray-400 mb-1">Redeemed</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.redeemed_offers}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-cyber-purple/30">
                  <div className="text-3xl mb-2">📈</div>
                  <div className="text-sm text-gray-400 mb-1">Conversion Rate</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.conversion_rate || 0}%</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-orange-500/30">
                  <div className="text-3xl mb-2">💰</div>
                  <div className="text-sm text-gray-400 mb-1">Revenue Generated</div>
                  <div className="text-3xl font-bold">
                    <GradientText>${stats.total_revenue?.toLocaleString()}</GradientText>
                  </div>
                </div>
              </div>
            )}

            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="glass-card p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <MailOpen className="text-electric-blue" size={24} />
                    <h3 className="text-xl font-bold">Email Performance</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">Open Rate</span>
                      <span className="font-bold text-neon-green">{stats.email_open_rate || 0}%</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">Click Rate</span>
                      <span className="font-bold text-electric-blue">{stats.email_click_rate || 0}%</span>
                    </div>
                  </div>
                </div>

                <div className="glass-card p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <Gift className="text-neon-green" size={24} />
                    <h3 className="text-xl font-bold">Offer Status</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">Active Offers</span>
                      <span className="font-bold text-neon-green">{stats.pending_offers}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">Expired Offers</span>
                      <span className="font-bold text-orange-500">{stats.expired_offers}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mb-6">
              <div className="relative max-w-md">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Search by email, name, or status..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg focus:border-electric-blue focus:outline-none"
                />
              </div>
            </div>

            {activeOffers.length > 0 && (
              <div className="glass-card p-6 mb-8">
                <h2 className="text-2xl font-bold mb-6 flex items-center">
                  <span className="w-3 h-3 bg-neon-green rounded-full mr-3 animate-pulse"></span>
                  Active Offers ({activeOffers.length})
                </h2>
                <div className="space-y-4">
                  {activeOffers.map(offer => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      onClick={() => {
                        setSelectedOffer(offer);
                        setShowDetailModal(true);
                      }}
                      onResendEmail={handleResendEmail}
                    />
                  ))}
                </div>
              </div>
            )}

            {redeemedOffers.length > 0 && (
              <div className="glass-card p-6 mb-8">
                <h2 className="text-2xl font-bold mb-6 flex items-center">
                  <span className="w-3 h-3 bg-neon-green rounded-full mr-3"></span>
                  Redeemed Offers ({redeemedOffers.length})
                </h2>
                <div className="space-y-4">
                  {redeemedOffers.map(offer => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      onClick={() => {
                        setSelectedOffer(offer);
                        setShowDetailModal(true);
                      }}
                      onResendEmail={handleResendEmail}
                    />
                  ))}
                </div>
              </div>
            )}

            {expiredOffers.length > 0 && (
              <div className="glass-card p-6">
                <h2 className="text-2xl font-bold mb-6 flex items-center">
                  <span className="w-3 h-3 bg-orange-500 rounded-full mr-3"></span>
                  Expired Offers ({expiredOffers.length})
                </h2>
                <div className="space-y-4">
                  {expiredOffers.map(offer => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      onClick={() => {
                        setSelectedOffer(offer);
                        setShowDetailModal(true);
                      }}
                      onResendEmail={handleResendEmail}
                    />
                  ))}
                </div>
              </div>
            )}

            {filteredOffers.length === 0 && (
              <div className="glass-card p-12 text-center">
                <p className="text-gray-400">No second chance offers found</p>
              </div>
            )}
          </div>
        </div>

        {showDetailModal && selectedOffer && (
          <OfferDetailModal
            offer={selectedOffer}
            onClose={() => {
              setShowDetailModal(false);
              setSelectedOffer(null);
            }}
            onUpdate={loadData}
          />
        )}

        <Footer />
      </div>
    </AdminAuth>
  );
}

function OfferCard({ offer, onClick, onResendEmail }: { offer: SecondChanceOffer; onClick: () => void; onResendEmail: (id: string) => void }) {
  const isExpired = new Date(offer.expires_at) <= new Date();
  const isActive = offer.status === 'pending' && !isExpired;
  
  const getStatusColor = (status: string) => {
    if (status === 'redeemed') return 'bg-neon-green/20 text-neon-green border-neon-green/30';
    if (isExpired) return 'bg-orange-500/20 text-orange-500 border-orange-500/30';
    if (isActive) return 'bg-electric-blue/20 text-electric-blue border-electric-blue/30';
    return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  };

  return (
    <div className="bg-white/5 p-6 rounded-lg border border-white/10 hover:border-white/20 transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1 cursor-pointer" onClick={onClick}>
          <div className="flex items-center space-x-3 mb-2">
            <h3 className="text-xl font-bold">{offer.user_email}</h3>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(offer.status)}`}>
              {isExpired && offer.status === 'pending' ? 'Expired' : offer.status}
            </span>
            <span className="px-3 py-1 bg-cyber-purple/20 text-cyber-purple border border-cyber-purple/30 rounded-full text-xs font-bold">
              {offer.discount_percentage}% OFF
            </span>
          </div>
          <p className="text-sm text-gray-400">{offer.user_name}</p>
        </div>
        
        {offer.email_sent && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onResendEmail(offer.id);
            }}
            className="flex items-center space-x-2 px-3 py-2 bg-electric-blue/20 text-electric-blue border border-electric-blue/30 rounded-lg hover:bg-electric-blue/30 transition-all"
          >
            <RefreshCw size={14} />
            <span className="text-xs">Resend</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4" onClick={onClick}>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Original Price</label>
          <p className="font-bold line-through text-gray-500">${offer.original_price?.toLocaleString()}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Offer Price</label>
          <p className="font-bold text-neon-green">${offer.offered_price?.toLocaleString()}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Expires</label>
          <p className="font-bold text-sm">{new Date(offer.expires_at).toLocaleDateString()}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Sent</label>
          <p className="font-bold text-sm">{new Date(offer.sent_at).toLocaleDateString()}</p>
        </div>
      </div>

      <div className="flex items-center space-x-6 text-sm" onClick={onClick}>
        <div className={`flex items-center space-x-2 ${offer.email_sent ? 'text-neon-green' : 'text-gray-500'}`}>
          <Mail size={16} />
          <span>Sent</span>
        </div>
        <div className={`flex items-center space-x-2 ${offer.email_opened ? 'text-neon-green' : 'text-gray-500'}`}>
          <MailOpen size={16} />
          <span>Opened</span>
        </div>
        <div className={`flex items-center space-x-2 ${offer.email_clicked ? 'text-neon-green' : 'text-gray-500'}`}>
          <MousePointerClick size={16} />
          <span>Clicked</span>
        </div>
      </div>
    </div>
  );
}

function OfferDetailModal({ offer, onClose }: any) {
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="glass-card p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold">
              <GradientText>Offer Details</GradientText>
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Offer ID: {offer.id}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded">
            <X size={24} />
          </button>
        </div>

        <div className="space-y-6">
          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">User Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Email</label>
                <p className="font-mono text-sm">{offer.user_email}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Name</label>
                <p className="text-sm">{offer.user_name}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Offer Details</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Discount</label>
                <p className="font-bold text-cyber-purple">{offer.discount_percentage}% OFF</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Original Price</label>
                <p className="line-through text-gray-500">${offer.original_price?.toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Offer Price</label>
                <p className="font-bold text-neon-green text-lg">${offer.offered_price?.toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Status</label>
                <p className="capitalize font-bold">{offer.status}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Email Engagement</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-gray-400">Email Sent</span>
                <span className={offer.email_sent ? 'text-neon-green font-bold' : 'text-gray-500'}>
                  {offer.email_sent ? 'Yes' : 'No'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">Email Opened</span>
                <span className={offer.email_opened ? 'text-neon-green font-bold' : 'text-gray-500'}>
                  {offer.email_opened ? 'Yes' : 'No'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">Link Clicked</span>
                <span className={offer.email_clicked ? 'text-neon-green font-bold' : 'text-gray-500'}>
                  {offer.email_clicked ? 'Yes' : 'No'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Timeline</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Created</label>
                <p className="text-sm">{new Date(offer.created_at).toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Sent</label>
                <p className="text-sm">{new Date(offer.sent_at).toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Expires</label>
                <p className="text-sm">{new Date(offer.expires_at).toLocaleString()}</p>
              </div>
              {offer.redeemed_at && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Redeemed</label>
                  <p className="text-sm text-neon-green">{new Date(offer.redeemed_at).toLocaleString()}</p>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-full btn-gradient py-3 rounded-lg font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
