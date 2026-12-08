import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  HandHeart,
  Lightbulb,
  Landmark,
} from 'lucide-react';
import { PageHeader, StatCard } from '@/layouts/DashboardLayout';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { Spinner, EmptyState, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import type { Grievance, Initiative, Notification, Participation, RewardTransaction } from '@/types';

export default function CitizenDashboard() {
  const { profile } = useAuth();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [myInitiatives, setMyInitiatives] = useState<Initiative[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [rewards, setRewards] = useState<RewardTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      const [g, p, i, n, r, mine] = await Promise.all([
        api.from('grievances').select('*').eq('citizen_id', profile.id).order('created_at', { ascending: false }),
        api.from('participations').select('*').eq('citizen_id', profile.id),
        api.from('initiatives').select('*').order('created_at', { ascending: false }).limit(5),
        api.from('notifications').select('*').eq('recipient_id', profile.id).order('created_at', { ascending: false }).limit(5),
        api.from('reward_transactions').select('*').eq('citizen_id', profile.id),
        api.from('initiatives').select('*').eq('mine', true).order('created_at', { ascending: false }),
      ]);
      if (cancelled) return;
      setGrievances(((g.data as Grievance[]) ?? []).filter((grievance) => grievance.status !== 'Withdrawn'));
      setParticipations((p.data as Participation[]) ?? []);
      setInitiatives((i.data as Initiative[]) ?? []);
      setMyInitiatives(((mine.data as Initiative[]) ?? []).filter((initiative) => initiative.proposed_by === profile.id));
      setNotifications((n.data as Notification[]) ?? []);
      setRewards((r.data as RewardTransaction[]) ?? []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [profile]);

  if (loading) return <Spinner label="Loading dashboard…" />;

  const pending = grievances.filter((g) => !['Resolved', 'Rejected'].includes(g.status)).length;
  const resolved = grievances.filter((g) => g.status === 'Resolved').length;
  const points = rewards.reduce((sum, r) => sum + r.points, 0);

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${profile?.full_name?.split(' ')[0] ?? 'there'}`}
        subtitle="Here's what's happening with your reports and community initiatives."
        action={<Link to="/citizen/report" className="btn-primary"><FilePlus2 className="h-4 w-4" />Report an Issue</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Grievances Submitted" value={grievances.length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Pending" value={pending} icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Resolved" value={resolved} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Initiatives Proposed" value={myInitiatives.length} icon={<Lightbulb className="h-5 w-5" />} />
        <StatCard label="Initiatives Joined" value={participations.length} icon={<HandHeart className="h-5 w-5" />} />
        <StatCard label="Contribution Points" value={points} icon={<Award className="h-5 w-5" />} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Link to="/citizen/community" className="card flex items-center gap-4 p-5 transition-shadow hover:shadow-sm lg:col-span-2">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-civic-50 text-civic-600"><Landmark className="h-5 w-5" /></span>
          <span>
            <span className="block font-semibold text-civic-700">Schemes and Gram Sabha meetings</span>
            <span className="mt-1 block text-sm text-slate-500">Browse government schemes and village meeting information.</span>
          </span>
        </Link>
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-civic-700">Recent grievance activity</h2>
            <Link to="/citizen/grievances" className="text-xs font-semibold text-civic-500 hover:underline">View all</Link>
          </div>
          {grievances.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<ClipboardList className="h-8 w-8" />}
                title="No grievances yet"
                description="When you report an issue, its progress will appear here."
                action={<Link to="/citizen/report" className="btn-secondary">Report your first issue</Link>}
              />
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {grievances.slice(0, 4).map((g) => (
                <Link key={g.id} to={`/citizen/grievances/${g.id}`} className="flex items-center justify-between gap-4 py-3 hover:bg-slate-50/60">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{g.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{g.complaint_id} · {formatDate(g.created_at)}</p>
                  </div>
                  <StatusBadge status={g.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-civic-700">Latest announcements</h2>
            <Link to="/citizen/initiatives" className="text-xs font-semibold text-civic-500 hover:underline">Browse initiatives</Link>
          </div>
          {notifications.length === 0 && initiatives.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon={<Lightbulb className="h-8 w-8" />} title="Nothing yet" description="Initiative announcements and updates will show up here." />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {notifications.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <p className="text-sm font-semibold text-slate-700">{n.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-civic-700">Community activity</h2>
          <p className="mt-1 text-xs text-slate-400">Newest initiatives across the platform.</p>
          {initiatives.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon={<Lightbulb className="h-8 w-8" />} title="No initiatives yet" description="Be the first to propose one for your village." />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {initiatives.slice(0, 3).map((i) => (
                <Link key={i.id} to={`/citizen/initiatives/${i.id}`} className="rounded-lg border border-slate-100 p-4 transition-shadow hover:shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-civic-50 px-2 py-0.5 text-[11px] font-semibold text-civic-600">{i.category}</span>
                    <StatusBadge status={i.status} />
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-slate-700">{i.title}</p>
                  <p className="mt-1 text-xs text-slate-400">{i.village} · {formatDate(i.created_at)}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
