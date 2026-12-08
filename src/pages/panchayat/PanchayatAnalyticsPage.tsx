import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, Spinner, StatusBadge } from '@/components/ui';
import { api, apiGet } from '@/services/api';
import type { Grievance, Initiative } from '@/types';

type PredictionOverview = {
  recordCount: number;
  period: { from: string; to: string } | null;
  averageResolutionDays: number | null;
  pendingCount: number;
  overdueCount: number;
};

type TrendPrediction = {
  recordCount: number;
  monthly: { month: string; count: number }[];
  sufficient: boolean;
  direction: string;
  observedChange: number | null;
  forecastLabel: string;
};

type PreventiveInsight = {
  category: string;
  village: string;
  ward: string;
  count: number;
  recommendation: string;
};

export default function PanchayatAnalyticsPage() {
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [overview, setOverview] = useState<PredictionOverview | null>(null);
  const [trend, setTrend] = useState<TrendPrediction | null>(null);
  const [insights, setInsights] = useState<PreventiveInsight[]>([]);
  const [insufficientData, setInsufficientData] = useState(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [g, i] = await Promise.all([api.from('grievances').select('*'), api.from('initiatives').select('*')]);
      const results = await Promise.allSettled([
        apiGet<PredictionOverview>('/predictions/overview'),
        apiGet<TrendPrediction>('/predictions/trends'),
        apiGet<{ recommendations: PreventiveInsight[]; sufficient: boolean }>('/predictions/preventive-recommendations'),
      ]);
      if (cancelled) return;
      setGrievances((g.data as Grievance[]) ?? []);
      setInitiatives((i.data as Initiative[]) ?? []);
      if (g.error || i.error) setPredictionError(g.error?.message || i.error?.message || 'Unable to load analytics records.');
      if (results[0].status === 'fulfilled') setOverview(results[0].value);
      if (results[1].status === 'fulfilled') setTrend(results[1].value);
      if (results[2].status === 'fulfilled') {
        setInsights(results[2].value.recommendations);
        setInsufficientData(!results[2].value.sufficient);
      }
      const failedPrediction = results.find((result) => result.status === 'rejected');
      if (failedPrediction?.status === 'rejected') {
        setPredictionError((previous) => previous || (failedPrediction.reason instanceof Error ? failedPrediction.reason.message : 'Unable to load predictive insights.'));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) return <Spinner label="Building analytics…" />;

  // Monthly trend of grievance submissions for the last 6 months
  const months: { name: string; count: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months.push({ name: d.toLocaleDateString('en-IN', { month: 'short' }), count: 0 });
    months[months.length - 1] = { name: d.toLocaleDateString('en-IN', { month: 'short' }), count: grievances.filter((g) => g.created_at.startsWith(key)).length };
  }

  const resolved = grievances.filter((g) => g.status === 'Resolved').length;
  const completionRate = grievances.length ? Math.round((resolved / grievances.length) * 100) : 0;

  const priorityData = ['Critical', 'High', 'Medium', 'Low'].map((priority) => ({
    name: priority,
    value: grievances.filter((g) => g.priorityLevel
      ? g.priorityLevel === priority
      : (g.priority_suggestion || '').toLowerCase() === priority.toLowerCase()).length,
  }));
  const trendData = trend?.monthly.map((item) => ({
    name: new Date(`${item.month}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
    count: item.count,
  })) ?? months;

  const completed = initiatives.filter((i) => i.status === 'Completed').length;
  const initRate = initiatives.length ? Math.round((completed / initiatives.length) * 100) : 0;

  return (
    <div>
      <PageHeader title="Reports & Analytics" subtitle="All figures come from live grievance and initiative records." />
      {predictionError && <div className="mb-5"><Alert tone="error">{predictionError}</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Monthly grievance trend</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#123B63" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Rule-based priority distribution</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <BarChart data={priorityData}>
                <XAxis dataKey="name" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Bar dataKey="value" fill="#E9A23B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Observed trends and service outlook</h2>
          <p className="mt-2 text-sm text-slate-600">
            {trend?.sufficient
              ? `${trend.direction} submissions in the latest observed month${trend.observedChange == null ? '' : ` (${trend.observedChange > 0 ? '+' : ''}${trend.observedChange}%)`}.`
              : 'Insufficient historical data for a reliable trend assessment.'}
          </p>
          <p className="mt-2 text-xs text-slate-500">{trend?.forecastLabel ?? 'Waiting for trend data.'}</p>
          {overview && (
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-slate-400">Records analyzed</dt><dd className="font-semibold text-slate-700">{overview.recordCount}</dd></div>
              <div><dt className="text-xs text-slate-400">Pending / overdue</dt><dd className="font-semibold text-slate-700">{overview.pendingCount} / {overview.overdueCount}</dd></div>
              <div><dt className="text-xs text-slate-400">Average resolution</dt><dd className="font-semibold text-slate-700">{overview.averageResolutionDays == null ? 'Not available' : `${overview.averageResolutionDays} days`}</dd></div>
              <div><dt className="text-xs text-slate-400">Data window</dt><dd className="font-semibold text-slate-700">{overview.period ? `${new Date(overview.period.from).toLocaleDateString('en-IN')} – ${new Date(overview.period.to).toLocaleDateString('en-IN')}` : 'No records'}</dd></div>
            </dl>
          )}
          <p className="mt-4 text-[11px] text-slate-400">Observed patterns only; these rule-based summaries are not validated forecasts.</p>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Recurring issues and preventive review</h2>
          {insufficientData && <p className="mt-2 text-sm text-slate-500">Insufficient data for reliable preventive recommendations. At least three grievance records are needed.</p>}
          {!insights.length && !insufficientData && <p className="mt-2 text-sm text-slate-500">No recurring category and location patterns found in the records.</p>}
          {insights.length > 0 && (
            <ul className="mt-3 space-y-3">
              {insights.map((item) => (
                <li key={`${item.category}-${item.village}-${item.ward}`} className="rounded-lg bg-slate-50 p-3">
                  <p className="text-sm font-semibold text-slate-700">{item.category} · {item.village}{item.ward !== 'No ward' ? ` · Ward ${item.ward}` : ''} ({item.count})</p>
                  <p className="mt-1 text-xs text-slate-600">{item.recommendation}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[11px] text-slate-400">Recommendations are based on observed records and require official review.</p>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Verified completion rate</h2>
          <div className="mt-6 space-y-6">
            <div>
              <div className="flex justify-between text-sm"><span className="text-slate-600">Grievances resolved</span><span className="font-bold text-civic-700">{completionRate}%</span></div>
              <div className="mt-2 h-3 rounded-full bg-slate-100">
                <div className="h-3 rounded-full bg-civic-600 transition-all" style={{ width: `${completionRate}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm"><span className="text-slate-600">Initiatives completed</span><span className="font-bold text-leaf-600">{initRate}%</span></div>
              <div className="mt-2 h-3 rounded-full bg-slate-100">
                <div className="h-3 rounded-full bg-leaf-500 transition-all" style={{ width: `${initRate}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Slowest unresolved grievances</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {grievances
              .filter((g) => !['Resolved', 'Rejected'].includes(g.status))
              .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
              .slice(0, 5)
              .map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="max-w-[220px] truncate text-sm font-medium text-slate-700">{g.title}</p>
                    <p className="text-xs text-slate-400">{g.complaint_id} · {new Date(g.created_at).toLocaleDateString('en-IN')}</p>
                  </div>
                  <StatusBadge status={g.status} />
                </div>
              ))}
            {grievances.filter((g) => !['Resolved', 'Rejected'].includes(g.status)).length === 0 && (
              <p className="py-3 text-sm text-slate-400">Nothing pending — well done.</p>
            )}
          </div>
          <Link to="/panchayat/grievances" className="mt-4 inline-block text-sm font-semibold text-civic-500 hover:underline">Open grievance management →</Link>
        </div>
      </div>
    </div>
  );
}
