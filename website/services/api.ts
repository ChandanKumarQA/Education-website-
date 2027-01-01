export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const BASE = API_BASE;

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
  originalPricePaise?: number;
  validityDays?: number;
  validityLabel?: string;
  discountPercent?: number;
  thumbnailUrl?: string;
}

export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const SESSION_EXPIRY_KEY = 'session_expires_at';
const PROTECTED_PREFIXES = ['/dashboard', '/exam/', '/account', '/my-learning', '/checkout'];

export function saveSession(payload: {
  accessToken: string;
  refreshToken?: string;
  user?: SessionUser | any;
  sessionExpiresAt?: string;
}) {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem('access', payload.accessToken);
  if (payload.refreshToken) {
    sessionStorage.setItem('refresh', payload.refreshToken);
  }
  if (payload.user) {
    sessionStorage.setItem('user', JSON.stringify(payload.user));
  }
  const parsedExpiry = payload.sessionExpiresAt ? Date.parse(payload.sessionExpiresAt) : NaN;
  const expiresAtMs = Number.isFinite(parsedExpiry) ? parsedExpiry : Date.now() + SESSION_TTL_MS;
  sessionStorage.setItem(SESSION_EXPIRY_KEY, String(expiresAtMs));
}

export function getSessionExpiryMs(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(SESSION_EXPIRY_KEY);
  if (!raw) return null;
  const ms = Number(raw);
  return Number.isFinite(ms) ? ms : null;
}

export function isSessionExpired(): boolean {
  if (typeof window === 'undefined') return false;
  const exp = getSessionExpiryMs();
  if (exp === null) return false;
  return Date.now() >= exp;
}

export const getAccessToken = () => {
  if (typeof window === 'undefined') return undefined;
  if (isSessionExpired()) {
    clearSession();
    return undefined;
  }
  return sessionStorage.getItem('access') ?? undefined;
};

export const token = getAccessToken;

export const getStoredUser = (): SessionUser | null => {
  if (typeof window === 'undefined') return null;
  if (isSessionExpired()) {
    clearSession();
    return null;
  }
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
  sessionStorage.removeItem(SESSION_EXPIRY_KEY);
};

export function forceLogout(reason: 'expired' | 'unauthorized' = 'expired') {
  if (typeof window === 'undefined') return;
  clearSession();
  window.dispatchEvent(new CustomEvent('auth:logout', { detail: { reason } }));
  const path = window.location.pathname || '';
  if (PROTECTED_PREFIXES.some((p) => path.startsWith(p))) {
    window.location.href = '/login';
  }
}

let refreshInFlight: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (isSessionExpired()) return null;
  const rt = sessionStorage.getItem('refresh');
  if (!rt) return null;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const r = await api<{
        accessToken: string;
        refreshToken: string;
        sessionExpiresAt?: string;
      }>('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: rt }),
      });
      saveSession({
        accessToken: r.accessToken,
        refreshToken: r.refreshToken,
        sessionExpiresAt: r.sessionExpiresAt,
      });
      return r.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export function startSessionExpiryWatcher(): () => void {
  if (typeof window === 'undefined') return () => {};
  let timer: number | undefined;

  const check = () => {
    const hasAuth = Boolean(sessionStorage.getItem('access') || sessionStorage.getItem('refresh') || sessionStorage.getItem('user'));
    if (!hasAuth) return;
    const exp = getSessionExpiryMs();
    if (exp === null) {
      // Backfill 24h cap for pre-existing sessions created before this update
      sessionStorage.setItem(SESSION_EXPIRY_KEY, String(Date.now() + SESSION_TTL_MS));
      schedule();
      return;
    }
    if (Date.now() >= exp) {
      forceLogout('expired');
    }
  };

  const schedule = () => {
    if (timer) window.clearTimeout(timer);
    const exp = getSessionExpiryMs();
    if (exp === null) return;
    const remaining = exp - Date.now();
    if (remaining <= 0) {
      forceLogout('expired');
      return;
    }
    timer = window.setTimeout(check, Math.min(remaining, 2147483647));
  };

  check();
  schedule();
  const interval = window.setInterval(check, 60_000);
  const onFocus = () => {
    check();
    schedule();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      check();
      schedule();
    }
  };
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    if (timer) window.clearTimeout(timer);
    window.clearInterval(interval);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

export const authed = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
  const hadSession =
    typeof window !== 'undefined' &&
    Boolean(sessionStorage.getItem('access') || sessionStorage.getItem('refresh') || sessionStorage.getItem('user'));

  if (typeof window !== 'undefined' && isSessionExpired()) {
    forceLogout('expired');
    throw new ApiError(401, 'Session expired after 24 hours. Please log in again.');
  }

  try {
    return await api<T>(path, { ...init, token: getAccessToken() });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && !path.startsWith('/auth/')) {
      const nextToken = await refreshAccessToken();
      if (nextToken) {
        return api<T>(path, { ...init, token: nextToken });
      }
      if (hadSession) {
        forceLogout('expired');
      }
    }
    throw err;
  }
};

export const listCourses = () => api<Course[]>('/courses');

export const login = (email: string, password: string) =>
  api<{ accessToken: string; refreshToken: string; sessionExpiresAt?: string; user: SessionUser }>('/auth/login', {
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

/**
 * Formats a UTC ISO timestamp in the user's selected browser timezone
 * e.g. "15 January 2027, 02:30 PM"
 */
export function formatDateTimeUserTZ(dateInput?: string | null): string {
  if (!dateInput) return '—';
  try {
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return dateInput;
    const datePart = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
    const timePart = new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
      .format(d)
      .toUpperCase();
    return `${datePart}, ${timePart}`;
  } catch {
    return dateInput;
  }
}

export function safeNextPath(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  return trimmed;
}

export function computeDiscountPercent(
  originalPaise?: number | string | null,
  sellingPaise?: number | string | null,
): number {
  const orig = Number(originalPaise || 0);
  const price = Number(sellingPaise || 0);
  if (orig <= 0 || orig <= price) return 0;
  return Math.round(((orig - price) / orig) * 100);
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:image/')) return trimmed;
  const origin = API_BASE.replace(/\/api\/v1\/?$/, '');
  if (trimmed.startsWith('/api/v1/')) return `${origin}${trimmed}`;
  return `${API_BASE}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export async function uploadAdminImage(file: File): Promise<{
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  relativePath: string;
}> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  const lower = file.name.toLowerCase();
  const extOk = /\.(png|jpe?g|webp|gif)$/.test(lower);
  if (!allowed.includes(file.type) && !extOk) {
    throw new Error('Only PNG, JPG/JPEG, WEBP, and GIF images are allowed.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image size must be 5 MB or smaller.');
  }
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
  return authed('/admin/v2/images/upload', {
    method: 'POST',
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type,
      base64Data,
    }),
  });
}

export function formatDuration(seconds?: number | null): string {
  const s = Math.max(0, Math.floor(Number(seconds || 0)));
  if (s === 0) return 'Self-paced';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${Math.max(1, m)}m`;
}
