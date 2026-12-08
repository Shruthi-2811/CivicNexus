import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import {
  Archive,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  HandHeart,
  Lightbulb,
  Users,
  Building2,
  UserRoundCog,
} from 'lucide-react';
import { StatCard } from '@/layouts/DashboardLayout';
import { Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import type { Grievance, Initiative, Participation, SupportOffer } from '@/types';
import DashboardHero from '@/components/DashboardHero';
import panchayatHall from '@/assets/panchayat-hall.svg';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';

const COLORS = ['#123B63', '#2563A6', '#26966F', '#E9A23B', '#D9534F', '#8ab0d8', '#5488bd', '#1e7a59', '#c98424', '#b8403c', '#94a3b8'];

export default function PanchayatDashboard() {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [offers, setOffers] = useState<SupportOffer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [g, i, p, o] = await Promise.all([
        api.from('grievances').select('*'),
        api.from('initiatives').select('*'),
        api.from('participations').select('*'),
        api.from('support_offers').select('*'),
      ]);
      if (cancelled) return;
      setGrievances((g.data as Grievance[]) ?? []);
      setInitiatives((i.data as Initiative[]) ?? []);
      setParticipations((p.data as Participation[]) ?? []);
      setOffers((o.data as SupportOffer[]) ?? []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) return <Spinner label="Loading statistics…" />;

  const pending = grievances.filter((g) => ['Submitted', 'Under Review', 'Accepted'].includes(g.status)).length;
  const inProgress = grievances.filter((g) => ['Assigned', 'In Progress', 'Awaiting Verification'].includes(g.status)).length;
  const resolved = grievances.filter((g) => g.status === 'Resolved').length;
  const approved = initiatives.filter((i) => !['Pending Approval', 'Submitted', 'Under Panchayat Review', 'Rejected', 'Withdrawn'].includes(i.status)).length;
  const withdrawn = initiatives.filter((i) => i.status === 'Withdrawn').length;
  const completed = initiatives.filter((i) => i.status === 'Completed').length;

  const byCategory = Object.entries(
    grievances.reduce<Record<string, number>>((acc, g) => { acc[g.category] = (acc[g.category] ?? 0) + 1; return acc; }, {})
  ).map(([name, value]) => ({ name, value }));

  const byStatus = Object.entries(
    grievances.reduce<Record<string, number>>((acc, g) => { acc[g.status] = (acc[g.status] ?? 0) + 1; return acc; }, {})
  ).map(([name, value]) => ({ name, value }));

  const initByStatus = Object.entries(
    initiatives.reduce<Record<string, number>>((acc, i) => { acc[i.status] = (acc[i.status] ?? 0) + 1; return acc; }, {})
  ).map(([name, value]) => ({ name: name.replace(' Panchayat ', ' ').replace('/CSR', ''), value }));
  const priorityCounts = {
    high: grievances.filter((g) => ['critical', 'high'].includes(String(g.priorityLevel ?? g.priority_suggestion ?? '').toLowerCase())).length,
    medium: grievances.filter((g) => String(g.priorityLevel ?? g.priority_suggestion ?? '').toLowerCase() === 'medium').length,
    low: grievances.filter((g) => String(g.priorityLevel ?? g.priority_suggestion ?? '').toLowerCase() === 'low').length,
  };
  const classifiedPriorities = priorityCounts.high + priorityCounts.medium + priorityCounts.low;
  const priorityRows = [
    { label: t('High priority'), value: priorityCounts.high, tone: 'bg-berry-500', text: 'text-berry-600', track: 'bg-berry-50' },
    { label: t('Medium priority'), value: priorityCounts.medium, tone: 'bg-sun-500', text: 'text-sun-600', track: 'bg-sun-50' },
    { label: t('Low priority'), value: priorityCounts.low, tone: 'bg-leaf-500', text: 'text-leaf-700', track: 'bg-leaf-50' },
  ];

  return (
    <div>
      <DashboardHero
        variant="panchayat"
        eyebrow={t('Panchayat dashboard')}
        title={profile?.village ? `${profile.village} Panchayat` : 'Panchayat Overview'}
        subtitle="All metrics are calculated from live database records."
        image={panchayatHall}
        imageAlt="A Panchayat hall with residents gathering for local governance"
        fallbackIcon={Building2}
        actions={(
          <>
            <Link to="/panchayat/grievances" className="btn bg-white text-civic-800 shadow-sm hover:bg-civic-50">
              <ClipboardList className="h-4 w-4" />{t('Grievance Management')}
            </Link>
            <Link to="/panchayat/resolvers" className="btn border border-white/30 bg-white/10 text-white hover:bg-white/20">
              <UserRoundCog className="h-4 w-4" />{t('Resolver Directory')}
            </Link>
          </>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <StatCard label="Total Grievances" value={grievances.length} tone="blue" icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Pending Grievances" value={pending} tone="amber" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="In-Progress" value={inProgress} tone="teal" icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Resolved" value={resolved} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Initiatives Submitted" value={initiatives.length} tone="violet" icon={<Lightbulb className="h-5 w-5" />} />
        <StatCard label="Initiatives Approved" value={approved} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Initiatives Withdrawn" value={withdrawn} tone="rose" icon={<Archive className="h-5 w-5" />} />
        <StatCard label="Initiatives Completed" value={completed} tone="teal" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Active Participants" value={participations.length} tone="blue" icon={<Users className="h-5 w-5" />} />
        <StatCard label="Support Offers Received" value={offers.length} tone="amber" icon={<HandHeart className="h-5 w-5" />} />
      </div>

      <section className="card mt-6 p-5 sm:p-6" aria-labelledby="priority-distribution-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="priority-distribution-title" className="font-display text-lg font-bold text-civic-800">{t('Grievance priority distribution')}</h2>
            <p className="mt-1 text-xs text-slate-500">{t('Based on priority values available in grievance records.')}</p>
          </div>
          <span className="rounded-full bg-civic-50 px-3 py-1 text-xs font-semibold text-civic-700">{classifiedPriorities} {t('classified grievances')}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {priorityRows.map((row) => (
            <div key={row.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className={`text-sm font-semibold ${row.text}`}>{row.label}</span>
                <span className="font-display text-xl font-extrabold text-civic-800">{row.value}</span>
              </div>
              <div className={`mt-3 h-2 overflow-hidden rounded-full ${row.track}`}>
                <div
                  className={`h-full rounded-full ${row.tone}`}
                  style={{ width: `${classifiedPriorities ? (row.value / classifiedPriorities) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Grievances by category</h2>
          {byCategory.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No grievances yet.</p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer>
                <BarChart data={byCategory} layout="vertical" margin={{ left: 40 }}>
                  <XAxis type="number" allowDecimals={false} fontSize={11} />
                  <YAxis type="category" dataKey="name" width={140} fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#2563A6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-civic-700">Grievances by status</h2>
          {byStatus.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No grievances yet.</p>
          ) : (
            <div className="mt-4 h-72">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byStatus} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                    {byStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-civic-700">Initiative status distribution</h2>
          {initByStatus.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No initiatives yet.</p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <BarChart data={initByStatus}>
                  <XAxis dataKey="name" fontSize={11} interval={0} angle={-20} height={60} textAnchor="end" />
                  <YAxis allowDecimals={false} fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#26966F" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="card mt-8 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-civic-700">Latest grievances</h2>
          <Link to="/panchayat/grievances" className="text-xs font-semibold text-civic-500 hover:underline">Manage all</Link>
        </div>
        {grievances.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">No grievances submitted yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr><th>ID</th><th>Title</th><th>Category</th><th>Status</th></tr>
              </thead>
              <tbody>
                {grievances.slice(0, 5).map((g) => (
                  <tr key={g.id}>
                    <td className="font-mono text-xs text-slate-500">{g.complaint_id}</td>
                    <td className="max-w-[240px] truncate font-medium text-slate-700">{g.title}</td>
                    <td className="text-slate-500">{g.category}</td>
                    <td><StatusBadge status={g.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
