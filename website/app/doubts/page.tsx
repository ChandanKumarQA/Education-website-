'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircleQuestion, Send } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateIST, getAccessToken } from '@/services/api';

export default function DoubtsPage() {
  const [doubts, setDoubts] = useState<any[]>([]);
  const [subject, setSubject] = useState('Quantitative Aptitude');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  async function load() {
    if (!getAccessToken()) {
      setSignedIn(false);
      return;
    }
    setSignedIn(true);
    authed<any[]>('/doubts').then(setDoubts).catch((e) => setError(e.message));
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await authed('/doubts', { method: 'POST', body: JSON.stringify({ subjectLabel: subject, body }) });
      setBody('');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <MessageCircleQuestion className="h-6 w-6 text-primary" /> Doubt Support
          </h1>
          <p className="text-sm text-ink-muted">Free quota: 2 doubts/day · Pass holders: 10 doubts/day with teacher auto-assignment.</p>
        </div>

        {!signedIn ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm">Sign in to ask doubts and track teacher replies.</p>
            <Link href="/login" className="mt-3 inline-block rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Sign in</Link>
          </div>
        ) : (
          <>
            <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <select value={subject} onChange={(e) => setSubject(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800">
                {['Quantitative Aptitude', 'Reasoning', 'General Awareness', 'English', 'Technical'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <textarea
                rows={3}
                required
                minLength={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Describe your question clearly (minimum 10 characters)..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {error && <p className="text-xs font-semibold text-danger">{error}</p>}
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-dark">
                <Send className="h-3.5 w-3.5" /> Submit Doubt
              </button>
            </form>

            <div className="space-y-3">
              {doubts.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-primary">{d.subjectLabel}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold capitalize dark:bg-slate-800">
                      {d.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium">{d.body}</p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {formatDateIST(d.createdAt)} {d.assigneeName ? `· Assigned to ${d.assigneeName}` : ''}
                  </p>
                  {d.replies?.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      {d.replies.map((r: any, idx: number) => (
                        <div key={idx} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800">
                          <p className="font-bold">{r.senderName} ({r.senderRole})</p>
                          <p className="mt-1">{r.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
