const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    msg: string,
    public code?: string,
  ) {
    super(msg);
  }
}

export async function api<T>(
  path: string,
  opts: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, ...init } = opts;
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message?.toString() || 'Request failed';
    throw new ApiError(res.status, msg, body.code);
  }
  return body as T;
}

export interface SessionUser {
  id: string;
  fullName: string;
  email?: string;
  mobile?: string;
  role: string;
}

export interface Course {
  id: string;
  title: string;
  description?: string;
  pricePaise: number;
  thumbnailUrl?: string;
}

export const getAccessToken = () =>
  typeof window === 'undefined' ? undefined : sessionStorage.getItem('access') ?? undefined;

export const token = getAccessToken;

export const getStoredUser = (): SessionUser | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem('user');
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
};

export const clearSession = () => {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem('access');
  sessionStorage.removeItem('refresh');
  sessionStorage.removeItem('user');
};

export const authed = <T,>(path: string, init: RequestInit = {}) =>
  api<T>(path, { ...init, token: getAccessToken() });

export const listCourses = () => api<Course[]>('/courses');

export const login = (email: string, password: string) =>
  api<{ accessToken: string; refreshToken: string; user: SessionUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

export function formatINR(paise: number | string | null | undefined): string {
  const num = Number(paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDateIST(dateInput?: string | null): string {
  if (!dateInput) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(dateInput));
  } catch {
    return dateInput;
  }
}
