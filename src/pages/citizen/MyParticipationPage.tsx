import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HandHeart } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { EmptyState, Spinner, StatusBadge } from '@/components/ui';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { titleCase, formatDate } from '@/lib/format';
import type { Participation, Initiative } from '@/types';

export default function MyParticipationPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<{ participation: Participation; initiative: Initiative | null }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    (async () => {
      const { data } = await api
        .from('participations')
        .select('*, initiatives(*)')
        .eq('citizen_id', profile.id)
        .order('created_at', { ascending: false });
      if (!cancelled) {
        const mapped = ((data as (Participation & { initiatives: Initiative | null })[]) ?? []).map((r) => ({
          participation: { ...r, initiative_id: r.initiative_id },
          initiative: r.initiatives ?? null,
        }));
        setRows(mapped);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profile]);

  if (loading) return <Spinner label="Loading your participation…" />;

  return (
    <div>
      <PageHeader
        title="My Participation"
        subtitle="Initiatives you have joined, and the status of each contribution."
        action={<Link to="/citizen/initiatives" className="btn-primary">Browse Initiatives</Link>}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<HandHeart className="h-10 w-10" />}
          title="You haven't joined any initiatives yet"
          description="Browse approved community initiatives and offer your time, skills or materials."
          action={<Link to="/citizen/initiatives" className="btn-secondary">Browse Initiatives</Link>}
        />
      ) : (
        <div className="space-y-4">
          {rows.map(({ participation, initiative }) => (
            <div key={participation.id} className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold text-slate-800">
                    {initiative ? (
                      <Link to={`/citizen/initiatives/${initiative.id}`} className="hover:text-civic-700 hover:underline">
                        {initiative.title}
                      </Link>
                    ) : 'Initiative unavailable'}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Joined {formatDate(participation.created_at)} · {titleCase(participation.contribution_type)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={participation.status} />
                  <StatusBadge status={participation.verification_status} />
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{participation.contribution_description}</p>
              {participation.points_awarded > 0 && (
                <p className="mt-3 text-sm font-semibold text-leaf-700">+{participation.points_awarded} contribution points awarded</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
