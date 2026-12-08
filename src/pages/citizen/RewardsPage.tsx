import { useEffect, useState } from 'react';
import { Award, Medal, ShieldCheck, Star, Trophy } from 'lucide-react';
import { PageHeader, StatCard } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/format';
import type { RewardTransaction } from '@/types';

const BADGES = [
  { name: 'First Steps', min: 1, icon: <Star className="h-5 w-5" />, desc: 'Earned your first contribution points' },
  { name: 'Community Builder', min: 50, icon: <Medal className="h-5 w-5" />, desc: '50+ verified contribution points' },
  { name: 'Village Champion', min: 150, icon: <Trophy className="h-5 w-5" />, desc: '150+ verified contribution points' },
  { name: 'Civic Legend', min: 300, icon: <Award className="h-5 w-5" />, desc: '300+ verified contribution points' },
];

export default function RewardsPage() {
  const { profile } = useAuth();
  const [rewards, setRewards] = useState<RewardTransaction[]>([]);
  const [leaderboard, setLeaderboard] = useState<{ citizen_id: string; total: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      const [mine, board] = await Promise.all([
        api.from('reward_transactions').select('*').eq('citizen_id', profile.id).order('created_at', { ascending: false }),
        api.from('reward_transactions').select('citizen_id, points'),
      ]);
      if (cancelled) return;
      setRewards((mine.data as RewardTransaction[]) ?? []);
      // Privacy-preserving leaderboard: totals only, no names of other citizens.
      const totals = new Map<string, number>();
      for (const r of (board.data as { citizen_id: string; points: number }[]) ?? []) {
        totals.set(r.citizen_id, (totals.get(r.citizen_id) ?? 0) + r.points);
      }
      setLeaderboard([...totals.entries()].map(([citizen_id, total]) => ({ citizen_id, total })).sort((a, b) => b.total - a.total).slice(0, 10));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [profile]);

  if (loading) return <Spinner label="Loading rewards…" />;

  const points = rewards.reduce((s, r) => s + r.points, 0);
  const earnedBadges = BADGES.filter((b) => points >= b.min);

  return (
    <div>
      <PageHeader
        title="Rewards & Recognition"
        subtitle="Recognition for verified voluntary contributions. Points are recognition only — they are not money and cannot affect access to public services."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Contribution Points" value={points} icon={<Star className="h-5 w-5" />} />
        <StatCard label="Badges Earned" value={earnedBadges.length} icon={<Award className="h-5 w-5" />} />
        <StatCard label="Verified Contributions" value={rewards.length} icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Recognition badges</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {BADGES.map((b) => {
              const earned = points >= b.min;
              return (
                <div
                  key={b.name}
                  className={`rounded-lg border p-4 ${earned ? 'border-leaf-100 bg-leaf-50/60' : 'border-slate-200 bg-slate-50/60 opacity-60'}`}
                >
                  <div className={`flex items-center gap-2 ${earned ? 'text-leaf-700' : 'text-slate-400'}`}>
                    {b.icon}
                    <p className="text-sm font-semibold">{b.name}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{b.desc}</p>
                  {!earned && <p className="mt-1 text-[11px] font-medium text-slate-400">{b.min - points} points to go</p>}
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Contribution history</h2>
          {rewards.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="No contributions recorded yet"
                description="Points appear here once the Panchayat verifies your volunteer participation in an initiative."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {rewards.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{r.reason}</p>
                    <p className="text-xs text-slate-400">{formatDate(r.created_at)}</p>
                  </div>
                  <span className="text-sm font-bold text-leaf-600">+{r.points}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-civic-700">Leaderboard</h2>
          <p className="mt-1 text-xs text-slate-400">
            Privacy-preserving: totals only, no names. Your own position is highlighted.
          </p>
          {leaderboard.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No contributions yet" description="The leaderboard fills up as contributions are verified." />
            </div>
          ) : (
            <ol className="mt-4 space-y-2">
              {leaderboard.map((entry, rank) => (
                <li
                  key={entry.citizen_id}
                  className={`flex items-center justify-between rounded-lg px-4 py-2.5 text-sm ${
                    entry.citizen_id === profile?.id ? 'bg-civic-50 font-semibold text-civic-700' : 'bg-slate-50 text-slate-600'
                  }`}
                >
                  <span>#{rank + 1} {entry.citizen_id === profile?.id ? '— You' : 'Anonymous contributor'}</span>
                  <span className="font-bold">{entry.total} pts</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
