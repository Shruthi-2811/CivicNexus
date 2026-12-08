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
  MessageSquarePlus,
} from 'lucide-react';
import { StatCard } from '@/layouts/DashboardLayout';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { Spinner, EmptyState, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import type { Grievance, Initiative, Notification, Participation, RewardTransaction } from '@/types';
import DashboardHero from '@/components/DashboardHero';
import CivicCategoryGrid from '@/components/CivicCategoryGrid';
import citizenParticipation from '@/assets/citizen-participation.svg';
import { useLanguage } from '@/i18n/LanguageContext';

export default function CitizenDashboard() {
  const { profile } = useAuth();
  const { t } = useLanguage();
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
      <DashboardHero
        variant="citizen"
        eyebrow={t('Citizen dashboard')}
        title={`${t('Welcome back')}, ${profile?.full_name?.split(' ')[0] ?? 'there'}`}
        subtitle="Here's what's happening with your reports and community initiatives."
        image={citizenParticipation}
        imageAlt="A resident reporting a local issue and taking part in village life"
        fallbackIcon={HandHeart}
        actions={(
          <>
            <Link to="/citizen/report" className="btn bg-white text-civic-800 shadow-sm hover:bg-civic-50">
              <FilePlus2 className="h-4 w-4" />{t('Report an Issue')}
            </Link>
            <Link to="/citizen/propose" className="btn border border-white/30 bg-white/10 text-white hover:bg-white/20">
              <MessageSquarePlus className="h-4 w-4" />{t('Propose an Initiative')}
            </Link>
          </>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Grievances Submitted" value={grievances.length} tone="blue" icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Pending" value={pending} tone="amber" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Resolved" value={resolved} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Initiatives Proposed" value={myInitiatives.length} tone="violet" icon={<Lightbulb className="h-5 w-5" />} />
        <StatCard label="Initiatives Joined" value={participations.length} tone="teal" icon={<HandHeart className="h-5 w-5" />} />
        <StatCard label="Contribution Points" value={points} tone="amber" icon={<Award className="h-5 w-5" />} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-5 sm:p-6 lg:col-span-2" aria-labelledby="quick-category-title">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 id="quick-category-title" className="font-display text-lg font-bold text-civic-800">{t('Common issue categories')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('Choose a category to start a report.')}</p>
            </div>
            <Link to="/citizen/report" className="hidden text-sm font-semibold text-civic-600 hover:underline sm:block">{t('Report an Issue')}</Link>
          </div>
          <CivicCategoryGrid />
        </section>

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
              {grievances.slice(0, 4).map((g) => {
                const recentSteps = Array.isArray(g.status_history) ? g.status_history.slice(-3) : [];
                return (
                  <Link key={g.id} to={`/citizen/grievances/${g.id}`} className="block rounded-xl py-3 transition hover:bg-slate-50/80">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-700">{g.title}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{g.complaint_id} · {formatDate(g.created_at)}</p>
                      </div>
                      <StatusBadge status={g.status} />
                    </div>
                    {recentSteps.length > 0 && (
                      <ol aria-label={`Recent status updates for ${g.complaint_id}`} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {recentSteps.map((step, index) => (
                          <li key={`${step.status}-${step.at}`} className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className={`h-2 w-2 rounded-full ${index === recentSteps.length - 1 ? 'bg-leaf-500' : 'bg-civic-300'}`} />
                            {step.status}
                          </li>
                        ))}
                      </ol>
                    )}
                  </Link>
                );
              })}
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
