import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { INITIATIVE_CATEGORIES, type Initiative, type SupportOffer } from '@/types';
import { formatDate } from '@/lib/format';

const SUPPORTABLE_STATUSES = ['Approved','Seeking NGO/CSR Support','Ready for Implementation','In Progress'];

export function NgoProjectsPage() {
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [village, setVillage] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let query = api.from('initiatives').select('*').in('status', SUPPORTABLE_STATUSES).order('created_at', { ascending: false });
      if (category) query = query.eq('category', category);
      if (village) query = query.ilike('village', `%${village}%`);
      const { data } = await query;
      if (!cancelled) {
        setInitiatives((data as Initiative[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [category, village]);

  const filtered = initiatives.filter((i) => !search || i.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PageHeader title="Explore Projects" subtitle="Panchayat-approved community initiatives open for NGO / CSR support." />

      <div className="mb-6 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search projects…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search projects" />
        </div>
        <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {INITIATIVE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input className="input w-44" placeholder="Filter by village" value={village} onChange={(e) => setVillage(e.target.value)} aria-label="Filter by village" />
      </div>

      {loading ? <Spinner label="Loading projects…" /> : filtered.length === 0 ? (
        <EmptyState title="No projects found" description="Try different filters, or check back later." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((i) => (
            <Link key={i.id} to={`/ngo/projects/${i.id}`} className="card group p-6 transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-leaf-50 px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">{i.category}</span>
                <StatusBadge status={i.status} />
              </div>
              <p className="mt-3 font-display text-lg font-semibold leading-snug text-slate-800 group-hover:text-civic-700">{i.title}</p>
              <p className="mt-2 line-clamp-2 text-sm text-slate-500">{i.description}</p>
              <p className="mt-3 text-xs text-slate-400">{i.village} · {formatDate(i.created_at)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function NgoInitiativeDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const [initiative, setInitiative] = useState<Initiative | null>(null);
  const [myOffer, setMyOffer] = useState<SupportOffer | null>(null);
  const [loading, setLoading] = useState(true);
  const [offerOpen, setOfferOpen] = useState(false);
  const [supportType, setSupportType] = useState<SupportOffer['support_type']>('financial');
  const [description, setDescription] = useState('');
  const [proposedContribution, setProposedContribution] = useState('');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    if (!id) return;
    const [{ data: init }, { data: offers }] = await Promise.all([
      api.from('initiatives').select('*').eq('id', id).maybeSingle(),
      profile
        ? api.from('support_offers').select('*').eq('initiative_id', id).eq('organisation_id', profile.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    setInitiative(init as Initiative | null);
    setMyOffer((offers as SupportOffer | null) ?? null);
    setLoading(false);
  }

  useEffect(() => { setLoading(true); load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id, profile?.id]);

  async function submitOffer() {
    if (!initiative || !profile) return;
    if (description.trim().length < 10 || proposedContribution.trim().length < 5 || contactPerson.trim().length < 3) {
      setActionError('Please fill the description, contribution and contact person fields.');
      return;
    }
    setBusy(true);
    setActionError(null);
    const { data, error } = await api
      .from('support_offers')
      .insert({
        initiative_id: initiative.id,
        organisation_id: profile.id,
        support_type: supportType,
        description,
        proposed_contribution: proposedContribution,
        estimated_value: estimatedValue || null,
        contact_person: contactPerson,
      })
      .select()
      .maybeSingle();
    setBusy(false);
    if (error) {
      setActionError(
        error.code === '42501'
          ? 'Your organisation account must be verified before submitting support offers.'
          : error.message
      );
      return;
    }
    setMyOffer(data as SupportOffer);
    setOfferOpen(false);
  }

  if (loading) return <Spinner label="Loading project…" />;
  if (!initiative) {
    return (
      <div>
        <Alert tone="error">Project not found or not open for support.</Alert>
        <Link to="/ngo/projects" className="btn-secondary mt-6">Back to Projects</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={initiative.title}
        subtitle={`${initiative.initiative_id} · ${initiative.category}`}
        action={<StatusBadge status={initiative.status} />}
      />

      {actionError && !offerOpen && <div className="mb-6"><Alert tone="error">{actionError}</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <h2 className="font-display text-lg font-bold text-civic-700">About this project</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{initiative.description}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 text-sm">
              <div><p className="text-xs text-slate-400">Problem</p><p className="text-slate-700">{initiative.problem_statement}</p></div>
              <div><p className="text-xs text-slate-400">Solution</p><p className="text-slate-700">{initiative.proposed_solution}</p></div>
              <div><p className="text-xs text-slate-400">Community benefits</p><p className="text-slate-700">{initiative.expected_benefits}</p></div>
              <div><p className="text-xs text-slate-400">Resources required</p><p className="text-slate-700">{initiative.resource_requirements}</p></div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="font-display text-base font-bold text-civic-700">Panchayat approval</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div><dt className="text-xs text-slate-400">Village</dt><dd className="text-slate-700">{initiative.village}{initiative.ward ? ` · ${initiative.ward}` : ''}</dd></div>
              <div><dt className="text-xs text-slate-400">Status</dt><dd><StatusBadge status={initiative.status} /></dd></div>
              <div><dt className="text-xs text-slate-400">Coordinator</dt><dd className="text-slate-700">{initiative.coordinator ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-400">Approved on</dt><dd className="text-slate-700">{formatDate(initiative.updated_at)}</dd></div>
            </dl>
          </div>

          {myOffer ? (
            <div className="card border-civic-100 bg-civic-50/50 p-6">
              <p className="font-semibold text-civic-700">Your support offer</p>
              <p className="mt-2 text-sm text-slate-600">{myOffer.description}</p>
              <div className="mt-3"><StatusBadge status={myOffer.status} /></div>
              {myOffer.review_remarks && <p className="mt-2 text-xs text-civic-700">Panchayat remarks: {myOffer.review_remarks}</p>}
            </div>
          ) : (
            <button onClick={() => { setOfferOpen(true); setActionError(null); }} className="btn-success w-full">
              Submit Support Offer
            </button>
          )}
        </div>
      </div>

      {offerOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOfferOpen(false)} aria-hidden />
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-civic-700">Support offer</h3>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="supportType" className="label">Support type</label>
                <select id="supportType" className="input" value={supportType} onChange={(e) => setSupportType(e.target.value as SupportOffer['support_type'])}>
                  <option value="financial">Financial support</option>
                  <option value="equipment">Equipment</option>
                  <option value="materials">Materials</option>
                  <option value="training">Training</option>
                  <option value="technical_expertise">Technical expertise</option>
                  <option value="volunteer_assistance">Volunteer assistance</option>
                  <option value="professional_services">Professional services</option>
                  <option value="other">Other resources</option>
                </select>
              </div>
              <div>
                <label htmlFor="offerDescription" className="label">Description</label>
                <textarea id="offerDescription" rows={3} className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="proposedContribution" className="label">Proposed contribution</label>
                  <input id="proposedContribution" className="input" value={proposedContribution} onChange={(e) => setProposedContribution(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="estimatedValue" className="label">Estimated value (optional)</label>
                  <input id="estimatedValue" className="input" value={estimatedValue} onChange={(e) => setEstimatedValue(e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="contactPerson" className="label">Contact person</label>
                <input id="contactPerson" className="input" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
              </div>
              {actionError && <Alert tone="error">{actionError}</Alert>}
              <div className="flex justify-end gap-3">
                <button onClick={() => setOfferOpen(false)} className="btn-ghost">Cancel</button>
                <button onClick={submitOffer} disabled={busy} className="btn-primary">{busy ? 'Submitting…' : 'Submit Offer'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
