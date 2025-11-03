import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AdminAuth from '../components/AdminAuth';
import GradientText from '../components/ui/GradientText';
import { Search, Trophy, TrendingUp, X, AlertCircle } from 'lucide-react';

interface MiniChallenge {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  challenge_type: string;
  account_size: number;
  challenge_fee: number;
  status: string;
  phase: string;
  is_passed: boolean;
  current_balance: number;
  profit_target: number;
  start_date: string;
  end_date: string;
  created_at: string;
}

interface Stats {
  total_challenges: number;
  active_challenges: number;
  passed_challenges: number;
  failed_challenges: number;
  pending_challenges: number;
  total_revenue: number;
  pass_rate: number;
}

export default function AdminMiniChallenges() {
  const [challenges, setChallenges] = useState<MiniChallenge[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedChallenge, setSelectedChallenge] = useState<MiniChallenge | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [challengesRes, statsRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL}/admin/mini-challenges`),
        fetch(`${import.meta.env.VITE_API_URL}/admin/mini-challenges/stats`)
      ]);

      const challengesData = await challengesRes.json();
      const statsData = await statsRes.json();

      if (challengesData.success) {
        setChallenges(challengesData.data || []);
      }

      if (statsData.success) {
        setStats(statsData.data || null);
      }
    } catch (error) {
      console.error('Error loading mini challenges data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredChallenges = challenges.filter(c =>
    c.user_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.status?.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
                <GradientText>Mini Challenges Management</GradientText>
              </h1>
              <p className="text-gray-400">Monitor quick evaluation challenges and performance</p>
            </div>

            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="glass-card p-6 border border-electric-blue/30">
                  <div className="text-3xl mb-2">🎯</div>
                  <div className="text-sm text-gray-400 mb-1">Total Challenges</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.total_challenges}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-neon-green/30">
                  <div className="text-3xl mb-2">✅</div>
                  <div className="text-sm text-gray-400 mb-1">Active Challenges</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.active_challenges}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-cyber-purple/30">
                  <div className="text-3xl mb-2">💰</div>
                  <div className="text-sm text-gray-400 mb-1">Total Revenue</div>
                  <div className="text-3xl font-bold">
                    <GradientText>${stats.total_revenue?.toLocaleString()}</GradientText>
                  </div>
                </div>

                <div className="glass-card p-6 border border-orange-500/30">
                  <div className="text-3xl mb-2">📊</div>
                  <div className="text-sm text-gray-400 mb-1">Pass Rate</div>
                  <div className="text-3xl font-bold">
                    <GradientText>{stats.pass_rate || 0}%</GradientText>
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

            <div className="glass-card p-6">
              <h2 className="text-2xl font-bold mb-6">All Mini Challenges</h2>
              <div className="space-y-4">
                {filteredChallenges.length > 0 ? (
                  filteredChallenges.map(challenge => (
                    <ChallengeCard
                      key={challenge.id}
                      challenge={challenge}
                      onClick={() => {
                        setSelectedChallenge(challenge);
                        setShowDetailModal(true);
                      }}
                    />
                  ))
                ) : (
                  <div className="text-center py-12 text-gray-400">
                    No mini challenges found
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {showDetailModal && selectedChallenge && (
          <ChallengeDetailModal
            challenge={selectedChallenge}
            onClose={() => {
              setShowDetailModal(false);
              setSelectedChallenge(null);
            }}
            onUpdate={loadData}
          />
        )}

        <Footer />
      </div>
    </AdminAuth>
  );
}

function ChallengeCard({ challenge, onClick }: { challenge: MiniChallenge; onClick: () => void }) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-neon-green/20 text-neon-green border-neon-green/30';
      case 'completed':
        return 'bg-electric-blue/20 text-electric-blue border-electric-blue/30';
      case 'failed':
        return 'bg-red-500/20 text-red-500 border-red-500/30';
      default:
        return 'bg-orange-500/20 text-orange-500 border-orange-500/30';
    }
  };

  return (
    <div
      onClick={onClick}
      className="bg-white/5 p-6 rounded-lg border border-white/10 hover:border-white/20 transition-all cursor-pointer"
    >
      <div className="flex justify-between items-start mb-4">
        <div>
          <div className="flex items-center space-x-3 mb-2">
            <h3 className="text-xl font-bold">{challenge.user_email}</h3>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(challenge.status)}`}>
              {challenge.status}
            </span>
            {challenge.is_passed && (
              <span className="px-3 py-1 bg-neon-green/20 text-neon-green border border-neon-green/30 rounded-full text-xs font-bold">
                <Trophy size={12} className="inline mr-1" />
                Passed
              </span>
            )}
          </div>
          <p className="text-sm text-gray-400">{challenge.user_name}</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-gray-400">Account Size</div>
          <div className="text-xl font-bold">${challenge.account_size?.toLocaleString()}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Challenge Fee</label>
          <p className="font-bold">${challenge.challenge_fee?.toLocaleString()}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Phase</label>
          <p className="font-bold capitalize">{challenge.phase}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Current Balance</label>
          <p className="font-bold">${challenge.current_balance?.toLocaleString()}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Created</label>
          <p className="font-bold">{new Date(challenge.created_at).toLocaleDateString()}</p>
        </div>
      </div>
    </div>
  );
}

function ChallengeDetailModal({ challenge, onClose, onUpdate }: any) {
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="glass-card p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold">
              <GradientText>Mini Challenge Details</GradientText>
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Challenge ID: {challenge.id}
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
                <p className="font-mono text-sm">{challenge.user_email}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Name</label>
                <p className="text-sm">{challenge.user_name}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Challenge Configuration</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Type</label>
                <p className="capitalize">{challenge.challenge_type}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Account Size</label>
                <p className="font-bold">${challenge.account_size?.toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Challenge Fee</label>
                <p className="font-bold">${challenge.challenge_fee?.toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Profit Target</label>
                <p className="font-bold">${challenge.profit_target?.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Performance</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Status</label>
                <p className="capitalize font-bold">{challenge.status}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Phase</label>
                <p className="capitalize">{challenge.phase}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Current Balance</label>
                <p className="font-bold">${challenge.current_balance?.toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Passed</label>
                <p className={challenge.is_passed ? 'text-neon-green font-bold' : 'text-gray-400'}>
                  {challenge.is_passed ? 'Yes' : 'No'}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-lg">
            <h3 className="font-bold mb-3 text-lg">Timeline</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Created</label>
                <p className="text-sm">{new Date(challenge.created_at).toLocaleString()}</p>
              </div>
              {challenge.start_date && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Started</label>
                  <p className="text-sm">{new Date(challenge.start_date).toLocaleString()}</p>
                </div>
              )}
              {challenge.end_date && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Ended</label>
                  <p className="text-sm">{new Date(challenge.end_date).toLocaleString()}</p>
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
