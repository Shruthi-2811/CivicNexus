import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Landmark, LogOut, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Alert, Spinner } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPatch } from '@/services/api';
import { ROLE_LABELS, type Role } from '@/types';
import LanguageSwitcher from '@/components/LanguageSwitcher';

type PendingUser = {
  id: string;
  name: string;
  email: string;
  role: Exclude<Role, 'citizen' | 'admin'>;
  village: string;
  organisationName: string;
  verification_status: string;
  createdAt: string;
};

export default function AdminDashboard() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setError(null);
    try {
      const result = await apiGet<{ users: PendingUser[] }>('/admin/users?status=pending');
      setUsers(result.users);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function review(user: PendingUser, status: 'verified' | 'rejected') {
    setBusyId(user.id);
    setError(null);
    setMessage(null);
    try {
      await apiPatch(`/admin/users/${encodeURIComponent(user.id)}`, { verification_status: status });
      setMessage(`${user.name}'s account was ${status}.`);
      await loadUsers();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Could not update this account.');
    } finally {
      setBusyId(null);
    }
  }

  async function logout() {
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3 text-civic-700">
            <Landmark className="h-7 w-7" />
            <div>
              <p className="font-display text-lg font-bold">CivicNexus Admin</p>
              <p className="text-xs text-slate-500">Account verification</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button type="button" onClick={logout} className="btn-ghost inline-flex items-center gap-2">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="font-display text-2xl font-bold text-civic-700">Pending account requests</h1>
        <p className="mt-2 text-sm text-slate-600">Verify Panchayat and NGO accounts before they can use role-restricted features.</p>
        {error && <div className="mt-5"><Alert tone="error">{error}</Alert></div>}
        {message && <div className="mt-5"><Alert tone="success">{message}</Alert></div>}
        {loading ? <div className="py-12"><Spinner label="Loading account requests…" /></div> : users.length === 0 ? (
          <div className="card mt-6 p-8 text-center text-sm text-slate-500">There are no accounts waiting for review.</div>
        ) : (
          <div className="mt-6 space-y-4">
            {users.map((user) => (
              <article key={user.id} className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-semibold text-slate-800">{user.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">{user.email} · {ROLE_LABELS[user.role]}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {user.organisationName ? `${user.organisationName} · ` : ''}{user.village || 'Village not provided'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={busyId === user.id} onClick={() => review(user, 'verified')} className="btn-success inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" /> Approve
                  </button>
                  <button type="button" disabled={busyId === user.id} onClick={() => review(user, 'rejected')} className="btn-danger inline-flex items-center gap-2">
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
