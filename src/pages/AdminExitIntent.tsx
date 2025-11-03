import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AdminAuth from '../components/AdminAuth';
import GradientText from '../components/ui/GradientText';
import { TrendingUp, MousePointerClick, Monitor, BarChart3 } from 'lucide-react';

interface ExitIntentMetrics {
  total_events: number;
  unique_sessions: number;
  conversion_rate: number;
  top_exit_pages: Array<{
    page_url: string;
    count: number;
    conversion_rate: number;
  }>;
  actions_breakdown: Record<string, number>;
  device_breakdown: Record<string, number>;
  daily_events: Array<{
    date: string;
    events: number;
    conversions: number;
  }>;
}

export default function AdminExitIntent() {
  const [metrics, setMetrics] = useState<ExitIntentMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30');

  useEffect(() => {
    loadMetrics();
  }, [dateRange]);

  const loadMetrics = async () => {
    setLoading(true);
    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(dateRange));

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/admin/exit-intent/metrics?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`
      );

      const data = await response.json();

      if (data.success && data.data) {
        setMetrics(data.data);
      }
    } catch (error) {
      console.error('Error loading exit intent metrics:', error);
    } finally {
      setLoading(false);
    }
  };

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
            <div className="mb-8 flex justify-between items-center">
              <div>
                <h1 className="text-4xl font-bold mb-2">
                  <GradientText>Exit Intent Analytics</GradientText>
                </h1>
                <p className="text-gray-400">Monitor user exit behavior and conversion optimization</p>
              </div>
              
              <div>
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:border-electric-blue focus:outline-none"
                >
                  <option value="7">Last 7 days</option>
                  <option value="14">Last 14 days</option>
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                </select>
              </div>
            </div>

            {metrics && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                  <div className="glass-card p-6 border border-electric-blue/30">
                    <div className="text-3xl mb-2">🎯</div>
                    <div className="text-sm text-gray-400 mb-1">Total Events</div>
                    <div className="text-3xl font-bold">
                      <GradientText>{metrics.total_events?.toLocaleString()}</GradientText>
                    </div>
                  </div>

                  <div className="glass-card p-6 border border-neon-green/30">
                    <div className="text-3xl mb-2">👥</div>
                    <div className="text-sm text-gray-400 mb-1">Unique Sessions</div>
                    <div className="text-3xl font-bold">
                      <GradientText>{metrics.unique_sessions?.toLocaleString()}</GradientText>
                    </div>
                  </div>

                  <div className="glass-card p-6 border border-cyber-purple/30">
                    <div className="text-3xl mb-2">📈</div>
                    <div className="text-sm text-gray-400 mb-1">Conversion Rate</div>
                    <div className="text-3xl font-bold">
                      <GradientText>{metrics.conversion_rate || 0}%</GradientText>
                    </div>
                  </div>

                  <div className="glass-card p-6 border border-orange-500/30">
                    <div className="text-3xl mb-2">🔄</div>
                    <div className="text-sm text-gray-400 mb-1">Events per Session</div>
                    <div className="text-3xl font-bold">
                      <GradientText>
                        {metrics.unique_sessions > 0 
                          ? (metrics.total_events / metrics.unique_sessions).toFixed(2)
                          : '0'
                        }
                      </GradientText>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                  <div className="glass-card p-6">
                    <div className="flex items-center space-x-3 mb-6">
                      <BarChart3 className="text-electric-blue" size={24} />
                      <h3 className="text-xl font-bold">Top Exit Pages</h3>
                    </div>
                    <div className="space-y-4">
                      {metrics.top_exit_pages && metrics.top_exit_pages.length > 0 ? (
                        metrics.top_exit_pages.map((page, index) => (
                          <div key={index} className="bg-white/5 p-4 rounded-lg">
                            <div className="flex justify-between items-start mb-2">
                              <p className="text-sm font-mono text-gray-300 flex-1 truncate">
                                {page.page_url}
                              </p>
                              <span className="ml-2 px-2 py-1 bg-electric-blue/20 text-electric-blue rounded text-xs font-bold">
                                {page.count}
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-gray-400">Conversion Rate</span>
                              <span className={`font-bold ${page.conversion_rate > 10 ? 'text-neon-green' : 'text-orange-500'}`}>
                                {page.conversion_rate}%
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-gray-400 text-center py-4">No exit page data available</p>
                      )}
                    </div>
                  </div>

                  <div className="glass-card p-6">
                    <div className="flex items-center space-x-3 mb-6">
                      <MousePointerClick className="text-neon-green" size={24} />
                      <h3 className="text-xl font-bold">Actions Taken</h3>
                    </div>
                    <div className="space-y-3">
                      {metrics.actions_breakdown && Object.keys(metrics.actions_breakdown).length > 0 ? (
                        Object.entries(metrics.actions_breakdown).map(([action, count]) => (
                          <div key={action} className="flex justify-between items-center">
                            <span className="text-gray-300 capitalize">
                              {action === 'none' ? 'No Action' : action.replace(/_/g, ' ')}
                            </span>
                            <div className="flex items-center space-x-3">
                              <div className="w-24 bg-white/10 rounded-full h-2">
                                <div
                                  className="bg-gradient-to-r from-electric-blue to-neon-green h-2 rounded-full"
                                  style={{
                                    width: `${(count / metrics.total_events) * 100}%`
                                  }}
                                />
                              </div>
                              <span className="font-bold text-neon-green w-12 text-right">
                                {count}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-gray-400 text-center py-4">No action data available</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                  <div className="glass-card p-6">
                    <div className="flex items-center space-x-3 mb-6">
                      <Monitor className="text-cyber-purple" size={24} />
                      <h3 className="text-xl font-bold">Device Breakdown</h3>
                    </div>
                    <div className="space-y-4">
                      {metrics.device_breakdown && Object.keys(metrics.device_breakdown).length > 0 ? (
                        Object.entries(metrics.device_breakdown).map(([device, count]) => (
                          <div key={device} className="bg-white/5 p-4 rounded-lg">
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-lg font-bold capitalize">
                                {device === 'unknown' ? 'Unknown' : device}
                              </span>
                              <span className="text-2xl font-bold text-cyber-purple">
                                {count}
                              </span>
                            </div>
                            <div className="w-full bg-white/10 rounded-full h-2">
                              <div
                                className="bg-gradient-to-r from-cyber-purple to-neon-purple h-2 rounded-full"
                                style={{
                                  width: `${(count / metrics.total_events) * 100}%`
                                }}
                              />
                            </div>
                            <div className="mt-1 text-xs text-gray-400 text-right">
                              {((count / metrics.total_events) * 100).toFixed(1)}%
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-gray-400 text-center py-4">No device data available</p>
                      )}
                    </div>
                  </div>

                  <div className="glass-card p-6">
                    <div className="flex items-center space-x-3 mb-6">
                      <TrendingUp className="text-orange-500" size={24} />
                      <h3 className="text-xl font-bold">Daily Trend</h3>
                    </div>
                    <div className="space-y-2 max-h-80 overflow-y-auto">
                      {metrics.daily_events && metrics.daily_events.length > 0 ? (
                        metrics.daily_events.map((day, index) => (
                          <div key={index} className="bg-white/5 p-3 rounded-lg">
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-sm font-bold">
                                {new Date(day.date).toLocaleDateString()}
                              </span>
                              <div className="flex space-x-3 text-xs">
                                <span className="text-gray-400">
                                  Events: <span className="text-white font-bold">{day.events}</span>
                                </span>
                                <span className="text-gray-400">
                                  Conversions: <span className="text-neon-green font-bold">{day.conversions}</span>
                                </span>
                              </div>
                            </div>
                            <div className="w-full bg-white/10 rounded-full h-1.5">
                              <div
                                className="bg-gradient-to-r from-orange-500 to-neon-green h-1.5 rounded-full"
                                style={{
                                  width: `${day.events > 0 ? (day.conversions / day.events) * 100 : 0}%`
                                }}
                              />
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-gray-400 text-center py-4">No daily trend data available</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="glass-card p-6">
                  <h3 className="text-xl font-bold mb-4">Key Insights</h3>
                  <div className="space-y-3">
                    <div className="bg-electric-blue/10 p-4 rounded-lg border border-electric-blue/30">
                      <p className="text-sm">
                        <strong>Total Exit Intent Triggers:</strong> {metrics.total_events?.toLocaleString()} events detected across {metrics.unique_sessions?.toLocaleString()} unique sessions.
                      </p>
                    </div>
                    <div className="bg-neon-green/10 p-4 rounded-lg border border-neon-green/30">
                      <p className="text-sm">
                        <strong>Conversion Success:</strong> {metrics.conversion_rate}% of users took a positive action after exit intent trigger.
                      </p>
                    </div>
                    {metrics.top_exit_pages && metrics.top_exit_pages.length > 0 && (
                      <div className="bg-orange-500/10 p-4 rounded-lg border border-orange-500/30">
                        <p className="text-sm">
                          <strong>Top Exit Page:</strong> {metrics.top_exit_pages[0].page_url} with {metrics.top_exit_pages[0].count} exit events.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {!metrics && !loading && (
              <div className="glass-card p-12 text-center">
                <p className="text-gray-400">No exit intent data available</p>
              </div>
            )}
          </div>
        </div>

        <Footer />
      </div>
    </AdminAuth>
  );
}
