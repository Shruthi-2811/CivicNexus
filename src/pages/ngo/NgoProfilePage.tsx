import { useState } from 'react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABELS } from '@/types';

export default function NgoProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [orgName, setOrgName] = useState(profile?.organisation_name ?? '');
  const [orgType, setOrgType] = useState(profile?.organisation_type ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [village, setVillage] = useState(profile?.village ?? '');
  const [district, setDistrict] = useState(profile?.district ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!profile) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const { error } = await api
      .from('profiles')
      .update({
        organisation_name: orgName,
        organisation_type: orgType,
        phone: phone || null,
        village,
        district,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profile!.id);
    setSaving(false);
    if (error) setMessage({ tone: 'error', text: error.message });
    else {
      await refreshProfile();
      setMessage({ tone: 'success', text: 'Organisation profile updated.' });
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Organisation Profile" subtitle="Details used by Panchayats when reviewing your support offers." />

      <div className="card mb-6 p-6">
        <h2 className="font-display text-lg font-bold text-civic-700">Account</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-slate-400">Contact person</dt><dd className="text-slate-700">{profile.full_name}</dd></div>
          <div><dt className="text-xs text-slate-400">Email</dt><dd className="text-slate-700">{profile.email}</dd></div>
          <div><dt className="text-xs text-slate-400">Role</dt><dd className="text-slate-700">{ROLE_LABELS[profile.role]}</dd></div>
          <div><dt className="text-xs text-slate-400">Verification status</dt><dd className="capitalize text-slate-700">{profile.verification_status}</dd></div>
        </dl>
      </div>

      {message && <div className="mb-6"><Alert tone={message.tone}>{message.text}</Alert></div>}

      <form onSubmit={save} className="card space-y-5 p-6">
        <h2 className="font-display text-lg font-bold text-civic-700">Organisation details</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="orgName" className="label">Organisation name</label>
            <input id="orgName" className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="orgType" className="label">Organisation type</label>
            <input id="orgType" className="input" value={orgType} onChange={(e) => setOrgType(e.target.value)} placeholder="NGO, CSR, Trust…" />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="phone" className="label">Phone</label>
            <input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label htmlFor="village" className="label">Base village</label>
            <input id="village" className="input" value={village} onChange={(e) => setVillage(e.target.value)} />
          </div>
          <div>
            <label htmlFor="district" className="label">District</label>
            <input id="district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)} />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Changes'}</button>
      </form>
    </div>
  );
}
