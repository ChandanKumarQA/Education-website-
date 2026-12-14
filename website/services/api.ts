const BASE = process.env.NEXT_PUBLIC_API_URL!;

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

export async function api<T>(path: string, opts: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, ...init } = opts;
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.message?.toString() || 'Request failed');
  return body as T;
}

export interface Course { id: string; title: string; description?: string; pricePaise: number }
export const listCourses = () => api<Course[]>('/courses');
export const login = (email: string, password: string) =>
  api<{ accessToken: string; refreshToken: string; user: { id: string; fullName: string; role: string } }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export const token = () => (typeof window === 'undefined' ? undefined : sessionStorage.getItem('access') ?? undefined);
export const authed = <T,>(path: string, init: RequestInit = {}) => api<T>(path, { ...init, token: token() });
