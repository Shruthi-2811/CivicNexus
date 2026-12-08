import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Lightbulb, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api, apiDelete, apiGet, apiPost } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { INITIATIVE_CATEGORIES, type Initiative } from '@/types';
import { formatDate, formatDateTime } from '@/lib/format';
import { useLanguage } from '@/i18n/LanguageContext';

const VISIBLE_STATUSES = ['Approved','Seeking Community Participation','Seeking NGO/CSR Support','Ready for Implementation','In Progress','Awaiting Verification','Completed'];
const DELETABLE_PROPOSAL_STATUSES = new Set<Initiative['status']>(['Submitted', 'Pending Approval', 'Withdrawn']);

export default function BrowseInitiativesPage() {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [myInitiatives, setMyInitiatives] = useState<Initiative[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [village, setVillage] = useState('');
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Initiative | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<Initiative | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawalError, setWithdrawalError] = useState<string | null>(null);
  const [withdrawalSuccess, setWithdrawalSuccess] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Initiative | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadError(null);
      let publicQuery = api
        .from('initiatives')
        .select('*')
        .in('status', VISIBLE_STATUSES)
        .order('created_at', { ascending: false });
      if (category) publicQuery = publicQuery.eq('category', category);
      if (village) publicQuery = publicQuery.ilike('village', `%${village}%`);
      const [publicResult, mineResult] = await Promise.all([
        publicQuery,
        api.from('initiatives').select('*').eq('mine', true).order('created_at', { ascending: false }),
      ]);
      if (cancelled) return;
      if (publicResult.error || mineResult.error) {
        setLoadError(publicResult.error?.message ?? mineResult.error?.message ?? 'Unable to load initiatives.');
        setLoading(false);
        return;
      }
      const publicRecords = (publicResult.data as Initiative[]) ?? [];
      const mineRecords = (mineResult.data as Initiative[]) ?? [];
      setInitiatives(publicRecords.filter((initiative) => VISIBLE_STATUSES.includes(initiative.status)));
      setMyInitiatives(mineRecords.filter((initiative) => initiative.proposed_by === profile?.id));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [category, village, profile?.id]);

  async function viewProposal(initiative: Initiative) {
    setViewingId(initiative.id);
    setViewing(initiative);
    setViewLoading(true);
    setViewError(null);
    try {
      const result = await apiGet<{ initiative: Initiative }>(`/initiatives/${encodeURIComponent(initiative.id)}`);
      if (result.initiative.proposed_by !== profile?.id) {
        throw new Error(t('You can only view your own proposal details.'));
      }
      setViewing(result.initiative);
    } catch (error) {
      setViewError(error instanceof Error ? error.message : t('Unable to load proposal details.'));
    } finally {
      setViewLoading(false);
    }
  }

  async function withdrawProposal() {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    setWithdrawalError(null);
    try {
      const result = await apiPost<{ initiative: Initiative }>(
        `/initiatives/${encodeURIComponent(withdrawTarget.id)}/withdraw`,
      );
      setMyInitiatives((current) => current.map((initiative) => (
        initiative.id === result.initiative.id ? result.initiative : initiative
      )));
      setWithdrawTarget(null);
      setWithdrawalSuccess(true);
    } catch (error) {
      setWithdrawalError(error instanceof Error ? error.message : t('Unable to withdraw this proposal.'));
    } finally {
      setWithdrawing(false);
    }
  }

  async function deleteProposal() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await apiDelete<{ initiative: Initiative }>(
        `/initiatives/${encodeURIComponent(deleteTarget.id)}`,
      );
      if (!result.initiative.deleted) {
        throw new Error(t('Unable to delete this proposal.'));
      }
      setMyInitiatives((current) => current.filter((initiative) => initiative.id !== result.initiative.id));
      setDeleteTarget(null);
      setDeleteSuccess(true);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : t('Unable to delete this proposal.'));
    } finally {
      setDeleting(false);
    }
  }

  const filtered = initiatives.filter((i) => !search || i.title.toLowerCase().includes(search.toLowerCase()));
  const reviewReason = viewing?.rejection_reason
    || [...(viewing?.approval_history ?? [])].reverse().find((event) => (
      event.note && !['Pending Approval', 'Withdrawn'].includes(event.status)
    ))?.note;

  if (loading) return <Spinner label="Loading initiatives…" />;

  return (
    <div>
      <PageHeader
        title="Community Initiatives"
        subtitle="Development projects proposed by citizens, approved by the Panchayat."
        action={<Link to="/citizen/propose" className="btn-primary">Propose an Initiative</Link>}
      />

      {searchParams.get('proposed') === '1' && (
        <div className="mb-6">
          <Alert tone="success">Your initiative proposal was saved and sent to the Panchayat for review.</Alert>
        </div>
      )}
      {withdrawalSuccess && (
        <div className="mb-6">
          <Alert tone="success">{t('Your proposal has been withdrawn.')}</Alert>
        </div>
      )}
      {deleteSuccess && (
        <div className="mb-6">
          <Alert tone="success">{t('Proposal deleted from your account.')}</Alert>
        </div>
      )}
      {loadError && <div className="mb-6"><Alert tone="error">{loadError}</Alert></div>}

      <section className="mb-10">
        <div className="mb-4">
          <h2 className="font-display text-xl font-bold text-civic-700">My Initiatives</h2>
          <p className="mt-1 text-sm text-slate-500">Your proposals and their latest Panchayat review status.</p>
        </div>
        {myInitiatives.length === 0 ? (
          <EmptyState
            icon={<Lightbulb className="h-9 w-9" />}
            title="No proposals submitted yet"
            description="Proposals you submit will appear here with their review status."
            action={<Link to="/citizen/propose" className="btn-secondary">Propose an Initiative</Link>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {myInitiatives.map((initiative) => (
              <article key={initiative.id} className="card min-w-0 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-semibold text-slate-800">{initiative.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{initiative.initiative_id} · {initiative.category} · {initiative.village} · {formatDate(initiative.created_at)}</p>
                  </div>
                  <StatusBadge status={initiative.status} />
                </div>
                <p className="mt-3 line-clamp-3 text-sm text-slate-600">{initiative.description}</p>
                {initiative.rejection_reason && (
                  <p className="mt-3 break-words rounded-lg bg-berry-50 px-3 py-2 text-sm text-berry-600">
                    <strong>Review reason:</strong> {initiative.rejection_reason}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-secondary inline-flex items-center gap-2 text-sm"
                    onClick={() => viewProposal(initiative)}
                  >
                    <Eye className="h-4 w-4" />
                    {t('View')}
                  </button>
                  {initiative.status === 'Pending Approval' && (
                    <button
                      type="button"
                      className="btn-danger text-sm"
                      onClick={() => {
                        setWithdrawalError(null);
                        setWithdrawTarget(initiative);
                      }}
                    >
                      {t('Withdraw')}
                    </button>
                  )}
                  {!initiative.deleted && DELETABLE_PROPOSAL_STATUSES.has(initiative.status) && (
                    <button
                      type="button"
                      className="btn-danger-outline text-sm"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(initiative);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      {t('Delete')}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
      <h2 className="mb-4 font-display text-xl font-bold text-civic-700">Approved Community Initiatives</h2>
      <div className="mb-6 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search initiatives…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search initiatives" />
        </div>
        <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {INITIATIVE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input className="input w-44" placeholder="Filter by village" value={village} onChange={(e) => setVillage(e.target.value)} aria-label="Filter by village" />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="h-10 w-10" />}
          title="No initiatives found"
          description={initiatives.length === 0 ? 'No approved initiatives yet. Propose one and get your community involved!' : 'Try different search terms or filters.'}
          action={<Link to="/citizen/propose" className="btn-secondary">Propose an Initiative</Link>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((i) => (
            <Link key={i.id} to={`/citizen/initiatives/${i.id}`} className="card group p-6 transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-civic-50 px-2.5 py-0.5 text-[11px] font-semibold text-civic-600">{i.category}</span>
                <StatusBadge status={i.status} />
              </div>
              <p className="mt-3 font-display text-lg font-semibold leading-snug text-slate-800 group-hover:text-civic-700">{i.title}</p>
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">{i.description}</p>
              <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
                <span>{i.village}{i.ward ? ` · ${i.ward}` : ''}</span>
                <span>{formatDate(i.created_at)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      </section>

      <Modal
        open={viewingId !== null}
        onClose={() => {
          setViewingId(null);
          setViewing(null);
          setViewError(null);
        }}
        title={t('Proposal details')}
        footer={
          <button type="button" className="btn-secondary" onClick={() => {
            setViewingId(null);
            setViewing(null);
            setViewError(null);
          }}>
            {t('Close')}
          </button>
        }
      >
        {viewLoading ? (
          <Spinner label={t('Loading proposal details…')} />
        ) : viewError ? (
          <Alert tone="error">{viewError}</Alert>
        ) : viewing ? (
          <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-800">{viewing.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{viewing.category} · {viewing.village}{viewing.ward ? ` · ${viewing.ward}` : ''}</p>
              </div>
              <StatusBadge status={viewing.status} />
            </div>

            <dl className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">{t('Proposal ID')}</dt><dd className="mt-1 break-all font-mono text-slate-700">{viewing.initiative_id}</dd></div>
              <div><dt className="text-xs text-slate-500">{t('Submitted date')}</dt><dd className="mt-1 text-slate-700">{formatDateTime(viewing.created_at)}</dd></div>
              <div><dt className="text-xs text-slate-500">{t('Location')}</dt><dd className="mt-1 text-slate-700">{viewing.village}{viewing.ward ? ` · ${viewing.ward}` : ''}</dd></div>
              <div><dt className="text-xs text-slate-500">{t('Latest update date')}</dt><dd className="mt-1 text-slate-700">{formatDateTime(viewing.updated_at ?? viewing.created_at)}</dd></div>
              <div><dt className="text-xs text-slate-500">{t('Current status')}</dt><dd className="mt-1"><StatusBadge status={viewing.status} /></dd></div>
            </dl>

            <section>
              <h4 className="text-sm font-semibold text-slate-700">{t('Full description')}</h4>
              <p className="mt-1 break-words whitespace-pre-line text-sm leading-relaxed text-slate-600">{viewing.description}</p>
            </section>
            <section>
              <h4 className="text-sm font-semibold text-slate-700">{t('Problem statement')}</h4>
              <p className="mt-1 break-words whitespace-pre-line text-sm leading-relaxed text-slate-600">{viewing.problem_statement}</p>
            </section>
            <section>
              <h4 className="text-sm font-semibold text-slate-700">{t('Proposed solution')}</h4>
              <p className="mt-1 break-words whitespace-pre-line text-sm leading-relaxed text-slate-600">{viewing.proposed_solution}</p>
            </section>
            <section>
              <h4 className="text-sm font-semibold text-slate-700">{t('Expected community benefits')}</h4>
              <p className="mt-1 break-words whitespace-pre-line text-sm leading-relaxed text-slate-600">{viewing.expected_benefits}</p>
            </section>
            {viewing.panchayat_comments && (
              <section className="rounded-lg border border-civic-100 bg-civic-50 p-4">
                <h4 className="text-sm font-semibold text-civic-700">{t('Panchayat review comments')}</h4>
                <p className="mt-1 break-words whitespace-pre-line text-sm text-civic-700">{viewing.panchayat_comments}</p>
              </section>
            )}
            {reviewReason && (
              <section className="rounded-lg border border-sun-100 bg-sun-50 p-4">
                <h4 className="text-sm font-semibold text-slate-700">{t('Approval or rejection reason')}</h4>
                <p className="mt-1 break-words whitespace-pre-line text-sm text-slate-600">{reviewReason}</p>
              </section>
            )}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={withdrawTarget !== null}
        onClose={() => {
          if (!withdrawing) {
            setWithdrawTarget(null);
            setWithdrawalError(null);
          }
        }}
        title={t('Withdraw proposal')}
        footer={
          <>
            <button type="button" className="btn-secondary" disabled={withdrawing} onClick={() => {
              setWithdrawTarget(null);
              setWithdrawalError(null);
            }}>
              {t('Cancel')}
            </button>
            <button type="button" className="btn-danger" disabled={withdrawing} onClick={withdrawProposal}>
              {withdrawing ? t('Withdrawing…') : t('Confirm Withdrawal')}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">
          {t('Are you sure you want to withdraw this proposal? This action will remove it from the active proposal review process.')}
        </p>
        {withdrawalError && <div className="mt-4"><Alert tone="error">{withdrawalError}</Alert></div>}
      </Modal>

      <Modal
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        title={t('Delete Proposal?')}
        footer={
          <>
            <button type="button" className="btn-secondary" disabled={deleting} onClick={() => {
              setDeleteTarget(null);
              setDeleteError(null);
            }}>
              {t('Cancel')}
            </button>
            <button type="button" className="btn-danger" disabled={deleting} onClick={deleteProposal}>
              {deleting ? t('Deleting…') : t('Delete Proposal')}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">
          {t('Are you sure you want to delete this proposal? This action cannot be undone from your account.')}
        </p>
        {deleteError && <div className="mt-4"><Alert tone="error">{deleteError}</Alert></div>}
      </Modal>
    </div>
  );
}
