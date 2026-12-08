import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Search } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api, apiGet, apiPatch, apiPost } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { GRIEVANCE_CATEGORIES, GRIEVANCE_STATUSES, AI_DISCLAIMER, type Grievance } from '@/types';
import { formatDate } from '@/lib/format';

type ResolverRecommendation = {
  resolverId: string;
  resolverName: string;
  resolverType: string;
  matchScore: number;
  recommendationReason: string;
  currentWorkload: number;
  workloadCapacity: number;
};

export default function GrievanceManagementPage() {
  const { profile } = useAuth();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selected, setSelected] = useState<Grievance | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [department, setDepartment] = useState('');
  const [remarks, setRemarks] = useState('');
  const [resolutionDescription, setResolutionDescription] = useState('');
  const [resolutionEvidenceUrl, setResolutionEvidenceUrl] = useState('');
  const [recommendations, setRecommendations] = useState<ResolverRecommendation[]>([]);
  const [selectedResolverId, setSelectedResolverId] = useState('');
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    let query = api.from('grievances').select('*').order('priorityScore', { ascending: false });
    if (statusFilter) query = query.eq('status', statusFilter);
    if (categoryFilter) query = query.eq('category', categoryFilter);
    const { data } = await query;
    setGrievances((data as Grievance[]) ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [statusFilter, categoryFilter]);

  async function openDetail(g: Grievance) {
    setSelected(g);
    setNewStatus(g.status);
    setAssignedTo(g.assigned_to ?? '');
    setDepartment(g.department ?? '');
    setRemarks('');
    setResolutionDescription(g.resolution_description ?? '');
    setResolutionEvidenceUrl(g.resolution_evidence_url ?? '');
    setActionError(null);
    setSelectedResolverId('');
    setRecommendations([]);
    setRecommendationsLoading(true);
    try {
      const result = await apiGet<{ recommendations: ResolverRecommendation[] }>(
        `/resolvers/recommendations/${encodeURIComponent(g.id)}`,
      );
      setRecommendations(result.recommendations);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not load resolver recommendations.');
    } finally {
      setRecommendationsLoading(false);
    }
  }

  async function saveChanges() {
    if (!selected || !profile) return;
    if (newStatus === 'Awaiting Verification' && resolutionDescription.trim().length < 10) {
      setActionError('Add a completion description of at least 10 characters before requesting verification.');
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      if (selectedResolverId) {
        await apiPost('/resolvers/assign', {
          grievanceId: selected.id,
          resolverId: selectedResolverId,
          status: newStatus,
          note: remarks,
          resolutionDescription,
          resolutionEvidenceUrl,
        });
      } else {
        await apiPatch(`/grievances/${encodeURIComponent(selected.id)}/status`, {
          status: newStatus,
          assignedTo: assignedTo || null,
          assignedDepartment: department || null,
          note: remarks,
          resolutionDescription,
          resolutionEvidenceUrl,
        });
      }
      const result = await apiGet<{ grievance: Grievance }>(`/grievances/${encodeURIComponent(selected.id)}`);
      setGrievances((prev) => prev.map((g) => (g.id === selected.id ? result.grievance : g)));
      setSelected(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save grievance changes.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading grievances…" />;

  const filtered = grievances.filter(
    (g) =>
      !search ||
      g.title.toLowerCase().includes(search.toLowerCase()) ||
      g.complaint_id.toLowerCase().includes(search.toLowerCase()) ||
      g.village.toLowerCase().includes(search.toLowerCase())
  );
  const priorityFiltered = filtered.filter((g) => !priorityFilter || g.priorityLevel === priorityFilter);

  return (
    <div>
      <PageHeader title="Grievance Management" subtitle="Review, categorise, assign and update citizen grievances." />

      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search title, ID or village…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search grievances" />
        </div>
        <select className="input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {GRIEVANCE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {GRIEVANCE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input w-auto" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          {['Critical', 'High', 'Medium', 'Low'].map((priority) => <option key={priority} value={priority}>{priority}</option>)}
        </select>
      </div>

      {priorityFiltered.length === 0 ? (
        <EmptyState icon={<ClipboardList className="h-10 w-10" />} title="No grievances found" description={grievances.length === 0 ? 'Citizen submissions will appear here.' : 'Try different filters.'} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr><th>ID</th><th>Title</th><th>Village</th><th>Category</th><th>Priority</th><th>Status</th><th>Submitted</th><th></th></tr>
            </thead>
            <tbody>
              {priorityFiltered.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50/60">
                  <td className="font-mono text-xs text-slate-500">{g.complaint_id}</td>
                  <td className="max-w-[220px] truncate font-medium text-slate-700">{g.title}</td>
                  <td className="text-slate-500">{g.village}</td>
                  <td className="text-slate-500">{g.category}</td>
                  <td className="font-semibold text-slate-600">{g.priorityLevel ? `${g.priorityLevel} · ${g.priorityScore}/100` : g.priority_suggestion ?? '—'}</td>
                  <td><StatusBadge status={g.status} /></td>
                  <td className="text-slate-500">{formatDate(g.created_at)}</td>
                  <td><button onClick={() => openDetail(g)} className="text-sm font-semibold text-civic-500 hover:underline">Review</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Review ${selected.complaint_id}` : ''}
        footer={
          <>
            <button onClick={() => setSelected(null)} className="btn-ghost">Cancel</button>
            <button onClick={saveChanges} disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save Changes'}</button>
          </>
        }
      >
        {selected && (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <div>
              <p className="font-semibold text-slate-800">{selected.title}</p>
              <p className="mt-1 text-xs text-slate-400">
                {selected.village}{selected.ward ? ` · ${selected.ward}` : ''} · {selected.location} · {formatDate(selected.created_at)}
                {selected.latitude != null && ` · ${selected.latitude.toFixed(4)}, ${selected.longitude?.toFixed(4)}`}
              </p>
            </div>
            <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">{selected.description}</p>
            {selected.image_url && <img src={selected.image_url} alt="Evidence" className="max-h-48 rounded-lg border border-slate-200 object-cover" />}

            {selected.suggested_category && selected.suggested_category !== selected.category && (
              <Alert tone="info">
                Rule-based suggestion: category could be <strong>{selected.suggested_category}</strong>. {AI_DISCLAIMER}
              </Alert>
            )}
            <section className="rounded-lg border border-amber-200 bg-amber-50/60 p-4">
              <h3 className="font-semibold text-amber-900">Rule-based priority assessment</h3>
              <p className="mt-1 text-sm text-amber-800">{selected.priorityLevel ?? 'Not scored'} · {selected.priorityScore ?? '—'}/100</p>
              {selected.priorityReasons?.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-900">
                  {selected.priorityReasons.map((reason) => <li key={reason}>{reason}</li>)}
                </ul>
              ) : <p className="mt-2 text-xs text-amber-800">No individual factor reached the explanation threshold.</p>}
              <p className="mt-2 text-[11px] text-amber-800">{AI_DISCLAIMER}</p>
            </section>

            <section className="rounded-lg border border-civic-100 bg-civic-50/50 p-4">
              <h3 className="font-semibold text-civic-800">Resolver recommendations</h3>
              {recommendationsLoading ? <p className="mt-2 text-sm text-slate-500">Checking active resolver profiles…</p> : recommendations.length ? (
                <div className="mt-3 space-y-2">
                  <label className="flex cursor-pointer gap-3 rounded-md border border-slate-200 bg-white p-3">
                    <input type="radio" name="resolverRecommendation" checked={!selectedResolverId} onChange={() => setSelectedResolverId('')} />
                    <span className="text-xs text-slate-600"><strong className="text-slate-800">Manual assignment</strong><span className="block">Use the official and department fields below instead.</span></span>
                  </label>
                  {recommendations.map((item) => (
                    <label key={item.resolverId} className="flex cursor-pointer gap-3 rounded-md border border-slate-200 bg-white p-3">
                      <input type="radio" name="resolverRecommendation" checked={selectedResolverId === item.resolverId} onChange={() => { setSelectedResolverId(item.resolverId); setAssignedTo(item.resolverName); setDepartment(item.resolverType); }} />
                      <span className="text-xs text-slate-600">
                        <strong className="text-slate-800">{item.resolverName}</strong> · {item.resolverType} · match {item.matchScore}/100
                        <span className="block">{item.recommendationReason}</span>
                        <span className="block">Workload {item.currentWorkload}/{item.workloadCapacity}</span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : <p className="mt-2 text-sm text-slate-600">No suitable active, verified resolver profile found. Manual assignment is required.</p>}
              <p className="mt-2 text-[11px] text-slate-500">{AI_DISCLAIMER}</p>
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="newStatus" className="label">Status</label>
                <select id="newStatus" className="input" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                  {GRIEVANCE_STATUSES.filter((s) => s !== 'Resolved' || selected.status === 'Resolved').map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="assignedTo" className="label">Assign to (official)</label>
                <input id="assignedTo" className="input" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} placeholder="Official name" />
              </div>
            </div>
            <div>
              <label htmlFor="department" className="label">Department</label>
              <input id="department" className="input" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Water Department" />
            </div>
            <div>
              <label htmlFor="remarks" className="label">Official remarks {newStatus === 'Rejected' ? '(required for rejection)' : '(optional)'}</label>
              <textarea id="remarks" rows={3} className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </div>
            {newStatus === 'Awaiting Verification' && (
              <section className="space-y-3 rounded-lg border border-civic-100 bg-civic-50/50 p-4">
                <h3 className="font-semibold text-civic-800">Completion evidence</h3>
                <div>
                  <label htmlFor="resolutionDescription" className="label">What work was completed? (at least 10 characters)</label>
                  <textarea id="resolutionDescription" rows={3} className="input" value={resolutionDescription} onChange={(e) => setResolutionDescription(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="resolutionEvidenceUrl" className="label">Evidence link (optional)</label>
                  <input id="resolutionEvidenceUrl" type="url" className="input" value={resolutionEvidenceUrl} onChange={(e) => setResolutionEvidenceUrl(e.target.value)} placeholder="https://…" />
                </div>
                <p className="text-xs text-slate-500">The grievance remains open until an authorised official reviews this evidence.</p>
              </section>
            )}
            {actionError && <Alert tone="error">{actionError}</Alert>}
            <p className="text-[11px] text-slate-400">All status changes are appended to the grievance's permanent history — history is never rewritten.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
