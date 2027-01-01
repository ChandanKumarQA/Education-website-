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
