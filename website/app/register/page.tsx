'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, safeNextPath } from '@/services/api';

export default function Register() {
  const [f, setF] = useState({ fullName: '', email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [nextPath, setNextPath] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(safeNextPath(params.get('next')));
  }, []);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (f.password.length < 8) {
      setMsg('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const r: any = await api('/auth/register', { method: 'POST', body: JSON.stringify(f) });
      sessionStorage.setItem('access', r.accessToken);
      if (r.user) sessionStorage.setItem('user', JSON.stringify(r.user));
      window.location.href = nextPath || '/select-exam';
    } catch (e: any) {
      setMsg(e.message || 'Could not register.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-7 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-extrabold text-ink dark:text-white">PrepArena</p>
            <p className="text-[11px] text-ink-muted">Create your free student account</p>
          </div>
        </div>

        <form onSubmit={go} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink dark:text-slate-200">Full Name</label>
            <input
              required
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
              placeholder="e.g. Rahul Sharma"
              value={f.fullName}
              onChange={(e) => setF({ ...f, fullName: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink dark:text-slate-200">Email</label>
            <input
              required
              type="email"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
              placeholder="e.g. rahul@example.com"
              value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink dark:text-slate-200">Password (min 8 chars)</label>
            <div className="relative">
              <input
                required
                minLength={8}
                type={showPw ? 'text' : 'password'}
                className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
                placeholder="Create a strong password"
                value={f.password}
                onChange={(e) => setF({ ...f, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-2.5 text-ink-muted"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {msg && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-danger">
              {msg}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {busy ? 'Creating account…' : 'Create Account'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="text-center text-xs text-ink-muted">
          Already have an account?{' '}
          <Link
            href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login'}
            className="font-bold text-primary hover:underline"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
