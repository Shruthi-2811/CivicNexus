import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HandHeart, Lightbulb, FileText, Search } from 'lucide-react';
import { StatCard } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/format';
import type { Initiative, SupportOffer } from '@/types';
import DashboardHero from '@/components/DashboardHero';
import ngoVolunteers from '@/assets/ngo-volunteers.svg';
import { useLanguage } from '@/i18n/LanguageContext';

const SUPPORTABLE_STATUSES = ['Approved','Seeking NGO/CSR Support','Ready for Implementation','In Progress'];

export default function NgoDashboard() {
  const { profile } = useAuth();
  const { t } = useLanguage();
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
  const reviewOffers = offers.filter((o) => ['Submitted', 'Under Review'].includes(o.status)).length;

  return (
    <div>
      <DashboardHero
        variant="ngo"
        eyebrow={t('NGO collaboration')}
        title={`${profile?.organisation_name ?? 'Organisation'} — Overview`}
        subtitle="Verified organisations can browse approved initiatives and submit support commitments."
        image={ngoVolunteers}
        imageAlt="Volunteers collaborating on a village tree-planting project"
        fallbackIcon={HandHeart}
        actions={(
          <>
            <Link to="/ngo/projects" className="btn bg-white text-civic-800 shadow-sm hover:bg-civic-50">
              <Search className="h-4 w-4" />{t('Explore Projects')}
            </Link>
            <Link to="/ngo/offers" className="btn border border-white/30 bg-white/10 text-white hover:bg-white/20">
              <HandHeart className="h-4 w-4" />{t('My Support Offers')}
            </Link>
          </>
        )}
      />

      {error && <div className="mb-6"><Alert tone="error">{error}</Alert></div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Approved Initiatives" value={initiatives.length} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Seeking Support" value={initiatives.filter((i) => i.status === 'Seeking NGO/CSR Support').length} tone="amber" icon={<Lightbulb className="h-5 w-5" />} />
        <StatCard label="Offers Submitted" value={offers.length} tone="blue" icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Offers Accepted" value={accepted} tone="violet" icon={<HandHeart className="h-5 w-5" />} />
        <StatCard label="Commitments Fulfilled" value={fulfilled} tone="teal" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Supported Activities" value={new Set(offers.map((o) => o.initiative_id)).size} tone="rose" icon={<Lightbulb className="h-5 w-5" />} />
      </div>

      <section className="card mt-6 p-5 sm:p-6" aria-labelledby="ngo-activity-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="ngo-activity-title" className="font-display text-lg font-bold text-civic-800">{t('Offer activity')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('Status of your support offers from current records.')}</p>
          </div>
          <Link to="/ngo/offers" className="text-sm font-semibold text-civic-600 hover:underline">{t('View all')}</Link>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {([
            { label: 'In review', value: reviewOffers, tone: 'bg-amber-50 text-amber-700', icon: <FileText className="h-4 w-4" /> },
            { label: 'Accepted', value: accepted, tone: 'bg-violet-50 text-violet-700', icon: <HandHeart className="h-4 w-4" /> },
            { label: 'Fulfilled', value: fulfilled, tone: 'bg-emerald-50 text-emerald-700', icon: <CheckCircle2 className="h-4 w-4" /> },
          ] as const).map((item) => (
            <div key={item.label} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.tone}`}>{item.icon}</span>
                {t(item.label)}
              </span>
              <span className="font-display text-xl font-extrabold text-civic-800">{item.value}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-8">
        <h2 className="font-display text-lg font-bold text-civic-700">Approved initiatives open for support</h2>
        {initiatives.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={<Lightbulb className="h-10 w-10" />} title="No approved initiatives yet" description="Projects appear here once a Panchayat approves them." />
          </div>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {initiatives.slice(0, 6).map((i) => (
              <Link key={i.id} to={`/ngo/projects/${i.id}`} className="card card-interactive group p-6">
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
