import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HandHeart } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { EmptyState, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { titleCase, formatDate } from '@/lib/format';
import type { SupportOffer, Initiative } from '@/types';

type Row = SupportOffer & { initiatives: Initiative | null };

export default function MyOffersPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      const { data } = await api
        .from('support_offers')
        .select('*, initiatives(title, id, initiative_id)')
        .eq('organisation_id', profile.id)
        .order('created_at', { ascending: false });
      if (!cancelled) {
        setRows((data as Row[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profile]);

  async function withdraw(offer: Row) {
    setRows((prev) => prev.map((r) => (r.id === offer.id ? { ...r, status: 'Withdrawn' as const } : r)));
    await api.from('support_offers').update({ status: 'Withdrawn', updated_at: new Date().toISOString() }).eq('id', offer.id);
  }

  if (loading) return <Spinner label="Loading your offers…" />;

  return (
    <div>
      <PageHeader
        title="My Support Offers"
        subtitle="Track every commitment your organisation has made, from pledge to fulfilment."
        action={<Link to="/ngo/projects" className="btn-primary">Find More Projects</Link>}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<HandHeart className="h-10 w-10" />}
          title="No support offers yet"
          description="Browse approved community initiatives and pledge your organisation's support."
          action={<Link to="/ngo/projects" className="btn-secondary">Explore Projects</Link>}
        />
      ) : (
        <div className="space-y-4">
          {rows.map((r) => (
            <div key={r.id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold text-slate-800">
                    {r.initiatives ? <Link to={`/ngo/projects/${r.initiatives.id}`} className="hover:text-civic-700 hover:underline">{r.initiatives.title}</Link> : 'Initiative'}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {titleCase(r.support_type)} · Pledged {formatDate(r.created_at)}
                    {r.estimated_value ? ` · Est. value: ${r.estimated_value}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={r.status} />
                  {r.status === 'Submitted' && (
                    <button onClick={() => withdraw(r)} className="btn-danger text-xs">Withdraw</button>
                  )}
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{r.description}</p>
              <p className="mt-1 text-xs text-slate-500">Contribution: {r.proposed_contribution}</p>
              {r.review_remarks && <p className="mt-2 rounded-lg bg-civic-50 px-3 py-2 text-xs text-civic-700">Panchayat remarks: {r.review_remarks}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
