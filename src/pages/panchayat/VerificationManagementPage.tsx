import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api, apiPatch } from '@/services/api';
import { formatDateTime } from '@/lib/format';
import type { Grievance, Initiative, Verification } from '@/types';

type Row = Verification & { grievance?: Grievance | null; initiative?: Initiative | null };

export default function VerificationManagementPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Row | null>(null);
  const [decision, setDecision] = useState<'verified' | 'rejected'>('verified');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [v, g, i] = await Promise.all([
        api.from('verifications').select('*').order('created_at', { ascending: false }),
        api.from('grievances').select('*'),
        api.from('initiatives').select('*'),
      ]);
      if (cancelled) return;
      const vs = (v.data as Verification[]) ?? [];
      const gs = (g.data as Grievance[]) ?? [];
      const is = (i.data as Initiative[]) ?? [];
      setGrievances(gs);
      setInitiatives(is);
      setRows(
        vs.map((row) => ({
          ...row,
          grievance: row.item_type === 'grievance' ? gs.find((x) => x.id === row.item_id) ?? null : null,
          initiative: row.item_type === 'initiative' ? is.find((x) => x.id === row.item_id) ?? null : null,
        }))
      );
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  async function recordDecision() {
    if (!selected) return;
    if (decision === 'rejected' && remarks.trim().length < 10) {
      setActionError('Rejected evidence requires a reason of at least 10 characters.');
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await apiPatch(`/verifications/${encodeURIComponent(selected.id)}/decision`, { decision, remarks });
      setSelected(null);
      const [v, g, i] = await Promise.all([
        api.from('verifications').select('*').order('created_at', { ascending: false }),
        api.from('grievances').select('*'),
        api.from('initiatives').select('*'),
      ]);
      const vs = (v.data as Verification[]) ?? [];
      const gs = (g.data as Grievance[]) ?? [];
      const is = (i.data as Initiative[]) ?? [];
      setGrievances(gs);
      setInitiatives(is);
      setRows(vs.map((row) => ({
        ...row,
        grievance: row.item_type === 'grievance' ? gs.find((x) => x.id === row.item_id) ?? null : null,
        initiative: row.item_type === 'initiative' ? is.find((x) => x.id === row.item_id) ?? null : null,
      })));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save verification decision.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading verification queue…" />;

  return (
    <div>
      <PageHeader
        title="Verification Management"
        subtitle="Only authorised verifiers can mark work verified. The person submitting evidence is not automatically the verifier."
      />

      {rows.length === 0 ? (
        <EmptyState icon={<ShieldCheck className="h-10 w-10" />} title="Verification queue is empty" description="When completion evidence is submitted for a grievance or initiative, it appears here." />
      ) : (
        <div className="space-y-4">
          {rows.map((r) => (
            <div key={r.id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold text-slate-800">
                    {r.grievance?.title ?? r.initiative?.title ?? `${r.item_type} record`}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {r.item_type === 'grievance' ? 'Grievance' : 'Initiative'} · Submitted {formatDateTime(r.created_at)}
                    {r.verified_by ? ` · Verified by ${r.verified_by.slice(0, 8)}…` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={r.decision} />
                  {r.decision === 'pending' && (
                    <button onClick={() => { setSelected(r); setDecision('verified'); setRemarks(''); setActionError(null); }} className="btn-primary text-xs">
                      Verify
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{r.description}</p>
              {r.evidence_url && <img src={r.evidence_url} alt="Completion evidence" className="mt-3 max-h-48 rounded-lg border border-slate-200 object-cover" />}
              {r.remarks && <p className="mt-2 rounded-lg bg-civic-50 px-3 py-2 text-xs text-civic-700">Verifier remarks: {r.remarks}</p>}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Record verification decision"
        footer={
          <>
            <button onClick={() => setSelected(null)} className="btn-ghost">Cancel</button>
            <button onClick={recordDecision} disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Record Decision'}</button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{selected.description}</p>
            <div>
              <span className="label">Decision</span>
              <div className="flex gap-3">
                <label className="flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium hover:border-leaf-500">
                  <input type="radio" checked={decision === 'verified'} onChange={() => setDecision('verified')} className="mr-2 accent-leaf-500" />
                  Verified
                </label>
                <label className="flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium hover:border-berry-500">
                  <input type="radio" checked={decision === 'rejected'} onChange={() => setDecision('rejected')} className="mr-2 accent-berry-500" />
                  Rejected
                </label>
              </div>
            </div>
            <div>
              <label htmlFor="verifyRemarks" className="label">{decision === 'rejected' ? 'Reason (required)' : 'Remarks (optional)'}</label>
              <textarea id="verifyRemarks" rows={3} className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </div>
            {actionError && <Alert tone="error">{actionError}</Alert>}
            <p className="text-[11px] text-slate-400">Your decision and remarks are permanently recorded and visible to the submitter.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
