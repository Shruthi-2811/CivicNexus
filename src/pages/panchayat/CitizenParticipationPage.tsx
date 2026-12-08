import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { titleCase, formatDate } from '@/lib/format';
import type { Participation, Initiative } from '@/types';

type Row = Participation & { initiatives: Initiative | null };

export default function CitizenParticipationPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Row | null>(null);
  const [newStatus, setNewStatus] = useState<'pending' | 'accepted' | 'declined'>('pending');
  const [verifyDecision, setVerifyDecision] = useState<'none' | 'verified' | 'rejected'>('none');
  const [points, setPoints] = useState('25');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await api
        .from('participations')
        .select('*, initiatives(title, initiative_id, id)')
        .order('created_at', { ascending: false });
      if (!cancelled) {
        setRows((data as Row[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  async function save() {
    if (!selected || !profile) return;
    setBusy(true);
    setActionError(null);
    const patch: Partial<Participation> = { status: newStatus };
    if (verifyDecision !== 'none') {
      patch.verification_status = verifyDecision === 'verified' ? 'verified' : 'rejected';
      if (verifyDecision === 'verified') {
        const pts = Math.max(1, Math.min(500, Number(points) || 0));
        patch.points_awarded = pts;
        const { error: rewardError } = await api.from('reward_transactions').insert({
          citizen_id: selected.citizen_id,
          points: pts,
          reason: `Verified participation: ${selected.initiatives?.title ?? 'initiative'}`,
          related_item_id: selected.initiative_id,
          approved_by: profile.id,
        });
        if (rewardError) {
          setActionError(`Participation updated but points could not be awarded: ${rewardError.message}`);
          setBusy(false);
          return;
        }
        await api.from('notifications').insert({
          recipient_id: selected.citizen_id,
          title: 'Contribution verified',
          message: `Your participation was verified and ${pts} contribution points were awarded.`,
          notification_type: 'points_awarded',
        });
      }
    }
    const { error } = await api.from('participations').update(patch).eq('id', selected.id);
    setBusy(false);
    if (error) setActionError(error.message);
    else {
      setSelected(null);
      const { data } = await api
        .from('participations')
        .select('*, initiatives(title, initiative_id, id)')
        .order('created_at', { ascending: false });
      setRows((data as Row[]) ?? []);
    }
  }

  if (loading) return <Spinner label="Loading participation records…" />;

  return (
    <div>
      <PageHeader title="Citizen Participation" subtitle="Accept volunteer requests and verify completed contributions to award recognition points." />

      {rows.length === 0 ? (
        <EmptyState icon={<Users className="h-10 w-10" />} title="No participation records" description="When citizens join initiatives, their requests appear here." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr><th>Citizen</th><th>Initiative</th><th>Contribution</th><th>Status</th><th>Verification</th><th>Points</th><th></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="font-mono text-xs text-slate-500">{r.citizen_id.slice(0, 8)}…</td>
                  <td className="max-w-[200px] truncate font-medium text-slate-700">{r.initiatives?.title ?? '—'}</td>
                  <td className="max-w-[200px] truncate text-slate-500">{titleCase(r.contribution_type)} — {r.contribution_description}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td><StatusBadge status={r.verification_status} /></td>
                  <td className="font-semibold text-leaf-600">{r.points_awarded || '—'}</td>
                  <td>
                    <button
                      onClick={() => { setSelected(r); setNewStatus(r.status as typeof newStatus); setVerifyDecision('none'); setPoints('25'); setActionError(null); }}
                      className="text-sm font-semibold text-civic-500 hover:underline"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Manage participation"
        footer={
          <>
            <button onClick={() => setSelected(null)} className="btn-ghost">Cancel</button>
            <button onClick={save} disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save'}</button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{selected.contribution_description}</p>
            <p className="text-xs text-slate-400">Joined {formatDate(selected.created_at)}</p>
            <div>
              <label htmlFor="partStatus" className="label">Participation status</label>
              <select id="partStatus" className="input" value={newStatus} onChange={(e) => setNewStatus(e.target.value as typeof newStatus)}>
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="declined">Declined</option>
              </select>
            </div>
            <div>
              <label htmlFor="verifyDecision" className="label">Verification decision</label>
              <select id="verifyDecision" className="input" value={verifyDecision} onChange={(e) => setVerifyDecision(e.target.value as typeof verifyDecision)}>
                <option value="none">No change</option>
                <option value="verified">Verified — award points</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            {verifyDecision === 'verified' && (
              <div>
                <label htmlFor="points" className="label">Points to award (1–500)</label>
                <input id="points" type="number" min={1} max={500} className="input" value={points} onChange={(e) => setPoints(e.target.value)} />
                <p className="mt-1 text-xs text-slate-400">Points are recognition only — never money or access to benefits.</p>
              </div>
            )}
            {actionError && <Alert tone="error">{actionError}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
