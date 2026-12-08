import { useEffect, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api, apiPatch } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import type { Initiative } from '@/types';
import { formatDate, formatDateTime } from '@/lib/format';
import { useLanguage } from '@/i18n/LanguageContext';

const REVIEW_STATUSES = ['Pending Approval', 'Submitted', 'Under Panchayat Review'];

export default function InitiativeReviewPage() {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [participants, setParticipants] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Initiative | null>(null);
  const [decision, setDecision] = useState<'approve' | 'reject' | 'hold' | 'comment' | 'implementation'>('approve');
  const [reason, setReason] = useState('');
  const [coordinator, setCoordinator] = useState('');
  const [implementationStatus, setImplementationStatus] = useState<Initiative['status']>('Submitted');
  const [completionDescription, setCompletionDescription] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    const [{ data: inits }, { data: parts }] = await Promise.all([
      api.from('initiatives').select('*').eq('includeDeleted', true).order('created_at', { ascending: false }),
      api.from('participations').select('initiative_id'),
    ]);
    setInitiatives((inits as Initiative[]) ?? []);
    const counts: Record<string, number> = {};
    for (const p of (parts as { initiative_id: string }[]) ?? []) {
      counts[p.initiative_id] = (counts[p.initiative_id] ?? 0) + 1;
    }
    setParticipants(counts);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function submitDecision() {
    if (!selected || !profile) return;
    if (decision === 'reject' && reason.trim().length < 10) {
      setActionError('A rejection reason of at least 10 characters is required.');
      return;
    }
    setBusy(true);
    setActionError(null);
    let newStatus: Initiative['status'] = selected.status;
    if (decision === 'approve') {
      newStatus = 'Seeking Community Participation';
    } else if (decision === 'reject') {
      newStatus = 'Rejected';
    } else if (decision === 'hold') {
      newStatus = 'On Hold';
    } else if (decision === 'implementation') {
      newStatus = implementationStatus;
      if (newStatus === 'Awaiting Verification' && completionDescription.trim().length < 10) {
        setActionError('Add a completion description of at least 10 characters before requesting verification.');
        setBusy(false);
        return;
      }
    }
    try {
      const result = await apiPatch<{ initiative: Initiative }>(`/initiatives/${encodeURIComponent(selected.id)}/status`, {
        status: newStatus,
        comments: reason,
        rejectionReason: decision === 'reject' ? reason : undefined,
        coordinator: coordinator || null,
        completionDescription,
        evidenceUrl,
      });
      setInitiatives((prev) => prev.map((i) => (i.id === selected.id ? result.initiative : i)));
      setSelected(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save initiative decision.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading initiatives…" />;

  const reviewQueue = initiatives.filter((i) => !i.deleted && REVIEW_STATUSES.includes(i.status));
  const history = initiatives.filter((i) => i.deleted || !REVIEW_STATUSES.includes(i.status));
  const renderInitiative = (i: Initiative) => (
    <div key={i.id} className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold text-slate-800">{i.title}</p>
          <p className="mt-1 text-xs text-slate-400">
            {i.initiative_id} · {i.category} · {i.village} · {participants[i.id] ?? 0} interested · {formatDate(i.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={i.deleted ? t('Deleted') : i.status} />
          {!i.deleted && !['Rejected', 'Completed', 'Withdrawn'].includes(i.status) && (
            <button
              onClick={() => {
                setSelected(i);
                setDecision(REVIEW_STATUSES.includes(i.status) ? 'approve' : 'implementation');
                setReason('');
                setCoordinator(i.coordinator ?? '');
                setImplementationStatus(i.status);
                setCompletionDescription(i.completion_description ?? '');
                setEvidenceUrl(i.completion_evidence_url ?? '');
                setActionError(null);
              }}
              className="btn-primary text-xs"
            >
              {REVIEW_STATUSES.includes(i.status) ? 'Review' : 'Manage'}
            </button>
          )}
        </div>
      </div>
      {i.deleted_at && <p className="mt-3 text-xs text-slate-500">{t('Deleted from citizen account on')} {formatDateTime(i.deleted_at)}.</p>}
      {i.withdrawn_at && <p className="mt-3 text-xs text-slate-500">Withdrawn on {formatDateTime(i.withdrawn_at)}.</p>}
      {i.rejection_reason && <p className="mt-3 rounded-lg bg-berry-50 px-3 py-2 text-xs text-berry-600">Rejected: {i.rejection_reason}</p>}
      {i.panchayat_comments && <p className="mt-3 rounded-lg bg-civic-50 px-3 py-2 text-xs text-civic-700">Comments: {i.panchayat_comments}</p>}
    </div>
  );

  return (
    <div>
      <PageHeader title="Initiative Review" subtitle="Assess citizen proposals and approve, reject, hold or comment on them." />

      {initiatives.length === 0 ? (
        <EmptyState icon={<Lightbulb className="h-10 w-10" />} title="No initiatives yet" description="Citizen proposals will appear here for review." />
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-4 font-display text-lg font-bold text-civic-700">Active approval queue</h2>
            {reviewQueue.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No proposals are awaiting review.</p>
            ) : (
              <div className="space-y-4">{reviewQueue.map(renderInitiative)}</div>
            )}
          </section>
          {history.length > 0 && (
            <section>
              <h2 className="mb-4 font-display text-lg font-bold text-civic-700">Initiative history</h2>
              <div className="space-y-4">{history.map(renderInitiative)}</div>
            </section>
          )}
        </div>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Review: ${selected.title}` : ''}
        footer={
          <>
            <button onClick={() => setSelected(null)} className="btn-ghost">Cancel</button>
            <button onClick={submitDecision} disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Record Decision'}</button>
          </>
        }
      >
        {selected && (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <div>
              <p className="text-sm font-semibold text-slate-700">Problem statement</p>
              <p className="mt-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{selected.problem_statement}</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">Proposed solution</p>
              <p className="mt-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{selected.proposed_solution}</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">Resources & feasibility</p>
              <p className="mt-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                Resources: {selected.resource_requirements}<br />
                Budget: {selected.estimated_budget ?? '—'}<br />
                Timeline: {selected.expected_timeline}<br />
                Beneficiaries: {selected.beneficiaries}<br />
                Skills needed: {selected.required_skills ?? '—'}
              </p>
            </div>
            {selected.image_url && <img src={selected.image_url} alt="Proposal" className="max-h-48 rounded-lg border border-slate-200 object-cover" />}

            <div>
              <label htmlFor="coordinator" className="label">Assign coordinator</label>
              <input id="coordinator" className="input" value={coordinator} onChange={(e) => setCoordinator(e.target.value)} placeholder="Responsible official" />
            </div>

            {REVIEW_STATUSES.includes(selected.status) && <div>
              <span className="label">Decision</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {([
                  { value: 'approve', label: 'Approve' },
                  { value: 'reject', label: 'Reject' },
                  { value: 'hold', label: 'Put on Hold' },
                  { value: 'comment', label: 'Request Modification' },
                ] as const).map((opt) => (
                  <label key={opt.value} className={`flex cursor-pointer items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-semibold ${decision === opt.value ? 'border-civic-500 bg-civic-50 text-civic-700' : 'border-slate-200 text-slate-500'}`}>
                    <input type="radio" className="sr-only" checked={decision === opt.value} onChange={() => setDecision(opt.value)} />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>}

            {!REVIEW_STATUSES.includes(selected.status) && (
              <div>
                <label htmlFor="implementationStatus" className="label">Implementation status</label>
                <select id="implementationStatus" className="input" value={implementationStatus} onChange={(event) => {
                  setImplementationStatus(event.target.value as Initiative['status']);
                  setDecision('implementation');
                }}>
                  {['Approved', 'Seeking Community Participation', 'Seeking NGO/CSR Support', 'Ready for Implementation', 'In Progress', 'Awaiting Verification', 'On Hold'].map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
            )}

            {decision === 'implementation' && implementationStatus === 'Awaiting Verification' && (
              <section className="space-y-3 rounded-lg border border-civic-100 bg-civic-50/50 p-4">
                <h3 className="font-semibold text-civic-800">Completion evidence</h3>
                <div>
                  <label htmlFor="completionDescription" className="label">Describe completed work (at least 10 characters)</label>
                  <textarea id="completionDescription" rows={3} className="input" value={completionDescription} onChange={(event) => setCompletionDescription(event.target.value)} />
                </div>
                <div>
                  <label htmlFor="evidenceUrl" className="label">Evidence link (optional)</label>
                  <input id="evidenceUrl" type="url" className="input" value={evidenceUrl} onChange={(event) => setEvidenceUrl(event.target.value)} placeholder="https://…" />
                </div>
              </section>
            )}

            {(REVIEW_STATUSES.includes(selected.status) || decision !== 'implementation') && <div>
              <label htmlFor="reason" className="label">{decision === 'reject' ? 'Rejection reason (required)' : decision === 'comment' ? 'Requested modifications' : 'Remarks (optional)'}</label>
              <textarea id="reason" rows={3} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>}

            {actionError && <Alert tone="error">{actionError}</Alert>}
            <p className="text-[11px] text-slate-400">
              Last decision: {selected.approval_history.length > 0 ? formatDateTime(selected.approval_history[selected.approval_history.length - 1].at) : '—'}.
              Full decision history is preserved and never overwritten.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
