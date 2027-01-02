'use client';

import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, getAccessToken } from '@/services/api';

export default function TeacherTrainingPage() {
  const [programs, setPrograms] = useState<any[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', qualification: '', subject: '', experienceYears: '1' });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<any[]>('/teacher-training').then(setPrograms).catch(() => setPrograms([]));
    if (getAccessToken()) {
      authed<any[]>('/teacher-training/my/applications').then(setApps).catch(() => setApps([]));
    }
  }, []);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setErr(null);
    setMsg(null);
    try {
      await authed(`/teacher-training/${selectedId}/apply`, {
        method: 'POST',
        body: JSON.stringify({ ...form, experienceYears: Number(form.experienceYears) }),
      });
      setMsg('Application submitted!');
      setSelectedId(null);
      const list = await authed<any[]>('/teacher-training/my/applications').catch(() => []);
      setApps(list);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Users className="h-6 w-6 text-primary" /> Teacher Training Program
          </h1>
          <p className="text-sm text-ink-muted">Apply to join EngineersGuru educator cohorts.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {programs.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold">{p.title}</h2>
              <p className="mt-1 text-xs text-ink-muted">{p.description}</p>
              <p className="mt-2 text-xs"><strong>Eligibility:</strong> {p.eligibility}</p>
              <p className="mt-1 text-xs"><strong>Schedule:</strong> {p.schedule}</p>
              <button type="button" onClick={() => setSelectedId(p.id)} className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">
                Apply Now
              </button>
            </div>
          ))}
        </div>

        {selectedId && (
          <form onSubmit={apply} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
            <input required placeholder="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            <input required placeholder="Phone (10 digits)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            <input required placeholder="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            <input required placeholder="Primary Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            <input required type="number" step="0.5" placeholder="Experience (years)" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            {err && <p className="sm:col-span-2 text-xs font-semibold text-danger">{err}</p>}
            <button type="submit" className="sm:col-span-2 rounded-lg bg-accent py-2.5 text-sm font-bold text-white">Submit Application</button>
          </form>
        )}
        {msg && <p className="text-sm font-semibold text-success">{msg}</p>}

        {apps.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 text-sm font-bold">My Applications</h2>
            {apps.map((a) => (
              <div key={a.id} className="flex justify-between py-2 text-xs">
                <span>{a.programTitle}</span>
                <span className="font-bold capitalize">{a.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
