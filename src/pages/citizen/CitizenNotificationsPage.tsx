import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { EmptyState, Spinner } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/format';
import type { Notification } from '@/types';

export default function CitizenNotificationsPage() {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      const { data } = await api
        .from('notifications')
        .select('*')
        .eq('recipient_id', profile.id)
        .order('created_at', { ascending: false });
      if (!cancelled) {
        setNotifications((data as Notification[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profile]);

  async function markAllRead() {
    const unread = notifications.filter((n) => !n.is_read);
    if (!unread.length) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await api.from('notifications').update({ is_read: true }).in('id', unread.map((n) => n.id));
  }

  if (loading) return <Spinner label="Loading notifications…" />;

  const unread = notifications.filter((n) => !n.is_read);

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Notifications"
        subtitle="Updates about your grievances, initiatives and participation."
        action={
          unread.length > 0 ? (
            <button onClick={markAllRead} className="btn-secondary text-xs">
              <CheckCheck className="h-4 w-4" />
              Mark all read ({unread.length})
            </button>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EmptyState icon={<Bell className="h-10 w-10" />} title="No notifications yet" description="Updates about your reports and initiatives will appear here." />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div key={n.id} className={`card p-5 ${!n.is_read ? 'border-l-4 border-l-civic-500' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-800">{n.title}</p>
                {!n.is_read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-civic-500" />}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{n.message}</p>
              <p className="mt-2 text-xs text-slate-400">{formatDateTime(n.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
