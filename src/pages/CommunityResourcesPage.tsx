import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { CalendarDays, Landmark, Pencil, Plus, Save, X } from 'lucide-react';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { apiGet, apiPatch, apiPost } from '@/services/api';
import { PageHeader } from '@/layouts/DashboardLayout';
import type { GramSabhaMeeting, Scheme } from '@/types';

type SchemeDraft = Omit<Scheme, 'id' | 'created_by' | 'created_at' | 'updated_at'>;
type MeetingDraft = Omit<GramSabhaMeeting, 'id' | 'created_by' | 'created_at' | 'updated_at'>;
type ResourceTab = 'schemes' | 'meetings';

const emptyScheme: SchemeDraft = {
  title: '',
  department: '',
  village: '',
  description: '',
  eligibility: '',
  benefits: '',
  application_process: '',
  official_url: '',
  status: 'Active',
};

const emptyMeeting: MeetingDraft = {
  title: '',
  meeting_date: '',
  meeting_time: '',
  venue: '',
  agenda: '',
  minutes: '',
  status: 'Scheduled',
};

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <label htmlFor={id} className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export default function CommunityResourcesPage() {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const canManage = profile?.role === 'panchayat_official';
  const [tab, setTab] = useState<ResourceTab>('schemes');
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [meetings, setMeetings] = useState<GramSabhaMeeting[]>([]);
  const [schemeDraft, setSchemeDraft] = useState<SchemeDraft>(emptyScheme);
  const [meetingDraft, setMeetingDraft] = useState<MeetingDraft>(emptyMeeting);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadResources = useCallback(async () => {
    setLoadError(null);
    try {
      const [schemeData, meetingData] = await Promise.all([
        apiGet<Scheme[]>('/community-resources/schemes'),
        apiGet<GramSabhaMeeting[]>('/community-resources/meetings'),
      ]);
      setSchemes(schemeData);
      setMeetings(meetingData);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t('Unable to load community resources.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  function startSchemeEdit(scheme: Scheme) {
    setTab('schemes');
    setEditingId(scheme.id);
    setSchemeDraft({
      title: scheme.title,
      department: scheme.department,
      village: scheme.village,
      description: scheme.description,
      eligibility: scheme.eligibility,
      benefits: scheme.benefits,
      application_process: scheme.application_process,
      official_url: scheme.official_url,
      status: scheme.status,
    });
    setActionError(null);
    setSuccess(null);
  }

  function startMeetingEdit(meeting: GramSabhaMeeting) {
    setTab('meetings');
    setEditingId(meeting.id);
    setMeetingDraft({
      title: meeting.title,
      meeting_date: meeting.meeting_date,
      meeting_time: meeting.meeting_time,
      venue: meeting.venue,
      agenda: meeting.agenda,
      minutes: meeting.minutes,
      status: meeting.status,
    });
    setActionError(null);
    setSuccess(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setSchemeDraft(emptyScheme);
    setMeetingDraft(emptyMeeting);
    setActionError(null);
    setSuccess(null);
  }

  function resetDrafts() {
    setEditingId(null);
    setSchemeDraft(emptyScheme);
    setMeetingDraft(emptyMeeting);
  }

  async function saveScheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setActionError(null);
    setSuccess(null);
    try {
      if (editingId) {
        await apiPatch(`/community-resources/schemes/${encodeURIComponent(editingId)}`, schemeDraft);
      } else {
        await apiPost('/community-resources/schemes', schemeDraft);
      }
      const message = editingId ? t('Scheme updated successfully.') : t('Scheme created successfully.');
      resetDrafts();
      setSuccess(message);
      await loadResources();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('Unable to save community resource.'));
    } finally {
      setSaving(false);
    }
  }

  async function saveMeeting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setActionError(null);
    setSuccess(null);
    try {
      if (editingId) {
        await apiPatch(`/community-resources/meetings/${encodeURIComponent(editingId)}`, meetingDraft);
      } else {
        await apiPost('/community-resources/meetings', meetingDraft);
      }
      const message = editingId ? t('Meeting updated successfully.') : t('Meeting created successfully.');
      resetDrafts();
      setSuccess(message);
      await loadResources();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('Unable to save community resource.'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner label={t('Loading community resources…')} />;

  const items = tab === 'schemes' ? schemes : meetings;

  return (
    <div>
      <PageHeader
        title={t('Community resources')}
        subtitle={canManage
          ? t('Manage schemes and Gram Sabha meetings for residents and partner organisations.')
          : t('Browse government schemes and Gram Sabha meetings for your community.')}
      />

      {loadError && (
        <div className="mb-5 space-y-3">
          <Alert tone="error">{loadError}</Alert>
          <button type="button" className="btn-secondary" onClick={() => void loadResources()}>{t('Retry')}</button>
        </div>
      )}
      {actionError && <div className="mb-5"><Alert tone="error">{actionError}</Alert></div>}
      {success && <div className="mb-5"><Alert tone="success">{success}</Alert></div>}

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label={t('Community resource types')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'schemes'}
          onClick={() => { setTab('schemes'); cancelEdit(); }}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === 'schemes' ? 'bg-civic-700 text-white' : 'bg-white text-civic-700 ring-1 ring-civic-100'}`}
        >
          {t('Schemes')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'meetings'}
          onClick={() => { setTab('meetings'); cancelEdit(); }}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === 'meetings' ? 'bg-civic-700 text-white' : 'bg-white text-civic-700 ring-1 ring-civic-100'}`}
        >
          {t('Gram Sabha meetings')}
        </button>
      </div>

      {canManage && tab === 'schemes' && (
        <form onSubmit={saveScheme} className="card mb-6 space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            {editingId ? <Pencil className="h-5 w-5 text-civic-500" /> : <Plus className="h-5 w-5 text-civic-500" />}
            <h2 className="font-display text-lg font-bold text-civic-700">{t(editingId ? 'Edit scheme' : 'Add a scheme')}</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="scheme-title" label={t('Title')}>
              <input id="scheme-title" required maxLength={120} className="input" value={schemeDraft.title} onChange={(event) => setSchemeDraft({ ...schemeDraft, title: event.target.value })} />
            </Field>
            <Field id="scheme-department" label={t('Department')}>
              <input id="scheme-department" required maxLength={120} className="input" value={schemeDraft.department} onChange={(event) => setSchemeDraft({ ...schemeDraft, department: event.target.value })} />
            </Field>
            <Field id="scheme-village" label={t('Village (optional)')}>
              <input id="scheme-village" maxLength={120} className="input" value={schemeDraft.village} onChange={(event) => setSchemeDraft({ ...schemeDraft, village: event.target.value })} />
            </Field>
            <Field id="scheme-status" label={t('Status')}>
              <select id="scheme-status" className="input" value={schemeDraft.status} onChange={(event) => {
                if (event.target.value === 'Active' || event.target.value === 'Inactive') {
                  setSchemeDraft({ ...schemeDraft, status: event.target.value });
                }
              }}>
                <option value="Active">{t('Active')}</option>
                <option value="Inactive">{t('Inactive')}</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field id="scheme-description" label={t('Description')}>
                <textarea id="scheme-description" required minLength={10} maxLength={2000} rows={3} className="input" value={schemeDraft.description} onChange={(event) => setSchemeDraft({ ...schemeDraft, description: event.target.value })} />
              </Field>
            </div>
            <Field id="scheme-eligibility" label={t('Eligibility')}>
              <textarea id="scheme-eligibility" maxLength={2000} rows={2} className="input" value={schemeDraft.eligibility} onChange={(event) => setSchemeDraft({ ...schemeDraft, eligibility: event.target.value })} />
            </Field>
            <Field id="scheme-benefits" label={t('Benefits')}>
              <textarea id="scheme-benefits" maxLength={2000} rows={2} className="input" value={schemeDraft.benefits} onChange={(event) => setSchemeDraft({ ...schemeDraft, benefits: event.target.value })} />
            </Field>
            <Field id="scheme-process" label={t('Application process')}>
              <textarea id="scheme-process" maxLength={2000} rows={2} className="input" value={schemeDraft.application_process} onChange={(event) => setSchemeDraft({ ...schemeDraft, application_process: event.target.value })} />
            </Field>
            <Field id="scheme-url" label={t('Official website (optional)')}>
              <input id="scheme-url" type="url" maxLength={500} className="input" value={schemeDraft.official_url} onChange={(event) => setSchemeDraft({ ...schemeDraft, official_url: event.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />{saving ? t('Saving…') : editingId ? t('Update') : t('Save')}
            </button>
            {editingId && <button type="button" onClick={cancelEdit} className="btn-ghost"><X className="h-4 w-4" />{t('Cancel')}</button>}
          </div>
        </form>
      )}

      {canManage && tab === 'meetings' && (
        <form onSubmit={saveMeeting} className="card mb-6 space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            {editingId ? <Pencil className="h-5 w-5 text-civic-500" /> : <Plus className="h-5 w-5 text-civic-500" />}
            <h2 className="font-display text-lg font-bold text-civic-700">{t(editingId ? 'Edit meeting' : 'Schedule a Gram Sabha meeting')}</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="meeting-title" label={t('Title')}>
              <input id="meeting-title" required maxLength={120} className="input" value={meetingDraft.title} onChange={(event) => setMeetingDraft({ ...meetingDraft, title: event.target.value })} />
            </Field>
            <Field id="meeting-status" label={t('Status')}>
              <select id="meeting-status" className="input" value={meetingDraft.status} onChange={(event) => {
                if (event.target.value === 'Scheduled' || event.target.value === 'Completed' || event.target.value === 'Cancelled') {
                  setMeetingDraft({ ...meetingDraft, status: event.target.value });
                }
              }}>
                <option value="Scheduled">{t('Scheduled')}</option>
                <option value="Completed">{t('Completed')}</option>
                <option value="Cancelled">{t('Cancelled')}</option>
              </select>
            </Field>
            <Field id="meeting-date" label={t('Meeting date')}>
              <input id="meeting-date" type="date" required className="input" value={meetingDraft.meeting_date} onChange={(event) => setMeetingDraft({ ...meetingDraft, meeting_date: event.target.value })} />
            </Field>
            <Field id="meeting-time" label={t('Time (optional)')}>
              <input id="meeting-time" type="time" className="input" value={meetingDraft.meeting_time} onChange={(event) => setMeetingDraft({ ...meetingDraft, meeting_time: event.target.value })} />
            </Field>
            <Field id="meeting-venue" label={t('Venue')}>
              <input id="meeting-venue" required maxLength={200} className="input" value={meetingDraft.venue} onChange={(event) => setMeetingDraft({ ...meetingDraft, venue: event.target.value })} />
            </Field>
            <Field id="meeting-agenda" label={t('Agenda')}>
              <textarea id="meeting-agenda" required minLength={10} maxLength={2000} rows={3} className="input" value={meetingDraft.agenda} onChange={(event) => setMeetingDraft({ ...meetingDraft, agenda: event.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field id="meeting-minutes" label={t('Minutes / outcome (optional)')}>
                <textarea id="meeting-minutes" maxLength={4000} rows={3} className="input" value={meetingDraft.minutes} onChange={(event) => setMeetingDraft({ ...meetingDraft, minutes: event.target.value })} />
              </Field>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />{saving ? t('Saving…') : editingId ? t('Update') : t('Save')}
            </button>
            {editingId && <button type="button" onClick={cancelEdit} className="btn-ghost"><X className="h-4 w-4" />{t('Cancel')}</button>}
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={tab === 'schemes' ? <Landmark className="h-9 w-9" /> : <CalendarDays className="h-9 w-9" />}
          title={tab === 'schemes' ? t('No schemes have been published yet.') : t('No Gram Sabha meetings have been scheduled yet.')}
          description={canManage
            ? tab === 'schemes' ? t('Add a scheme above to share it with citizens and NGOs.') : t('Schedule a meeting above to share it with residents and partner organisations.')
            : undefined}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {tab === 'schemes' && (items as Scheme[]).map((scheme) => (
            <article key={scheme.id} className="card min-w-0 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-display text-lg font-bold text-civic-700">{scheme.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">{scheme.department}{scheme.village ? ` · ${scheme.village}` : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={scheme.status} />
                  {canManage && <button type="button" className="btn-ghost px-2" aria-label={`${t('Edit')} ${scheme.title}`} onClick={() => startSchemeEdit(scheme)}><Pencil className="h-4 w-4" /></button>}
                </div>
              </div>
              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">{scheme.description}</p>
              {scheme.eligibility && <p className="mt-3 break-words text-sm text-slate-600"><strong>{t('Eligibility')}:</strong> {scheme.eligibility}</p>}
              {scheme.benefits && <p className="mt-2 break-words text-sm text-slate-600"><strong>{t('Benefits')}:</strong> {scheme.benefits}</p>}
              {scheme.application_process && <p className="mt-2 break-words text-sm text-slate-600"><strong>{t('Application process')}:</strong> {scheme.application_process}</p>}
              {scheme.official_url && <a className="mt-3 inline-block break-all text-sm font-semibold text-civic-600 underline" href={scheme.official_url} target="_blank" rel="noreferrer">{t('Official website')}</a>}
            </article>
          ))}
          {tab === 'meetings' && (items as GramSabhaMeeting[]).map((meeting) => (
            <article key={meeting.id} className="card min-w-0 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-display text-lg font-bold text-civic-700">{meeting.title}</h2>
                  <p className="mt-1 break-words text-sm text-slate-500">{meeting.meeting_date}{meeting.meeting_time ? ` · ${meeting.meeting_time}` : ''} · {meeting.venue}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={meeting.status} />
                  {canManage && <button type="button" className="btn-ghost px-2" aria-label={`${t('Edit')} ${meeting.title}`} onClick={() => startMeetingEdit(meeting)}><Pencil className="h-4 w-4" /></button>}
                </div>
              </div>
              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600"><strong>{t('Agenda')}:</strong> {meeting.agenda}</p>
              {meeting.minutes && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600"><strong>{t('Minutes / outcome')}:</strong> {meeting.minutes}</p>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
