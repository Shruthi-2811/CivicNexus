import { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Landmark, LogOut, ShieldCheck, Users, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Alert, Spinner, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPatch } from '@/services/api';
import { ROLE_LABELS, type Role } from '@/types';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { StatCard } from '@/layouts/DashboardLayout';
import { useLanguage } from '@/i18n/LanguageContext';

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  village: string;
  organisationName: string;
  verification_status: string;
  createdAt: string;
};

export default function AdminDashboard() {
  const { signOut } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [accounts, setAccounts] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setError(null);
    try {
      const [pendingResult, accountResult] = await Promise.all([
        apiGet<{ users: AdminUser[] }>('/admin/users?status=pending'),
        apiGet<{ users: AdminUser[] }>('/admin/users'),
      ]);
      setUsers(pendingResult.users);
      setAccounts(accountResult.users);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function review(user: AdminUser, status: 'verified' | 'rejected') {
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

  const verifiedAccounts = accounts.filter((user) => user.verification_status === 'verified').length;
  const roleCounts = {
    citizen: accounts.filter((user) => user.role === 'citizen').length,
    official: accounts.filter((user) => user.role === 'panchayat_official').length,
    ngo: accounts.filter((user) => user.role === 'ngo').length,
    admin: accounts.filter((user) => user.role === 'admin').length,
  };

  return (
    <main className="min-h-screen bg-[#F5F7FB]">
      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/90 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3 text-civic-700">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-civic-700 to-leaf-500 text-white shadow-sm">
              <Landmark className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold">CivicNexus Admin</p>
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

      <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
        <div className="mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-civic-800 via-civic-700 to-[#168B75] px-6 py-7 text-white shadow-lg shadow-civic-900/10 sm:px-9 sm:py-9">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-100">{t('Platform administration')}</p>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Pending account requests</h1>
              <p className="mt-2 text-sm leading-relaxed text-white/75">Verify Panchayat and NGO accounts before they can use role-restricted features.</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
              <p className="text-xs font-medium text-white/70">{t('Account directory')}</p>
              <p className="mt-1 font-display text-xl font-bold">{accounts.length} <span className="text-sm font-medium text-white/70">{t('latest records')}</span></p>
            </div>
          </div>
        </div>
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t('Latest 200 accounts')} value={accounts.length} icon={<Users className="h-5 w-5" />} />
          <StatCard label={t('Pending verification')} value={users.length} icon={<ShieldCheck className="h-5 w-5" />} />
          <StatCard label={t('Verified accounts in directory')} value={verifiedAccounts} icon={<CheckCircle2 className="h-5 w-5" />} />
          <StatCard label={t('NGO / CSR accounts')} value={roleCounts.ngo} icon={<Building2 className="h-5 w-5" />} />
        </div>

        <div className="mb-8 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <span className="mr-1 text-xs font-bold uppercase tracking-wide text-slate-500">{t('Recent account roles')}</span>
          <span className="rounded-full bg-civic-50 px-3 py-1.5 text-xs font-semibold text-civic-700">{t('Citizens')} · {roleCounts.citizen}</span>
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">{t('Panchayat officials')} · {roleCounts.official}</span>
          <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700">{t('Administrators')} · {roleCounts.admin}</span>
          <span className="ml-auto text-xs text-slate-400">{t('Role totals reflect the latest 200 directory records.')}</span>
        </div>
        {error && <div className="mt-5"><Alert tone="error">{error}</Alert></div>}
        {message && <div className="mt-5"><Alert tone="success">{message}</Alert></div>}
        {loading ? <div className="py-12"><Spinner label="Loading account requests…" /></div> : users.length === 0 ? (
          <div className="card mt-6 p-8 text-center text-sm text-slate-500">There are no accounts waiting for review.</div>
        ) : (
          <section aria-labelledby="review-queue-title">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="review-queue-title" className="font-display text-xl font-extrabold text-civic-800">Verification review queue</h2>
                <p className="mt-1 text-sm text-slate-500">{t('Review pending Panchayat and NGO account requests.')}</p>
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">{users.length} {t('awaiting review')}</span>
            </div>
            <div className="space-y-4">
              {users.map((user) => (
                <article key={user.id} className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex items-start gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-civic-50 text-civic-700">
                      {user.role === 'ngo' ? <Building2 className="h-5 w-5" /> : <Landmark className="h-5 w-5" />}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-civic-800">{user.name}</h3>
                        <StatusBadge status={user.verification_status} />
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{user.email} · {ROLE_LABELS[user.role]}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {user.organisationName ? `${user.organisationName} · ` : ''}{user.village || 'Village not provided'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 sm:pl-4">
                    <button type="button" disabled={busyId === user.id} onClick={() => review(user, 'verified')} className="btn-success">
                      <CheckCircle2 className="h-4 w-4" /> Approve
                    </button>
                    <button type="button" disabled={busyId === user.id} onClick={() => review(user, 'rejected')} className="btn-danger">
                      <XCircle className="h-4 w-4" /> Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {!loading && accounts.length > 0 && (
          <section className="card mt-8 overflow-hidden">
            <div className="flex flex-wrap items-end justify-between gap-3 px-5 py-5 sm:px-6">
              <div>
                <h2 className="font-display text-xl font-extrabold text-civic-800">{t('Recent accounts')}</h2>
                <p className="mt-1 text-sm text-slate-500">{t('Latest account records returned by the admin directory.')}</p>
              </div>
              <span className="text-xs font-medium text-slate-400">{t('Maximum 200 records')}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>{t('Name')}</th><th>{t('Role')}</th><th>{t('Location / organisation')}</th><th>{t('Status')}</th></tr></thead>
                <tbody>
                  {accounts.slice(0, 8).map((user) => (
                    <tr key={user.id}>
                      <td><span className="font-semibold text-slate-700">{user.name}</span><span className="block text-xs text-slate-400">{user.email}</span></td>
                      <td className="whitespace-nowrap text-slate-600">{ROLE_LABELS[user.role]}</td>
                      <td className="text-slate-500">{user.organisationName || user.village || '—'}</td>
                      <td><StatusBadge status={user.verification_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
