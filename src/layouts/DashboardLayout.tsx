import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  Bell,
  ClipboardList,
  HandHeart,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  ShieldCheck,
  Sprout,
  UserCircle,
  UserRoundCog,
} from 'lucide-react';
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
    <div className="min-h-screen bg-[#F5F7FB]">
      <header className="sticky top-0 z-40 border-b border-white/70 bg-white/90 shadow-[0_4px_18px_rgba(18,59,99,0.045)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              className="rounded-xl p-2 text-slate-500 transition hover:bg-civic-50 hover:text-civic-700 lg:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation menu"
            >
              <LayoutDashboard className="h-5 w-5" />
            </button>
            <NavLink to="/" className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-civic-700 to-leaf-500 text-white shadow-sm">
                <Landmark className="h-5 w-5" />
              </span>
              <span className="hidden font-display text-lg font-extrabold tracking-tight text-civic-800 sm:block">CivicNexus</span>
            </NavLink>
            <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500 md:block">{title}</span>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <div className="relative">
              <button
                onClick={() => setOpen(!open)}
                className="relative rounded-xl p-2 text-slate-500 transition hover:bg-civic-50 hover:text-civic-700"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unread.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-berry-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {unread.length}
                  </span>
                )}
              </button>
              {open && (
                <div className="absolute right-0 mt-3 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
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
            <button onClick={handleSignOut} className="rounded-xl p-2 text-slate-500 transition hover:bg-berry-50 hover:text-berry-600" aria-label="Log out">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl">
        {menuOpen && (
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 z-20 bg-civic-900/25 backdrop-blur-[2px] lg:hidden"
            onClick={() => setMenuOpen(false)}
          />
        )}
        <aside
          className={`fixed inset-y-0 left-0 z-30 mt-16 w-72 shrink-0 overflow-y-auto border-r border-slate-200/80 bg-white px-4 py-6 transition-transform duration-300 lg:sticky lg:top-16 lg:mt-0 lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <nav className="space-y-1.5">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all ${
                    isActive ? 'bg-gradient-to-r from-civic-700 to-civic-600 text-white shadow-md shadow-civic-700/15' : 'text-slate-600 hover:translate-x-0.5 hover:bg-civic-50 hover:text-civic-700'
                  }`
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-berry-50 hover:text-berry-500"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 bg-[radial-gradient(ellipse_at_top_right,rgba(22,139,117,0.035),transparent_32%)] px-4 py-7 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

const pageHeaderVisuals = [
  { words: ['grievance', 'complaint', 'report'], icon: ClipboardList, color: 'bg-sky-50 text-sky-700' },
  { words: ['initiative', 'project', 'proposal'], icon: Sprout, color: 'bg-violet-50 text-violet-700' },
  { words: ['participation', 'volunteer'], icon: HandHeart, color: 'bg-rose-50 text-rose-700' },
  { words: ['reward', 'recognition'], icon: Award, color: 'bg-amber-50 text-amber-700' },
  { words: ['notification'], icon: Bell, color: 'bg-sky-50 text-sky-700' },
  { words: ['profile', 'account'], icon: UserCircle, color: 'bg-cyan-50 text-cyan-700' },
  { words: ['resolver', 'department'], icon: UserRoundCog, color: 'bg-emerald-50 text-emerald-700' },
  { words: ['analytics', 'dashboard', 'overview'], icon: Activity, color: 'bg-civic-50 text-civic-700' },
  { words: ['support', 'offer', 'partner'], icon: HandHeart, color: 'bg-amber-50 text-amber-700' },
  { words: ['verification', 'verify'], icon: ShieldCheck, color: 'bg-leaf-50 text-leaf-700' },
  { words: ['community', 'scheme', 'meeting'], icon: Landmark, color: 'bg-teal-50 text-teal-700' },
] as const;

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const normalizedTitle = title.toLowerCase();
  const visual = pageHeaderVisuals.find(({ words }) => words.some((word) => normalizedTitle.includes(word)));
  const Icon = visual?.icon ?? Lightbulb;
  const iconColor = visual?.color ?? 'bg-civic-50 text-civic-700';

  return (
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <span className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconColor}`}>
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-civic-800 sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const statTones = {
  blue: 'from-sky-50 to-civic-50 text-civic-700',
  teal: 'from-cyan-50 to-emerald-50 text-teal-700',
  green: 'from-leaf-50 to-emerald-50 text-leaf-700',
  amber: 'from-amber-50 to-orange-50 text-amber-700',
  violet: 'from-violet-50 to-purple-50 text-violet-700',
  rose: 'from-rose-50 to-pink-50 text-rose-700',
} as const;

export function StatCard({
  label,
  value,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  tone?: keyof typeof statTones;
}) {
  return (
    <div className="card card-interactive relative flex min-w-0 items-center gap-4 overflow-hidden p-4 sm:p-5">
      <div className="absolute right-0 top-0 h-20 w-20 -translate-y-1/3 translate-x-1/3 rounded-full bg-leaf-50/80" />
      <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${statTones[tone]}`}>
        {icon}
      </div>
      <div className="relative min-w-0">
        <p className="font-display text-2xl font-extrabold tracking-tight text-civic-800">{value}</p>
        <p className="mt-0.5 text-xs font-semibold leading-snug text-slate-500">{label}</p>
      </div>
    </div>
  );
}
