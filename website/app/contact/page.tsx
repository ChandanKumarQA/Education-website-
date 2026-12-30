'use client';

import { useState } from 'react';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api } from '@/services/api';

export default function ContactPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    orderRef: '',
    subject: '',
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setSubmittedId(null);
    try {
      const res = await api<{ ok: boolean; inquiry: { id: string } }>('/public/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSubmittedId(res.inquiry.id.slice(0, 8).toUpperCase());
      setForm({ fullName: '', email: '', mobile: '', orderRef: '', subject: '', message: '' });
    } catch (ex: any) {
      setErr(ex.message || 'Could not submit inquiry');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 pb-10">
        <section className="rounded-2xl bg-gradient-to-br from-secondary to-primary p-6 text-white shadow-lg">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
            <Mail className="h-4 w-4" /> Support
          </p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Contact Us</h1>
          <p className="mt-1 text-sm text-indigo-100">
            Account, course, test series, ya Pass ke baare me koi bhi sawal ho — neeche form bharein, aapki inquiry seedha database me track hoti hai.
          </p>
        </section>

        {submittedId && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            Inquiry received! Reference ID: <span className="font-mono">{submittedId}</span>. Support team jald reply karegi.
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
              <label className="mb-1 block text-xs font-bold">Order ID (Optional)</label>
              <input value={form.orderRef} onChange={(e) => setForm({ ...form, orderRef: e.target.value })} placeholder="If payment/course related" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Subject *</label>
            <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Issue accessing GATE EC Test Series" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Message *</label>
            <textarea required rows={4} minLength={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Describe your query in detail..." className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white disabled:opacity-60">
            <Send className="h-4 w-4" /> {busy ? 'Sending...' : 'Submit Inquiry'}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
