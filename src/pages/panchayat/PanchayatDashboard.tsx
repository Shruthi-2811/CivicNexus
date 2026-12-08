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
} from 'lucide-react';
import { PageHeader, StatCard } from '@/layouts/DashboardLayout';
import { Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import type { Grievance, Initiative, Participation, SupportOffer } from '@/types';

const COLORS = ['#123B63', '#2563A6', '#26966F', '#E9A23B', '#D9534F', '#8ab0d8', '#5488bd', '#1e7a59', '#c98424', '#b8403c', '#94a3b8'];

export default function PanchayatDashboard() {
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

  return (
    <div>
      <PageHeader title="Panchayat Overview" subtitle="All metrics are calculated from live database records." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <StatCard label="Total Grievances" value={grievances.length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Pending Grievances" value={pending} icon={<Clock className="h-5 w-5" />} />
        <StatCard label="In-Progress" value={inProgress} icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Resolved" value={resolved} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Initiatives Submitted" value={initiatives.length} icon={<Lightbulb className="h-5 w-5" />} />
        <StatCard label="Initiatives Approved" value={approved} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Initiatives Withdrawn" value={withdrawn} icon={<Archive className="h-5 w-5" />} />
        <StatCard label="Initiatives Completed" value={completed} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Active Participants" value={participations.length} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Support Offers Received" value={offers.length} icon={<HandHeart className="h-5 w-5" />} />
      </div>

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
