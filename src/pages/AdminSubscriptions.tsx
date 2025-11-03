import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AdminAuth from '../components/AdminAuth';
import GradientText from '../components/ui/GradientText';
import { Search, Crown, X, XCircle, CheckCircle } from 'lucide-react';

interface Subscription {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  subscription_type: string;
  plan_name: string;
  billing_cycle: string;
  price: number;
  status: string;
  start_date: string;
  end_date: string | null;
  next_billing_date: string | null;
  cancelled_at: string | null;
  created_at: string;
}

interface SubscriptionStats {
  total_subscriptions: number;
  active_subscriptions: number;
  cancelled_subscriptions: number;
  expired_subscriptions: number;
  vip_members: number;
  monthly_revenue: number;
  annual_revenue: number;
  churn_rate: number;
}

export default function AdminSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [stats, setStats] = useState<SubscriptionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [subscriptionsRes, statsRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL}/admin/subscriptions`),
        fetch(`${import.meta.env.VITE_API_URL}/admin/subscriptions/stats`)
      ]);

      const subscriptionsData = await subscriptionsRes.json();
      const statsData = await statsRes.json();

      if (subscriptionsData.success) {
        setSubscriptions(subscriptionsData.data || []);
      }

      if (statsData.success) {
        setStats(statsData.data || null);
      }
    } catch (error) {
      console.error('Error loading subscriptions data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelSubscription = async (subscriptionId: string, reason: string) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/admin/subscriptions/${subscriptionId}/cancel`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason })
        }
      );

      const data = await response.json();

      if (data.success) {
        alert('Subscription cancelled successfully!');
        loadData();
        setShowCancelModal(false);
        setSelectedSubscription(null);
      } else {
        alert('Failed to cancel subscription: ' + data.error);
      }
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      alert('Error cancelling subscription');
    }
  };

  const handleReactivateSubscription = async (subscriptionId: string) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/admin/subscriptions/${subscriptionId}/reactivate`,
        { method: 'PATCH' }
      );

      const data = await response.json();

      if (data.success) {
        alert('Subscription reactivated successfully!');
        loadData();
      } else {
        alert('Failed to reactivate subscription: ' + data.error);
      }
    } catch (error) {
      console.error('Error reactivating subscription:', error);
      alert('Error reactivating subscription');
    }
  };

  const filteredSubscriptions = subscriptions.filter(s =>
    s.user_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.plan_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const activeSubscriptions = filteredSubscriptions.filter(s => s.status === 'active');
  const cancelledSubscriptions = filteredSubscriptions.filter(s => s.status === 'cancelled');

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
                <GradientText>Subscriptions Management</GradientText>
              </h1>
              <p className="text-gray-400">Manage VIP memberships and subscription enrollments</p>
            </div>

            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="glass-card p-6 border border-electric-blue/30">
                  <div className="text-3xl mb-2">📊</div>
                  <div className="text-sm text-gray-400 mb-1">Total Subscriptions</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.total_subscriptions}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-neon-green/30">
                  <div className="text-3xl mb-2">👑</div>
                  <div className="text-sm text-gray-400 mb-1">Active Subscriptions</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.active_subscriptions}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-cyber-purple/30">
                  <div className="text-3xl mb-2">💰</div>
                  <div className="text-sm text-gray-400 mb-1">Monthly Revenue</div>
                  <div className="text-3xl font-bold">
                    <GradientText>${stats.monthly_revenue?.toLocaleString()}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-orange-500/30">
                  <div className="text-3xl mb-2">📉</div>
                  <div className="text-sm text-gray-400 mb-1">Churn Rate</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.churn_rate || 0}%</GradientText>
                  </div>
                </div>
              </div>
            )}

            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="glass-card p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <Crown className="text-neon-green" size={24} />
                    <h3 className="text-xl font-bold">VIP Members</h3>
                  </div>
                  <div className="text-4xl font-bold text-neon-green">{stats.vip_members}</div>
                </div>

                <div className="glass-card p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <XCircle className="text-orange-500" size={24} />
                    <h3 className="text-xl font-bold">Cancellations</h3>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Cancelled</span>
                      <span className="font-bold">{stats.cancelled_subscriptions}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Expired</span>
                      <span className="font-bold">{stats.expired_subscriptions}</span>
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
                  placeholder="Search by email, name, or plan..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg focus:border-electric-blue focus:outline-none"
                />
              </div>
            </div>

            {activeSubscriptions.length > 0 && (
              <div className="glass-card p-6 mb-8">
                <h2 className="text-2xl font-bold mb-6 flex items-center">
                  <span className="w-3 h-3 bg-neon-green rounded-full mr-3 animate-pulse"></span>
                  Active Subscriptions ({activeSubscriptions.length})
                </h2>
                <div className="space-y-4">
                  {activeSubscriptions.map(subscription => (
                    <SubscriptionCard
                      key={subscription.id}
                      subscription={subscription}
                      onClick={() => {
                        setSelectedSubscription(subscription);
                        setShowDetailModal(true);
                      }}
                      onCancel={(sub) => {
                        setSelectedSubscription(sub);
                        setShowCancelModal(true);
                      }}
                      onReactivate={handleReactivateSubscription}
                    />
                  ))}
                </div>
              </div>
            )}

            {cancelledSubscriptions.length > 0 && (
              <div className="glass-card p-6">
                <h2 className="text-2xl font-bold mb-6 flex items-center">
                  <span className="w-3 h-3 bg-orange-500 rounded-full mr-3"></span>
                  Cancelled Subscriptions ({cancelledSubscriptions.length})
                </h2>
                <div className="space-y-4">
                  {cancelledSubscriptions.map(subscription => (
                    <SubscriptionCard
                      key={subscription.id}
                      subscription={subscription}
                      onClick={() => {
                        setSelectedSubscription(subscription);
                        setShowDetailModal(true);
                      }}
                      onCancel={(sub) => {
                        setSelectedSubscription(sub);
                        setShowCancelModal(true);
                      }}
                      onReactivate={handleReactivateSubscription}
                    />
                  ))}
                </div>
              </div>
            )}

            {filteredSubscriptions.length === 0 && (
              <div className="glass-card p-12 text-center">
                <p className="text-gray-400">No subscriptions found</p>
              </div>
            )}
          </div>
        </div>

        {showDetailModal && selectedSubscription && (
          <SubscriptionDetailModal
            subscription={selectedSubscription}
            onClose={() => {
              setShowDetailModal(false);
              setSelectedSubscription(null);
            }}
          />
        )}

        {showCancelModal && selectedSubscription && (
          <CancelSubscriptionModal
            subscription={selectedSubscription}
            onClose={() => {
              setShowCancelModal(false);
              setSelectedSubscription(null);
            }}
            onConfirm={handleCancelSubscription}
          />
        )}

        <Footer />
      </div>
    </AdminAuth>
  );
}

function SubscriptionCard({ subscription, onClick, onCancel, onReactivate }: any) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-neon-green/20 text-neon-green border-neon-green/30';
      case 'cancelled':
        return 'bg-orange-500/20 text-orange-500 border-orange-500/30';
      case 'expired':
        return 'bg-red-500/20 text-red-500 border-red-500/30';
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };

  return (
    <div className="bg-white/5 p-6 rounded-lg border border-white/10 hover:border-white/20 transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1 cursor-pointer" onClick={onClick}>
          <div className="flex items-center space-x-3 mb-2">
            <h3 className="text-xl font-bold">{subscription.user_email}</h3>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(subscription.status)}`}>
              {subscription.status}
            </span>
            {subscription.subscription_type === 'vip' && (
              <span className="px-3 py-1 bg-cyber-purple/20 text-cyber-purple border border-cyber-purple/30 rounded-full text-xs font-bold">
                <Crown size={12} className="inline mr-1" />
                VIP
              </span>
            )}
          </div>
          <p className="text-sm text-gray-400">{subscription.user_name}</p>
        </div>

        <div className="flex space-x-2">
          {subscription.status === 'active' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onCancel(subscription);
              }}
              className="flex items-center space-x-2 px-3 py-2 bg-red-500/20 text-red-500 border border-red-500/30 rounded-lg hover:bg-red-500/30 transition-all"
            >
              <XCircle size={14} />
              <span className="text-xs">Cancel</span>
            </button>
          )}
          {subscription.status === 'cancelled' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onReactivate(subscription.id);
              }}
              className="flex items-center space-x-2 px-3 py-2 bg-neon-green/20 text-neon-green border border-neon-green/30 rounded-lg hover:bg-neon-green/30 transition-all"
            >
              <CheckCircle size={14} />
              <span className="text-xs">Reactivate</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4" onClick={onClick}>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Plan</label>
          <p className="font-bold">{subscription.plan_name}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Billing</label>
          <p className="font-bold capitalize">{subscription.billing_cycle}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Price</label>
          <p className="font-bold text-neon-green">${subscription.price?.toLocaleString()}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">
            {subscription.next_billing_date ? 'Next Billing' : 'Started'}
          </label>
          <p className="font-bold text-sm">
            {subscription.next_billing_date 
              ? new Date(subscription.next_billing_date).toLocaleDateString()
              : new Date(subscription.start_date).toLocaleDateString()
            }
          </p>
        </div>
      </div>
    </div>
  );
}

function SubscriptionDetailModal({ subscription, onClose }: any) {
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="glass-card p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold">
              <GradientText>Subscription Details</GradientText>
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Subscription ID: {subscription.id}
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
                <p className="font-mono text-sm">{subscription.user_email}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Name</label>
                <p className="text-sm">{subscription.user_name}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Subscription Details</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Type</label>
                <p className="capitalize">{subscription.subscription_type}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Plan Name</label>
                <p className="font-bold">{subscription.plan_name}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Billing Cycle</label>
                <p className="capitalize">{subscription.billing_cycle}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Price</label>
                <p className="font-bold text-neon-green text-lg">${subscription.price?.toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Status</label>
                <p className="capitalize font-bold">{subscription.status}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Timeline</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Created</label>
                <p className="text-sm">{new Date(subscription.created_at).toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Start Date</label>
                <p className="text-sm">{new Date(subscription.start_date).toLocaleString()}</p>
              </div>
              {subscription.next_billing_date && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Next Billing Date</label>
                  <p className="text-sm">{new Date(subscription.next_billing_date).toLocaleString()}</p>
                </div>
              )}
              {subscription.end_date && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">End Date</label>
                  <p className="text-sm">{new Date(subscription.end_date).toLocaleString()}</p>
                </div>
              )}
              {subscription.cancelled_at && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Cancelled At</label>
                  <p className="text-sm text-orange-500">{new Date(subscription.cancelled_at).toLocaleString()}</p>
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

function CancelSubscriptionModal({ subscription, onClose, onConfirm }: any) {
  const [reason, setReason] = useState('');

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="glass-card p-8 max-w-md w-full">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">
            <GradientText>Cancel Subscription</GradientText>
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded">
            <X size={24} />
          </button>
        </div>

        <p className="text-gray-400 mb-4">
          Are you sure you want to cancel the subscription for <strong>{subscription.user_email}</strong>?
        </p>

        <div className="mb-6">
          <label className="block text-sm font-semibold mb-2">Cancellation Reason (Optional)</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg focus:border-electric-blue focus:outline-none"
            placeholder="Enter reason for cancellation..."
          />
        </div>

        <div className="flex space-x-4">
          <button
            onClick={() => onConfirm(subscription.id, reason)}
            className="flex-1 bg-red-500/20 text-red-500 border border-red-500/30 py-3 rounded-lg font-semibold hover:bg-red-500/30 transition-all"
          >
            Cancel Subscription
          </button>
          <button
            onClick={onClose}
            className="px-8 py-3 bg-white/10 rounded-lg hover:bg-white/20 transition-all"
          >
            Nevermind
          </button>
        </div>
      </div>
    </div>
  );
}
