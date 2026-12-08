export const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');

async function request(path: string, options: RequestInit = {}) {
  try {
    const token = localStorage.getItem('civicnexus_token');
    const headers = new Headers(options.headers);
    if (options.body) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(`${API_URL}${path}`, { ...options, headers });
    let body: any = null;
    try { body = await response.json(); } catch { body = null; }
    if (!response.ok) return { data: null, error: { message: body?.message || 'Request failed.', code: String(response.status) } };
    return { data: body?.data ?? body, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network request failed.';
    return { data: null, error: { message: `Cannot reach CivicNexus backend: ${message}` } };
  }
}

export async function apiGet<T = any>(path: string): Promise<T> {
  const result = await request(path);
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function apiPost<T = any>(path: string, body?: object): Promise<T> {
  const result = await request(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function apiPatch<T = any>(path: string, body?: object): Promise<T> {
  const result = await request(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined });
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function apiDelete<T = unknown>(path: string): Promise<T> {
  const result = await request(path, { method: 'DELETE' });
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

class QueryBuilder implements PromiseLike<{ data: any; error: any }> {
  private collection: string;
  private operation: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private filters: Record<string, any> = {};
  private body: any = null;
  private orderField = '';
  private orderAscending = false;
  private limitValue = 100;
  private single = false;

  constructor(collection: string) { this.collection = collection; }

  select(..._fields: string[]) { return this; }
  insert(body: any) { this.operation = 'insert'; this.body = body; return this; }
  update(body: any) { this.operation = 'update'; this.body = body; return this; }
  delete() { this.operation = 'delete'; return this; }
  eq(field: string, value: any) { this.filters[field] = value; return this; }
  neq(field: string, value: any) { this.filters[field] = value === null ? { $ne: null } : { $ne: value }; return this; }
  in(field: string, values: any[]) {
    if (this.operation === 'update' && field === 'id') this.filters.__inId = Array.isArray(values) ? values.join(',') : String(values);
    else this.filters[field] = Array.isArray(values) ? values.join(',') : values;
    return this;
  }
  ilike(field: string, value: string) { this.filters[`${field}__like`] = value.replace(/^%|%$/g, ''); return this; }
  order(field: string, options?: { ascending?: boolean }) { this.orderField = field; this.orderAscending = options?.ascending !== false; return this; }
  limit(value: number) { this.limitValue = value; return this; }
  maybeSingle() { this.single = true; return this; }

  async execute(): Promise<{ data: any; error: any }> {
    if (this.operation === 'select') {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(this.filters)) {
        if (typeof value === 'object') continue;
        params.set(key, String(value));
      }
      if (this.orderField) {
        params.set('order', this.orderField);
        params.set('orderDirection', this.orderAscending ? 'asc' : 'desc');
      }
      params.set('limit', String(this.limitValue));
        const result = await request(`/data/${encodeURIComponent(this.collection)}?${params}`);
      if (result.error) return result;
      let data = result.data?.data ?? result.data ?? [];
      if (this.single) data = Array.isArray(data) ? data[0] ?? null : data;
      return { data, error: null };
    }
    if (this.operation === 'insert') {
      return request(`/data/${encodeURIComponent(this.collection)}`, { method: 'POST', body: JSON.stringify(this.body) });
    }
    if (this.operation === 'update') {
      const id = this.filters.id;
      const body = typeof this.body === 'object' && this.body !== null ? this.body : {};
      if (!id) {
        const idsFilter = this.filters.__inId;
        if (typeof idsFilter === 'string') {
          return request(`/data/${encodeURIComponent(this.collection)}/bulk`, {
            method: 'PATCH',
            body: JSON.stringify({ ids: idsFilter.split(','), patch: body }),
          });
        }
        return { data: null, error: { message: 'An id filter is required for updates.' } };
      }
      const result = await request(`/data/${encodeURIComponent(this.collection)}/${encodeURIComponent(String(id))}`, { method: 'PATCH', body: JSON.stringify(body) });
      if (this.single && result.data?.data) result.data = result.data.data;
      return result;
    }
    return { data: null, error: { message: 'Delete operations are not available.' } };
  }

  then<TResult1 = { data: any; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export const api = {
  from(collection: string) { return new QueryBuilder(collection); },
  channel(_name: string) {
    return {
      on(_event: string, _filter: object, _callback: (payload: { new: unknown }) => void) { return this; },
      subscribe() { return this; },
    };
  },
  removeChannel(_channel: unknown) { return Promise.resolve(); },
};
