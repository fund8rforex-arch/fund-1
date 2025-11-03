import { useEffect, useState } from 'react';
import { Clock, AlertTriangle, CheckCircle, Target } from 'lucide-react';
import { apiService } from '../../services/apiService';

interface MiniChallengeRun {
  id: string;
  template_id: string;
  template_name: string;
  status: 'active' | 'completed' | 'failed' | 'expired';
  start_time: string;
  end_time: string;
  duration_hours: number;
  starting_balance: number;
  current_balance: number;
  profit_target: number;
  current_profit: number;
  max_drawdown_pct: number;
  daily_loss_limit_pct: number;
  current_drawdown_pct: number;
  rules_breached: string[];
}

interface Props {
  userId: string;
  onUpgradeClick?: (runId: string) => void;
}

export default function MiniChallengeWidget({ userId, onUpgradeClick }: Props) {
  const [run, setRun] = useState<MiniChallengeRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState<string>('');

  useEffect(() => {
    fetchRun();
    const interval = setInterval(fetchRun, 30000);
    return () => clearInterval(interval);
  }, [userId]);

  useEffect(() => {
    if (run && run.status === 'active') {
      const interval = setInterval(updateCountdown, 1000);
      return () => clearInterval(interval);
    }
  }, [run]);

  async function fetchRun() {
    try {
      const result = await apiService.getMiniChallengeRun(userId);
      if (result.success && result.data) {
        setRun(result.data);
      } else {
        setRun(null);
      }
    } catch (error) {
      console.error('Error fetching mini challenge run:', error);
    } finally {
      setLoading(false);
    }
  }

  function updateCountdown() {
    if (!run || run.status !== 'active') return;

    const endTime = new Date(run.end_time).getTime();
    const now = Date.now();
    const diff = endTime - now;

    if (diff <= 0) {
      setTimeRemaining('Expired');
      fetchRun();
      return;
    }

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
  }

  if (loading) {
    return (
      <div className="glass-card p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-white/10 rounded w-1/2 mb-4"></div>
          <div className="h-4 bg-white/10 rounded w-3/4"></div>
        </div>
      </div>
    );
  }

  if (!run) {
    return (
      <div className="glass-card p-6 border-2 border-dashed border-white/20 hover:border-electric-blue/50 transition-all">
        <div className="text-center">
          <Target className="mx-auto mb-4 text-electric-blue" size={48} />
          <h3 className="text-xl font-bold mb-2">No Active Mini Challenge</h3>
          <p className="text-gray-400 mb-4">Start a free mini challenge and unlock exclusive rewards!</p>
          <a
            href="/mini-challenge"
            className="inline-flex items-center px-6 py-3 btn-gradient font-semibold rounded-lg"
          >
            Start Free Challenge
          </a>
        </div>
      </div>
    );
  }

  const profitPercentage = (run.current_profit / run.profit_target) * 100;
  const isCompleted = run.status === 'completed';
  const isFailed = run.status === 'failed';
  const isExpired = run.status === 'expired';

  return (
    <div className={`glass-card p-6 border-2 ${
      isCompleted ? 'border-green-500/50' : 
      isFailed || isExpired ? 'border-red-500/50' : 
      'border-electric-blue/50'
    }`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold">Mini Challenge</h3>
        {run.status === 'active' && (
          <span className="px-3 py-1 bg-electric-blue/20 text-electric-blue rounded-full text-sm font-semibold animate-pulse">
            Active
          </span>
        )}
        {isCompleted && (
          <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm font-semibold">
            ✓ Completed
          </span>
        )}
        {isFailed && (
          <span className="px-3 py-1 bg-red-500/20 text-red-400 rounded-full text-sm font-semibold">
            Failed
          </span>
        )}
        {isExpired && (
          <span className="px-3 py-1 bg-orange-500/20 text-orange-400 rounded-full text-sm font-semibold">
            Expired
          </span>
        )}
      </div>

      <p className="text-gray-400 text-sm mb-6">{run.template_name}</p>

      {run.status === 'active' && (
        <div className="mb-6 p-4 bg-electric-blue/10 rounded-lg border border-electric-blue/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Clock className="text-electric-blue" size={20} />
              <span className="text-sm text-gray-300">Time Remaining</span>
            </div>
            <span className="text-lg font-bold text-electric-blue">{timeRemaining}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <div className="text-sm text-gray-400 mb-1">Balance</div>
          <div className="text-2xl font-bold text-neon-green">
            ${run.current_balance.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-sm text-gray-400 mb-1">Profit</div>
          <div className={`text-2xl font-bold ${run.current_profit >= 0 ? 'text-neon-green' : 'text-red-400'}`}>
            {run.current_profit >= 0 ? '+' : ''}${run.current_profit.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-400">Profit Target Progress</span>
          <span className="text-sm font-semibold">{profitPercentage.toFixed(1)}%</span>
        </div>
        <div className="w-full bg-white/10 rounded-full h-3 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              profitPercentage >= 100 ? 'bg-neon-green' : 'bg-electric-blue'
            }`}
            style={{ width: `${Math.min(profitPercentage, 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between mt-1 text-xs text-gray-500">
          <span>$0</span>
          <span>${run.profit_target.toLocaleString()}</span>
        </div>
      </div>

      {run.rules_breached && run.rules_breached.length > 0 && (
        <div className="mb-4 p-3 bg-red-500/10 rounded-lg border border-red-500/30">
          <div className="flex items-start space-x-2">
            <AlertTriangle className="text-red-400 flex-shrink-0 mt-0.5" size={18} />
            <div className="flex-1">
              <div className="text-sm font-semibold text-red-400 mb-1">Rules Breached</div>
              {run.rules_breached.map((rule, index) => (
                <div key={index} className="text-xs text-red-300">• {rule}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="p-3 bg-white/5 rounded-lg">
          <div className="text-gray-400 mb-1">Max Drawdown</div>
          <div className={`font-semibold ${run.current_drawdown_pct > run.max_drawdown_pct * 0.8 ? 'text-orange-400' : 'text-white'}`}>
            {run.current_drawdown_pct.toFixed(2)}% / {run.max_drawdown_pct}%
          </div>
        </div>
        <div className="p-3 bg-white/5 rounded-lg">
          <div className="text-gray-400 mb-1">Daily Loss Limit</div>
          <div className="font-semibold">{run.daily_loss_limit_pct}%</div>
        </div>
      </div>

      {isCompleted && onUpgradeClick && (
        <div className="mt-6 pt-6 border-t border-white/10">
          <div className="text-center">
            <div className="mb-3">
              <CheckCircle className="inline-block text-neon-green" size={32} />
            </div>
            <h4 className="font-bold text-lg mb-2">Congratulations! 🎉</h4>
            <p className="text-sm text-gray-400 mb-4">
              You've completed the mini challenge! Claim your 20% discount on any paid challenge.
            </p>
            <button
              onClick={() => onUpgradeClick(run.id)}
              className="w-full btn-gradient py-3 font-semibold"
            >
              Claim 20% Discount
            </button>
          </div>
        </div>
      )}

      {(isFailed || isExpired) && (
        <div className="mt-6 pt-6 border-t border-white/10">
          <div className="text-center">
            <p className="text-sm text-gray-400 mb-4">
              {isFailed ? "Don't give up! Try another mini challenge." : 'Time ran out. Start a new challenge!'}
            </p>
            <a
              href="/mini-challenge"
              className="w-full btn-gradient py-3 font-semibold inline-block"
            >
              Try Again
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
