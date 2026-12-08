import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert } from '@/components/ui';
import { api } from '@/services/api';
import { ROLE_LABELS } from '@/types';

export default function CitizenProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [village, setVillage] = useState(profile?.village ?? '');
  const [ward, setWard] = useState(profile?.ward ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!profile) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const { error } = await api
      .from('profiles')
      .update({ phone: phone || null, village, ward: ward || null, updated_at: new Date().toISOString() })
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
      <PageHeader title="My Profile" subtitle="Your account details and village information." />

      <div className="card mb-6 p-6">
        <h2 className="font-display text-lg font-bold text-civic-700">Account</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-slate-400">Full name</dt><dd className="text-slate-700">{profile.full_name}</dd></div>
          <div><dt className="text-xs text-slate-400">Email</dt><dd className="text-slate-700">{profile.email}</dd></div>
          <div><dt className="text-xs text-slate-400">Role</dt><dd className="text-slate-700">{ROLE_LABELS[profile.role]}</dd></div>
          <div><dt className="text-xs text-slate-400">Member since</dt><dd className="text-slate-700">{new Date(profile.created_at).toLocaleDateString('en-IN')}</dd></div>
        </dl>
      </div>

      {message && <div className="mb-6"><Alert tone={message.tone}>{message.text}</Alert></div>}

      <form onSubmit={save} className="card space-y-5 p-6">
        <h2 className="font-display text-lg font-bold text-civic-700">Edit contact & location</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="phone" className="label">Mobile number</label>
            <input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label htmlFor="village" className="label">Village</label>
            <input id="village" className="input" value={village} onChange={(e) => setVillage(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="ward" className="label">Ward</label>
            <input id="ward" className="input" value={ward} onChange={(e) => setWard(e.target.value)} />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Changes'}</button>
      </form>
    </div>
  );
}
