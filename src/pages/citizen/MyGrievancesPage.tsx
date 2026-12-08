import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList, Search } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api, apiPost } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { GRIEVANCE_CATEGORIES, GRIEVANCE_STATUSES, type Grievance } from '@/types';
import { formatDate } from '@/lib/format';
import { useLanguage } from '@/i18n/LanguageContext';

export default function MyGrievancesPage() {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [withdrawTarget, setWithdrawTarget] = useState<Grievance | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawalError, setWithdrawalError] = useState<string | null>(null);
  const [withdrawalSuccess, setWithdrawalSuccess] = useState(false);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      let query = api
        .from('grievances')
        .select('*')
        .eq('citizen_id', profile.id)
        .order('created_at', { ascending: false });
      if (statusFilter) query = query.eq('status', statusFilter);
      if (categoryFilter) query = query.eq('category', categoryFilter);
      const { data } = await query;
      if (!cancelled) {
        setGrievances(((data as Grievance[]) ?? []).filter((g) => g.status !== 'Withdrawn'));
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profile, statusFilter, categoryFilter]);

  if (loading) return <Spinner label="Loading your grievances…" />;

  const filtered = grievances.filter(
    (g) =>
      !search ||
      g.title.toLowerCase().includes(search.toLowerCase()) ||
      g.complaint_id.toLowerCase().includes(search.toLowerCase())
  );

  function canWithdraw(grievance: Grievance) {
    return ['Submitted', 'Pending'].includes(grievance.status)
      && !grievance.assigned_to
      && !grievance.department
      && !grievance.assignedResolverId
      && !grievance.assignedDepartment;
  }

  async function withdrawGrievance() {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    setWithdrawalError(null);
    try {
      await apiPost(`/grievances/${encodeURIComponent(withdrawTarget.id)}/withdraw`);
      setGrievances((current) => current.filter((grievance) => grievance.id !== withdrawTarget.id));
      setWithdrawTarget(null);
      setWithdrawalSuccess(true);
    } catch (error) {
      setWithdrawalError(error instanceof Error ? error.message : t('Unable to withdraw this grievance.'));
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <div>
      <PageHeader title="My Grievances" subtitle="Track every issue you have reported, with its full status history." />

      {searchParams.get('submitted') && (
        <div className="mb-6">
          <Alert tone="success">
            Your grievance has been submitted. It now appears below with a unique complaint ID — the
            Panchayat has been notified.
          </Alert>
        </div>
      )}
      {withdrawalSuccess && (
        <div className="mb-6">
          <Alert tone="success">{t('This grievance has been withdrawn.')}</Alert>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by title or complaint ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search grievances"
          />
        </div>
        <select className="input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {GRIEVANCE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {GRIEVANCE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title={grievances.length === 0 ? 'No grievances yet' : 'No matches'}
          description={grievances.length === 0 ? 'When you report an issue it will appear here with live status tracking.' : 'Try adjusting your search or filters.'}
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Complaint ID</th>
                <th>Title</th>
                <th>Category</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>{t('Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50/60">
                  <td className="font-mono text-xs text-slate-500">{g.complaint_id}</td>
                  <td className="max-w-[260px] truncate font-medium text-slate-700">{g.title}</td>
                  <td className="text-slate-500">{g.category}</td>
                  <td><StatusBadge status={g.status} /></td>
                  <td className="text-slate-500">{formatDate(g.created_at)}</td>
                  <td className="whitespace-nowrap">
                    <Link to={`/citizen/grievances/${g.id}`} className="text-sm font-semibold text-civic-500 hover:underline">
                      {t('View')}
                    </Link>
                    {canWithdraw(g) && (
                      <button
                        type="button"
                        className="ml-3 text-sm font-semibold text-berry-600 hover:underline"
                        onClick={() => {
                          setWithdrawalError(null);
                          setWithdrawTarget(g);
                        }}
                        aria-label={t('Withdraw grievance')}
                      >
                        {t('Withdraw')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal
        open={withdrawTarget !== null}
        onClose={() => {
          if (!withdrawing) {
            setWithdrawTarget(null);
            setWithdrawalError(null);
          }
        }}
        title={t('Withdraw grievance')}
        footer={
          <>
            <button type="button" className="btn-secondary" disabled={withdrawing} onClick={() => setWithdrawTarget(null)}>
              {t('Cancel')}
            </button>
            <button type="button" className="btn-danger" disabled={withdrawing} onClick={withdrawGrievance}>
              {withdrawing ? t('Withdrawing…') : t('Withdraw')}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">{t('Withdraw this grievance? This action cannot be undone.')}</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">{t('Withdrawn grievances are removed from active lists; their history is retained for audit.')}</p>
        {withdrawalError && <div className="mt-4"><Alert tone="error">{withdrawalError}</Alert></div>}
      </Modal>
    </div>
  );
}
