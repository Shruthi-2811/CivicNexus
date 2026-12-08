import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MapPin, MessageSquare, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, Modal, Spinner, StatusBadge } from '@/components/ui';
import { api, apiPatch, apiPost } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import type { Grievance, StatusEvent } from '@/types';
import { formatDateTime } from '@/lib/format';

export default function GrievanceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [grievance, setGrievance] = useState<Grievance | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState<'satisfied' | 'not_satisfied'>('satisfied');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile || !id) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await api.from('grievances').select('*').eq('id', id).maybeSingle();
      if (cancelled) return;
      if (error || !data) setNotFound(true);
      else setGrievance(data as Grievance);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [profile, id]);

  if (loading) return <Spinner label="Loading grievance…" />;
  if (notFound || !grievance) {
    return (
      <div>
        <Alert tone="error">Grievance not found, or you don&apos;t have permission to view it.</Alert>
        <Link to="/citizen/grievances" className="btn-secondary mt-6">Back to My Grievances</Link>
      </div>
    );
  }

  const history: StatusEvent[] = Array.isArray(grievance.status_history) ? grievance.status_history : [];
  const canGiveFeedback = grievance.status === 'Resolved' && !grievance.feedback_rating;
  const canReopen = grievance.status === 'Resolved' && grievance.feedback_rating === 'not_satisfied';

  async function submitFeedback() {
    if (!grievance) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiPatch(`/grievances/${encodeURIComponent(grievance.id)}/feedback`, {
        rating: feedbackRating,
        comment: feedbackComment || null,
      });
      setFeedbackOpen(false);
      setGrievance({ ...grievance, feedback_rating: feedbackRating, feedback_comment: feedbackComment || null });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to submit feedback.');
    } finally {
      setBusy(false);
    }
  }

  async function submitReopen() {
    if (!grievance || !profile) return;
    if (reopenReason.trim().length < 10) {
      setActionError('Please give a reason of at least 10 characters.');
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(`/grievances/${encodeURIComponent(grievance.id)}/reopen`, { reason: reopenReason });
      setReopenOpen(false);
      const newHistory = [...history, { status: 'Reopened', at: new Date().toISOString(), by: profile.full_name, note: reopenReason }];
      setGrievance({ ...grievance, status: 'Reopened', status_history: newHistory });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to request reopening.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <button onClick={() => navigate(-1)} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-civic-600">
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <PageHeader
        title={grievance.title}
        subtitle={`${grievance.complaint_id} · ${grievance.category}`}
        action={<StatusBadge status={grievance.status} />}
      />

      {actionError && <div className="mb-6"><Alert tone="error">{actionError}</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <h2 className="font-display text-lg font-bold text-civic-700">Description</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{grievance.description}</p>
            {grievance.image_url && (
              <img
                src={grievance.image_url}
                alt={`Evidence for ${grievance.complaint_id}`}
                className="mt-4 max-h-72 rounded-lg border border-slate-200 object-cover"
              />
            )}
          </div>

          {grievance.priorityLevel && grievance.priorityScore != null && (
            <div className="card p-6">
              <h2 className="font-display text-lg font-bold text-civic-700">Priority assessment</h2>
              <p className="mt-2 text-sm text-slate-600">
                Current rule-based assessment: <strong>{grievance.priorityLevel}</strong> ({grievance.priorityScore}/100).
              </p>
              {grievance.priorityReasons?.length ? (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
                  {grievance.priorityReasons.map((reason) => <li key={reason}>{reason}</li>)}
                </ul>
              ) : <p className="mt-2 text-sm text-slate-500">No individual scoring factor requires an explanation.</p>}
              <p className="mt-3 text-xs text-slate-400">This is an advisory rule-based score. Panchayat officials review and determine service priority.</p>
            </div>
          )}

          <div className="card p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-civic-700">
              <RefreshCw className="h-5 w-5 text-civic-500" />
              Status history
            </h2>
            <ol className="relative mt-5 space-y-0 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-0.5 before:bg-slate-100">
              {history.map((h, i) => (
                <li key={i} className="relative pb-5 pl-7 last:pb-0">
                  <span className={`absolute left-0 top-1 h-3 w-3 rounded-full ring-4 ring-white ${i === history.length - 1 ? 'bg-leaf-500' : 'bg-civic-300'}`} />
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-700">{h.status}</p>
                    <span className="text-xs text-slate-400">{formatDateTime(h.at)}</span>
                  </div>
                  {h.note && <p className="mt-0.5 text-xs text-slate-500">{h.note}</p>}
                  <p className="text-xs text-slate-400">by {h.by}</p>
                </li>
              ))}
            </ol>
          </div>

          {grievance.official_remarks && (
            <div className="card p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-civic-700">
                <MessageSquare className="h-5 w-5" />
                Official remarks
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{grievance.official_remarks}</p>
            </div>
          )}

          {grievance.resolution_description && (
            <div className="card p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-civic-700">
                <CheckCircle2 className="h-5 w-5 text-leaf-500" />
                Resolution
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{grievance.resolution_description}</p>
              {grievance.resolution_evidence_url && (
                <img src={grievance.resolution_evidence_url} alt="Resolution evidence" className="mt-4 max-h-72 rounded-lg border border-slate-200 object-cover" />
              )}
            </div>
          )}

          {grievance.feedback_rating && (
            <div className="card p-6">
              <h2 className="font-display text-lg font-bold text-civic-700">Your feedback</h2>
              <p className="mt-3 text-sm">
                <span className={grievance.feedback_rating === 'satisfied' ? 'font-semibold text-leaf-600' : 'font-semibold text-berry-500'}>
                  {grievance.feedback_rating === 'satisfied' ? 'You were satisfied with the resolution' : 'You were not satisfied'}
                </span>
                {grievance.feedback_comment && <span className="text-slate-600"> — “{grievance.feedback_comment}”</span>}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="font-display text-base font-bold text-civic-700">Details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Location</dt>
                <dd className="flex items-start gap-1.5 text-slate-700"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-400" />{grievance.location}, {grievance.village}{grievance.ward ? ` · ${grievance.ward}` : ''}</dd>
              </div>
              {grievance.latitude != null && (
                <div>
                  <dt className="text-xs text-slate-400">Coordinates</dt>
                  <dd className="text-slate-700">{grievance.latitude.toFixed(5)}, {grievance.longitude?.toFixed(5)}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-slate-400">Submitted</dt>
                <dd className="text-slate-700">{formatDateTime(grievance.created_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Last updated</dt>
                <dd className="text-slate-700">{formatDateTime(grievance.updated_at)}</dd>
              </div>
              {grievance.assigned_to && (
                <div>
                  <dt className="text-xs text-slate-400">Assigned to</dt>
                  <dd className="text-slate-700">{grievance.assigned_to}{grievance.department ? ` · ${grievance.department}` : ''}</dd>
                </div>
              )}
              {grievance.is_anonymous && (
                <div>
                  <dt className="text-xs text-slate-400">Reporting as</dt>
                  <dd className="text-slate-700">Anonymous</dd>
                </div>
              )}
            </dl>
          </div>

          {canGiveFeedback && (
            <button onClick={() => setFeedbackOpen(true)} className="btn-success w-full">
              <MessageSquare className="h-4 w-4" />
              Give Feedback
            </button>
          )}
          {canReopen && (
            <button onClick={() => setReopenOpen(true)} className="btn-secondary w-full">
              <RefreshCw className="h-4 w-4" />
              Request Reopening
            </button>
          )}
        </div>
      </div>

      <Modal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        title="Feedback on resolution"
        footer={
          <>
            <button onClick={() => setFeedbackOpen(false)} className="btn-ghost">Cancel</button>
            <button onClick={submitFeedback} disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Submit Feedback'}</button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <span className="label">Were you satisfied with how this was resolved?</span>
            <div className="flex gap-3">
              <label className="flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium hover:border-leaf-500">
                <input type="radio" checked={feedbackRating === 'satisfied'} onChange={() => setFeedbackRating('satisfied')} className="mr-2 accent-leaf-500" />
                Satisfied
              </label>
              <label className="flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium hover:border-berry-500">
                <input type="radio" checked={feedbackRating === 'not_satisfied'} onChange={() => setFeedbackRating('not_satisfied')} className="mr-2 accent-berry-500" />
                Not satisfied
              </label>
            </div>
          </div>
          <div>
            <label htmlFor="feedbackComment" className="label">Comment (optional)</label>
            <textarea id="feedbackComment" rows={3} className="input" value={feedbackComment} onChange={(e) => setFeedbackComment(e.target.value)} />
          </div>
        </div>
      </Modal>

      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Request reopening"
        footer={
          <>
            <button onClick={() => setReopenOpen(false)} className="btn-ghost">Cancel</button>
            <button onClick={submitReopen} disabled={busy} className="btn-primary">{busy ? 'Submitting…' : 'Request Reopen'}</button>
          </>
        }
      >
        <p className="mb-4 text-sm text-slate-500">
          Explain why the issue is not actually resolved. The Panchayat will review your request and the
          grievance will move back to <StatusBadge status="Reopened" />.
        </p>
        <textarea
          rows={4}
          className="input"
          placeholder="What is still not fixed?"
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
        />
      </Modal>
    </div>
  );
}
