'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const r = await api<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMsg(r.message);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4 dark:bg-slate-950">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-extrabold">Forgot Password</h1>
        <p className="text-xs text-ink-muted">Enter your registered email to receive a 30-minute single-use reset link.</p>
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        {msg && <p className="text-xs font-semibold text-success">{msg}</p>}
        {err && <p className="text-xs font-semibold text-danger">{err}</p>}
        <button type="submit" className="w-full rounded-lg bg-primary py-2.5 text-sm font-bold text-white hover:bg-primary-dark">
          Send Reset Link
        </button>
        <Link href="/login" className="block text-center text-xs font-semibold text-primary hover:underline">
          ← Back to Login
        </Link>
      </form>
    </div>
  );
}
