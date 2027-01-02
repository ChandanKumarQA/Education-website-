'use client';

import { useState } from 'react';
import { Briefcase, CheckCircle2, Send } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api } from '@/services/api';

const ROLES = [
  'Subject Matter Expert — GATE / ESE',
  'Subject Matter Expert — SSC JE / RRB JE',
  'Subject Matter Expert — SSC / Railways / Banking',
  'Educator / Video Instructor',
  'Full-Stack Engineer (Next.js / NestJS)',
  'Mobile Engineer (Flutter)',
  'QA Automation Engineer',
];

export default function CareersPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    roleApplied: ROLES[0],
    experienceYears: '1',
    portfolioUrl: '',
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setAppliedId(null);
    try {
      const res = await api<{ ok: boolean; application: { id: string } }>('/public/careers/apply', {
        method: 'POST',
        body: JSON.stringify({ ...form, experienceYears: Number(form.experienceYears || 0) }),
      });
      setAppliedId(res.application.id.slice(0, 8).toUpperCase());
      setForm({ fullName: '', email: '', mobile: '', roleApplied: ROLES[0], experienceYears: '1', portfolioUrl: '', message: '' });
    } catch (ex: any) {
      setErr(ex.message || 'Could not submit application');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 pb-10">
        <section className="rounded-2xl bg-gradient-to-br from-secondary to-primary p-6 text-white shadow-lg">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
            <Briefcase className="h-4 w-4" /> Careers
          </p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Careers – We Are Hiring</h1>
          <p className="mt-1 text-sm text-indigo-100">
            Join EngineersGuru as an Educator, Subject Matter Expert, or Engineer. Applications are saved directly in PostgreSQL for Admin review.
          </p>
        </section>

        {appliedId && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            Application submitted! Reference ID: <span className="font-mono">{appliedId}</span>.
          </div>
        )}
        {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

        <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">Full Name *</label>
              <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Your full name" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Email Address *</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Mobile (Optional)</label>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="10-digit mobile" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Experience (Years)</label>
              <input type="number" step="0.5" min="0" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Target Role *</label>
            <select value={form.roleApplied} onChange={(e) => setForm({ ...form, roleApplied: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">CV / Portfolio / LinkedIn URL</label>
            <input type="url" value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} placeholder="https://drive.google.com/... or https://linkedin.com/in/..." className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Short Cover Note</label>
            <textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Subjects you teach or stack you build with..." className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white disabled:opacity-60">
            <Send className="h-4 w-4" /> {busy ? 'Submitting...' : 'Submit Application'}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
