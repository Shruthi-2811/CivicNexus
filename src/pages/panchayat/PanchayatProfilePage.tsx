import { useState } from 'react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABELS } from '@/types';

export default function PanchayatProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [designation, setDesignation] = useState(profile?.designation ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!profile) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const { error } = await api
      .from('profiles')
      .update({ designation, phone: phone || null, updated_at: new Date().toISOString() })
      .eq('id', profile!.id);
    setSaving(false);
    if (error) setMessage({ tone: 'error', text: error.message });
    else {
      await refreshProfile();
      setMessage({ tone: 'success', text: 'Profile updated.' });
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Panchayat Profile" subtitle="Your official account details." />

      <div className="card mb-6 p-6">
        <h2 className="font-display text-lg font-bold text-civic-700">Account</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-slate-400">Full name</dt><dd className="text-slate-700">{profile.full_name}</dd></div>
          <div><dt className="text-xs text-slate-400">Email</dt><dd className="text-slate-700">{profile.email}</dd></div>
          <div><dt className="text-xs text-slate-400">Role</dt><dd className="text-slate-700">{ROLE_LABELS[profile.role]}</dd></div>
          <div><dt className="text-xs text-slate-400">Verification status</dt><dd className="text-slate-700 capitalize">{profile.verification_status}</dd></div>
          <div><dt className="text-xs text-slate-400">Panchayat</dt><dd className="text-slate-700">{profile.panchayat ?? '—'}</dd></div>
          <div><dt className="text-xs text-slate-400">District</dt><dd className="text-slate-700">{profile.district ?? '—'}</dd></div>
        </dl>
      </div>

      {message && <div className="mb-6"><Alert tone={message.tone}>{message.text}</Alert></div>}

      <form onSubmit={save} className="card space-y-5 p-6">
        <h2 className="font-display text-lg font-bold text-civic-700">Edit details</h2>
        <div>
          <label htmlFor="designation" className="label">Official designation</label>
          <input id="designation" className="input" value={designation} onChange={(e) => setDesignation(e.target.value)} />
        </div>
        <div>
          <label htmlFor="phone" className="label">Office phone</label>
          <input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Changes'}</button>
      </form>
    </div>
  );
}
