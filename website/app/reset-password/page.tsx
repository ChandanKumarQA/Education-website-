'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/services/api';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const r = await api<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setMsg(r.message);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4 dark:bg-slate-950">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-extrabold">Reset Password</h1>
        <input
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Reset token from email"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <input
          required
          type="password"
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (8+ chars, letter + digit)"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        {msg && <p className="text-xs font-semibold text-success">{msg}</p>}
        {err && <p className="text-xs font-semibold text-danger">{err}</p>}
        <button type="submit" className="w-full rounded-lg bg-primary py-2.5 text-sm font-bold text-white hover:bg-primary-dark">
          Update Password
        </button>
        <Link href="/login" className="block text-center text-xs font-semibold text-primary hover:underline">
          ← Back to Login
        </Link>
      </form>
    </div>
  );
}
