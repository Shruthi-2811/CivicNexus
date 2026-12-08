import { useEffect, useState } from 'react';
import { HandHeart } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import type { SupportOffer, Initiative } from '@/types';
import { formatDate, titleCase } from '@/lib/format';

type Row = SupportOffer & { initiatives: Initiative | null };

export default function SupportReviewPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Row | null>(null);
  const [newStatus, setNewStatus] = useState<SupportOffer['status']>('Under Review');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    const { data } = await api
      .from('support_offers')
      .select('*, initiatives(title, initiative_id)')
      .order('created_at', { ascending: false });
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function save() {
    if (!selected) return;
    setBusy(true);
    setActionError(null);
    const { data, error } = await api
      .from('support_offers')
      .update({ status: newStatus, review_remarks: remarks || selected.review_remarks, updated_at: new Date().toISOString() })
      .eq('id', selected.id)
      .select('*, initiatives(title, initiative_id)')
      .maybeSingle();
    setBusy(false);
    if (error) setActionError(error.message);
    else {
      await api.from('notifications').insert({
        recipient_id: selected.organisation_id,
        title: `Support offer ${newStatus.toLowerCase()}`,
        message: `Your support offer for "${selected.initiatives?.title ?? 'an initiative'}" is now ${newStatus}.${remarks ? ` Remarks: ${remarks}` : ''}`,
        notification_type: 'support_offer_status',
      });
      setRows((prev) => prev.map((r) => (r.id === selected.id ? (data as Row) : r)));
      setSelected(null);
    }
  }

  if (loading) return <Spinner label="Loading support offers…" />;

  return (
    <div>
      <PageHeader
        title="NGO / CSR Support Review"
        subtitle="Review support offers from verified organisations. NGOs can never change Panchayat decisions or move money — this portal records commitments only."
      />

      {rows.length === 0 ? (
        <EmptyState icon={<HandHeart className="h-10 w-10" />} title="No support offers yet" description="Offers from verified NGOs / CSR organisations will appear here for review." />
      ) : (
        <div className="space-y-4">
          {rows.map((r) => (
            <div key={r.id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold text-slate-800">{r.initiatives?.title ?? 'Initiative'}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {titleCase(r.support_type)} · Contact: {r.contact_person} · {formatDate(r.created_at)}
                    {r.estimated_value ? ` · Est. value: ${r.estimated_value}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={r.status} />
                  <button
                    onClick={() => { setSelected(r); setNewStatus(r.status); setRemarks(''); setActionError(null); }}
                    className="btn-primary text-xs"
                  >
                    Review
                  </button>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{r.description}</p>
              <p className="mt-1 text-xs text-slate-500">Proposed contribution: {r.proposed_contribution}</p>
              {r.review_remarks && <p className="mt-2 rounded-lg bg-civic-50 px-3 py-2 text-xs text-civic-700">Remarks: {r.review_remarks}</p>}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Review support offer"
        footer={
          <>
            <button onClick={() => setSelected(null)} className="btn-ghost">Cancel</button>
            <button onClick={save} disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save'}</button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{selected.description}</p>
            <div>
              <label htmlFor="offerStatus" className="label">Status</label>
              <select id="offerStatus" className="input" value={newStatus} onChange={(e) => setNewStatus(e.target.value as SupportOffer['status'])}>
                {['Submitted', 'Under Review', 'Accepted', 'Rejected', 'Fulfilled'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="offerRemarks" className="label">Remarks</label>
              <textarea id="offerRemarks" rows={3} className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </div>
            {actionError && <Alert tone="error">{actionError}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
