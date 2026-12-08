import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, HandHeart, Lightbulb } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { formatDate, formatDateTime, titleCase } from '@/lib/format';
import type { Initiative, Participation } from '@/types';

export default function InitiativeDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [initiative, setInitiative] = useState<Initiative | null>(null);
  const [myParticipation, setMyParticipation] = useState<Participation | null>(null);
  const [loading, setLoading] = useState(true);
  const [joinOpen, setJoinOpen] = useState(false);
  const [contributionType, setContributionType] = useState<'volunteer_time' | 'skills' | 'materials' | 'equipment' | 'other'>('volunteer_time');
  const [contributionDescription, setContributionDescription] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(id: string) {
    const [{ data: init }, { data: part }] = await Promise.all([
      api.from('initiatives').select('*').eq('id', id).maybeSingle(),
      profile
        ? api.from('participations').select('*').eq('initiative_id', id).eq('citizen_id', profile.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    setInitiative(init as Initiative | null);
    setMyParticipation((part as Participation | null) ?? null);
    setLoading(false);
  }

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    load(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, profile?.id]);

  if (loading) return <Spinner label="Loading initiative…" />;
  if (!initiative) {
    return (
      <div>
        <Alert tone="error">Initiative not found, or it is not publicly visible.</Alert>
        <Link to="/citizen/initiatives" className="btn-secondary mt-6">Back to Initiatives</Link>
      </div>
    );
  }

  const canJoin =
    profile &&
    ['Seeking Community Participation', 'Ready for Implementation', 'In Progress'].includes(initiative.status) &&
    initiative.proposed_by !== profile.id &&
    !myParticipation;

  async function join() {
    if (!profile || !initiative) return;
    if (contributionDescription.trim().length < 10) {
      setActionError('Please describe your contribution in at least 10 characters.');
      return;
    }
    setBusy(true);
    setActionError(null);
    const { data, error } = await api
      .from('participations')
      .insert({
        initiative_id: initiative.id,
        citizen_id: profile.id,
        contribution_type: contributionType,
        contribution_description: contributionDescription,
      })
      .select()
      .maybeSingle();
    setBusy(false);
    if (error) {
      setActionError(error.code === '23505'
        ? 'You have already joined this initiative.'
        : error.message);
      return;
    }
    setMyParticipation(data as Participation);
    setJoinOpen(false);
    setContributionDescription('');
  }

  return (
    <div className="max-w-3xl">
      <button onClick={() => navigate(-1)} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-civic-600">
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <PageHeader
        title={initiative.title}
        subtitle={`${initiative.initiative_id} · ${initiative.category}`}
        action={<StatusBadge status={initiative.status} />}
      />

      {actionError && <div className="mb-6"><Alert tone="error">{actionError}</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-civic-700"><Lightbulb className="h-5 w-5 text-sun-500" />Problem statement</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{initiative.problem_statement}</p>
            <h2 className="mt-6 font-display text-lg font-bold text-civic-700">Proposed solution</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{initiative.proposed_solution}</p>
            <h2 className="mt-6 font-display text-lg font-bold text-civic-700">Detailed description</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{initiative.description}</p>
            <h2 className="mt-6 font-display text-lg font-bold text-civic-700">Expected benefits</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{initiative.expected_benefits}</p>
            {initiative.image_url && <img src={initiative.image_url} alt={initiative.title} className="mt-4 max-h-72 rounded-lg border border-slate-200 object-cover" />}
          </div>

          {initiative.implementation_updates.length > 0 && (
            <div className="card p-6">
              <h2 className="font-display text-lg font-bold text-civic-700">Implementation updates</h2>
              <ol className="mt-4 space-y-4">
                {initiative.implementation_updates.map((u, i) => (
                  <li key={i} className="relative pl-6">
                    <span className="absolute left-0 top-1 h-2.5 w-2.5 rounded-full bg-leaf-500" />
                    <p className="text-sm font-semibold text-slate-700">{u.note ?? u.status}</p>
                    <p className="text-xs text-slate-400">{formatDateTime(u.at)} · {u.by}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="font-display text-base font-bold text-civic-700">Details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ['Village', `${initiative.village}${initiative.ward ? ` · ${initiative.ward}` : ''}`],
                ['Beneficiaries', initiative.beneficiaries],
                ['Resources required', initiative.resource_requirements],
                ['Estimated budget', initiative.estimated_budget ?? '—'],
                ['Skills needed', initiative.required_skills ?? '—'],
                ['Timeline', initiative.expected_timeline],
                ['Proposed', formatDate(initiative.created_at)],
                ['Coordinator', initiative.coordinator ?? '—'],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-slate-400">{k}</dt>
                  <dd className="text-slate-700">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {myParticipation ? (
            <div className="card border-leaf-100 bg-leaf-50/50 p-6">
              <p className="flex items-center gap-2 font-semibold text-leaf-700"><HandHeart className="h-4 w-4" />You joined this initiative</p>
              <p className="mt-2 text-sm text-slate-600">{titleCase(myParticipation.contribution_type)} — {myParticipation.contribution_description}</p>
              <div className="mt-3 flex gap-2">
                <StatusBadge status={myParticipation.status} />
                <StatusBadge status={myParticipation.verification_status} />
              </div>
              {myParticipation.points_awarded > 0 && (
                <p className="mt-3 text-sm font-semibold text-leaf-700">+{myParticipation.points_awarded} contribution points</p>
              )}
            </div>
          ) : canJoin ? (
            <button onClick={() => setJoinOpen(true)} className="btn-success w-full">
              <HandHeart className="h-4 w-4" />
              Join this Initiative
            </button>
          ) : null}
        </div>
      </div>

      {joinOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setJoinOpen(false)} aria-hidden />
          <div className="relative w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-civic-700">Join initiative</h3>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="contributionType" className="label">How would you like to contribute?</label>
                <select id="contributionType" className="input" value={contributionType} onChange={(e) => setContributionType(e.target.value as typeof contributionType)}>
                  <option value="volunteer_time">Volunteer time</option>
                  <option value="skills">Professional / practical skills</option>
                  <option value="materials">Materials</option>
                  <option value="equipment">Equipment</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="contributionDescription" className="label">Describe your contribution</label>
                <textarea id="contributionDescription" rows={3} className="input" placeholder="e.g. I can help on weekends and have a tractor…" value={contributionDescription} onChange={(e) => setContributionDescription(e.target.value)} />
              </div>
              {actionError && <Alert tone="error">{actionError}</Alert>}
              <div className="flex justify-end gap-3">
                <button onClick={() => setJoinOpen(false)} className="btn-ghost">Cancel</button>
                <button onClick={join} disabled={busy} className="btn-primary">{busy ? 'Joining…' : 'Confirm'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

