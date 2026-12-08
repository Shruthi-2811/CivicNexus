import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HandHeart, Lightbulb, FileText, Search } from 'lucide-react';
import { PageHeader, StatCard } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/format';
import type { Initiative, SupportOffer } from '@/types';

const SUPPORTABLE_STATUSES = ['Approved','Seeking NGO/CSR Support','Ready for Implementation','In Progress'];

export default function NgoDashboard() {
  const { profile } = useAuth();
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [offers, setOffers] = useState<SupportOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      const [i, o] = await Promise.all([
        api.from('initiatives').select('*').in('status', SUPPORTABLE_STATUSES).order('created_at', { ascending: false }),
        api.from('support_offers').select('*').eq('organisation_id', profile.id),
      ]);
      if (cancelled) return;
      if (i.error) setError(i.error.message);
      setInitiatives((i.data as Initiative[]) ?? []);
      setOffers((o.data as SupportOffer[]) ?? []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [profile]);

  if (loading) return <Spinner label="Loading overview…" />;

  const accepted = offers.filter((o) => ['Accepted', 'Fulfilled'].includes(o.status)).length;
  const fulfilled = offers.filter((o) => o.status === 'Fulfilled').length;

  return (
    <div>
      <PageHeader
        title={`${profile?.organisation_name ?? 'Organisation'} — Overview`}
        subtitle="Verified organisations can browse approved initiatives and submit support commitments."
        action={<Link to="/ngo/projects" className="btn-primary"><Search className="h-4 w-4" />Explore Projects</Link>}
      />

      {error && <div className="mb-6"><Alert tone="error">{error}</Alert></div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Approved Initiatives" value={initiatives.length} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Seeking Support" value={initiatives.filter((i) => i.status === 'Seeking NGO/CSR Support').length} icon={<Lightbulb className="h-5 w-5" />} />
        <StatCard label="Offers Submitted" value={offers.length} icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Offers Accepted" value={accepted} icon={<HandHeart className="h-5 w-5" />} />
        <StatCard label="Commitments Fulfilled" value={fulfilled} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Supported Activities" value={new Set(offers.map((o) => o.initiative_id)).size} icon={<Lightbulb className="h-5 w-5" />} />
      </div>

      <div className="mt-8">
        <h2 className="font-display text-lg font-bold text-civic-700">Approved initiatives open for support</h2>
        {initiatives.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={<Lightbulb className="h-10 w-10" />} title="No approved initiatives yet" description="Projects appear here once a Panchayat approves them." />
          </div>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {initiatives.slice(0, 6).map((i) => (
              <Link key={i.id} to={`/ngo/projects/${i.id}`} className="card group p-6 transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-leaf-50 px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">{i.category}</span>
                  <StatusBadge status={i.status} />
                </div>
                <p className="mt-3 font-display text-lg font-semibold leading-snug text-slate-800 group-hover:text-civic-700">{i.title}</p>
                <p className="mt-2 line-clamp-2 text-sm text-slate-500">{i.description}</p>
                <p className="mt-3 text-xs text-slate-400">{i.village} · approved {formatDate(i.updated_at)}</p>
              </Link>
            ))}
          </div>
        )}
      </div>

      <p className="mt-10 rounded-lg border border-civic-100 bg-civic-50/60 p-4 text-xs leading-relaxed text-civic-700">
        NGO and CSR participation supplements, and never replaces, statutory government responsibilities.
        Support commitments are recorded transparently; no payment gateway exists and funds are not transferred
        through this platform.
      </p>
    </div>
  );
}
