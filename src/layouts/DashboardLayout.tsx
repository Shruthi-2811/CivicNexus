import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Bell, LayoutDashboard, LogOut } from 'lucide-react';
import { Landmark } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABELS } from '@/types';
import { timeAgo } from '@/lib/format';
import { api } from '@/services/api';
import type { Notification } from '@/types';
import LanguageSwitcher from '@/components/LanguageSwitcher';

export type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean };

export function DashboardLayout({
  title,
  nav,
  children,
}: {
  title: string;
  nav: NavItem[];
  children: ReactNode;
}) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    async function load() {
      const { data } = await api
        .from('notifications')
        .select('*')
        .eq('recipient_id', profile!.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (!cancelled && data) setNotifications(data as Notification[]);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  const unread = notifications.filter((n) => !n.is_read);

  async function markAllRead() {
    if (!unread.length) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await api
      .from('notifications')
      .update({ is_read: true })
      .in('id', unread.map((n) => n.id));
  }

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC]">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation menu"
            >
              <LayoutDashboard className="h-5 w-5" />
            </button>
            <NavLink to="/" className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-civic-700 text-white">
                <Landmark className="h-5 w-5" />
              </span>
              <span className="hidden font-display text-lg font-bold text-civic-700 sm:block">CivicNexus</span>
            </NavLink>
            <span className="hidden text-sm font-medium text-slate-400 md:block">/ {title}</span>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <div className="relative">
              <button
                onClick={() => setOpen(!open)}
                className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unread.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-berry-500 text-[10px] font-bold text-white">
                    {unread.length}
                  </span>
                )}
              </button>
              {open && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-700">Notifications</p>
                    {unread.length > 0 && (
                      <button onClick={markAllRead} className="text-xs font-semibold text-civic-500 hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 && (
                      <p className="px-4 py-8 text-center text-sm text-slate-400">No notifications yet</p>
                    )}
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`border-b border-slate-50 px-4 py-3 ${!n.is_read ? 'bg-civic-50/50' : ''}`}
                      >
                        <p className="text-sm font-semibold text-slate-700">{n.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{n.message}</p>
                        <p className="mt-1 text-[11px] text-slate-400">{timeAgo(n.created_at)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-700">{profile?.full_name}</p>
              <p className="text-xs text-slate-400">
                {profile ? ROLE_LABELS[profile.role] : ''}
                {profile?.verification_status === 'pending' ? ' · pending review' : ''}
              </p>
            </div>
            <button onClick={handleSignOut} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Log out">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl">
        <aside
          className={`fixed inset-y-0 left-0 z-30 mt-16 w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-4 py-6 transition-transform lg:sticky lg:top-16 lg:mt-0 lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <nav className="space-y-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-civic-700 text-white' : 'text-slate-600 hover:bg-civic-50 hover:text-civic-700'
                  }`
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-berry-50 hover:text-berry-500"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-civic-700">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-civic-50 text-civic-600">
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-800">{value}</p>
        <p className="text-xs font-medium text-slate-500">{label}</p>
      </div>
    </div>
  );
}
