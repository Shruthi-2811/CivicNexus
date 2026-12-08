import { FormEvent, useEffect, useState } from 'react';
import { UserRoundPlus } from 'lucide-react';
import { PageHeader } from '@/layouts/DashboardLayout';
import { Alert, EmptyState, Spinner } from '@/components/ui';
import { apiGet, apiPost } from '@/services/api';
import { GRIEVANCE_CATEGORIES } from '@/types';

type Resolver = {
  id?: string;
  _id?: string;
  name: string;
  resolverType: string;
  supportedCategories: string[];
  serviceVillages: string[];
  serviceWards: string[];
  availability: 'Available' | 'Limited' | 'Unavailable';
  currentWorkload: number;
  workloadCapacity: number;
  previousResolvedCount: number;
};

function splitList(value: string) {
  return value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
}

export default function ResolverDirectoryPage() {
  const [resolvers, setResolvers] = useState<Resolver[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [resolverType, setResolverType] = useState('');
  const [categories, setCategories] = useState('');
  const [villages, setVillages] = useState('');
  const [wards, setWards] = useState('');
  const [availability, setAvailability] = useState<Resolver['availability']>('Available');
  const [capacity, setCapacity] = useState('10');

  async function load() {
    try {
      const result = await apiGet<{ resolvers: Resolver[] }>('/resolvers');
      setResolvers(result.resolvers);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load resolver profiles.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createResolver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supportedCategories = splitList(categories);
    const serviceVillages = splitList(villages);
    const serviceWards = splitList(wards);
    if (!supportedCategories.length || !serviceVillages.length) {
      setError('Add at least one supported grievance category and one service village.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const result = await apiPost<{ resolver: Resolver }>('/resolvers', {
        name,
        resolverType: resolverType || 'Panchayat department',
        supportedCategories,
        serviceVillages,
        serviceWards,
        availability,
        workloadCapacity: Number(capacity),
      });
      setResolvers((current) => [...current, result.resolver].sort((a, b) => a.name.localeCompare(b.name)));
      setName('');
      setResolverType('');
      setCategories('');
      setVillages('');
      setWards('');
      setAvailability('Available');
      setCapacity('10');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to create resolver profile.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading resolver profiles…" />;

  return (
    <div>
      <PageHeader title="Resolver Directory" subtitle="Maintain verified resolver profiles used for explainable grievance assignment recommendations." />
      {error && <div className="mb-5"><Alert tone="error">{error}</Alert></div>}

      <form onSubmit={createResolver} className="card mb-6 space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-civic-700">Add a resolver</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="resolverName" className="label">Resolver or department name</label>
            <input id="resolverName" className="input" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} />
          </div>
          <div>
            <label htmlFor="resolverType" className="label">Department / resolver type</label>
            <input id="resolverType" className="input" value={resolverType} onChange={(event) => setResolverType(event.target.value)} placeholder="Panchayat department" maxLength={100} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="resolverCategories" className="label">Supported categories (comma separated)</label>
            <textarea id="resolverCategories" className="input" rows={3} value={categories} onChange={(event) => setCategories(event.target.value)} placeholder={GRIEVANCE_CATEGORIES.slice(0, 3).join(', ')} required />
          </div>
          <div>
            <label htmlFor="resolverVillages" className="label">Service villages (comma separated)</label>
            <textarea id="resolverVillages" className="input" rows={3} value={villages} onChange={(event) => setVillages(event.target.value)} required />
          </div>
          <div>
            <label htmlFor="resolverWards" className="label">Service wards (optional)</label>
            <textarea id="resolverWards" className="input" rows={3} value={wards} onChange={(event) => setWards(event.target.value)} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="resolverAvailability" className="label">Availability</label>
            <select id="resolverAvailability" className="input" value={availability} onChange={(event) => setAvailability(event.target.value as Resolver['availability'])}>
              <option>Available</option>
              <option>Limited</option>
              <option>Unavailable</option>
            </select>
          </div>
          <div>
            <label htmlFor="resolverCapacity" className="label">Open-case capacity (1–100)</label>
            <input id="resolverCapacity" type="number" min={1} max={100} step={1} className="input" value={capacity} onChange={(event) => setCapacity(event.target.value)} required />
          </div>
        </div>
        <button type="submit" disabled={busy} className="btn-primary">
          <UserRoundPlus className="h-4 w-4" />
          {busy ? 'Saving…' : 'Add verified resolver'}
        </button>
      </form>

      {resolvers.length === 0 ? (
        <EmptyState icon={<UserRoundPlus className="h-10 w-10" />} title="No resolver profiles" description="Add a profile above to make relevant grievance recommendations available." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Name</th><th>Type</th><th>Categories</th><th>Coverage</th><th>Availability</th><th>Workload</th><th>Resolved</th></tr></thead>
            <tbody>
              {resolvers.map((resolver) => (
                <tr key={resolver.id ?? resolver._id}>
                  <td className="font-medium text-slate-700">{resolver.name}</td>
                  <td className="text-slate-500">{resolver.resolverType}</td>
                  <td className="text-slate-500">{resolver.supportedCategories.join(', ')}</td>
                  <td className="text-slate-500">{resolver.serviceVillages.join(', ')}{resolver.serviceWards.length ? ` · Wards ${resolver.serviceWards.join(', ')}` : ''}</td>
                  <td className="text-slate-500">{resolver.availability}</td>
                  <td className="text-slate-500">{resolver.currentWorkload}/{resolver.workloadCapacity}</td>
                  <td className="text-slate-500">{resolver.previousResolvedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-400">Profiles created by verified Panchayat officials are eligible for recommendation. Keep service areas and availability up to date.</p>
    </div>
  );
}
