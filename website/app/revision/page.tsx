'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookOpen, Calculator, FileText, RotateCcw, XCircle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateIST, getAccessToken } from '@/services/api';

type Tab = 'incorrect' | 'bookmarked' | 'skipped' | 'formulas' | 'notes';

export default function SmartRevisionPage() {
  const [tab, setTab] = useState<Tab>('incorrect');
  const [subjectId, setSubjectId] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);

  async function load() {
    if (!getAccessToken()) {
      setLoggedIn(false);
      setLoading(false);
      return;
    }
    setLoggedIn(true);
    setLoading(true);
    try {
      const qs = subjectId ? `?subjectId=${encodeURIComponent(subjectId)}` : '';
      const res = await authed<any>(`/ecosystem/revision${qs}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [subjectId]);

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-black">
              <RotateCcw className="h-6 w-6 text-primary" /> Smart Revision System
            </h1>
            <p className="text-sm text-ink-muted">Your incorrect notebook, bookmarked questions, skipped items, formula sheets &amp; saved notes.</p>
          </div>
          {loggedIn && data?.subjects?.length > 0 && (
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900">
              <option value="">All Subjects</option>
              {data.subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </div>

        {!loggedIn ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-bold">Sign in to access your personal Smart Revision notebook.</p>
            <Link href="/login?next=/revision" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white">Sign In</Link>
          </div>
        ) : loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {[
                { id: 'incorrect', label: `Incorrect (${data?.incorrect?.length || 0})`, icon: XCircle },
                { id: 'bookmarked', label: `Bookmarked (${data?.bookmarked?.length || 0})`, icon: Bookmark },
                { id: 'skipped', label: `Unattempted (${data?.skipped?.length || 0})`, icon: BookOpen },
                { id: 'formulas', label: `Formulas (${data?.formulas?.length || 0})`, icon: Calculator },
                { id: 'notes', label: `Saved Notes (${data?.savedNotes?.length || 0})`, icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id as Tab)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${tab === t.id ? 'bg-primary text-white shadow' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>

            {tab === 'incorrect' && (
              <div className="space-y-3">
                {(data?.incorrect || []).length === 0 ? (
                  <div className="rounded-2xl border bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">No incorrect questions saved yet.</div>
                ) : data.incorrect.map((q: any) => (
                  <div key={q.id} className="rounded-2xl border border-red-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-[10px] font-bold uppercase text-danger">{q.subjectName || 'General'} · {q.topicName || 'Topic'} · {formatDateIST(q.attemptedAt)}</p>
                    <p className="mt-1.5 text-sm font-bold">{q.content?.en?.stem || q.code}</p>
                    <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs dark:bg-emerald-950/30">
                      <p className="font-bold text-success">Correct: {Array.isArray(q.answer?.value) ? q.answer.value.join(', ') : q.answer?.value}</p>
                      <p className="mt-1">{q.explanation?.en || ''}</p>
                      {q.formulaText && <p className="mt-1 font-mono font-bold text-primary">Formula: {q.formulaText}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'bookmarked' && (
              <div className="space-y-3">
                {(data?.bookmarked || []).length === 0 ? (
                  <div className="rounded-2xl border bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">No bookmarked questions yet. Use the Bookmark button while practising!</div>
                ) : data.bookmarked.map((b: any) => (
                  <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-[10px] font-bold uppercase text-amber-600">{b.subjectName || 'General'} · {b.topicName || ''}</p>
                    <p className="mt-1 text-sm font-bold">{b.content?.en?.stem || b.title}</p>
                  </div>
                ))}
              </div>
            )}

            {tab === 'skipped' && (
              <div className="space-y-3">
                {(data?.skipped || []).length === 0 ? (
                  <div className="rounded-2xl border bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">No skipped questions recorded yet.</div>
                ) : data.skipped.map((q: any) => (
                  <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-[10px] font-bold uppercase text-amber-600">{q.subjectName || 'General'} · Skipped {formatDateIST(q.seenAt)}</p>
                    <p className="mt-1 text-sm font-bold">{q.content?.en?.stem || q.code}</p>
                  </div>
                ))}
              </div>
            )}

            {tab === 'formulas' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {(data?.formulas || []).length === 0 ? (
                  <div className="col-span-full rounded-2xl border bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">No formula entries yet.</div>
                ) : data.formulas.map((f: any) => (
                  <div key={f.id} className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-[10px] font-bold uppercase text-primary">{f.subjectName || 'Engineering'}</p>
                    <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 font-mono text-sm font-extrabold text-primary dark:bg-slate-800">{f.formulaText}</p>
                    <p className="mt-2 text-xs text-ink-muted">{f.stem}</p>
                  </div>
                ))}
              </div>
            )}

            {tab === 'notes' && (
              <div className="space-y-3">
                {(data?.savedNotes || []).length === 0 ? (
                  <div className="rounded-2xl border bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">No saved study notes yet. <Link href="/study-notes" className="font-bold text-primary underline">Browse Study Notes →</Link></div>
                ) : data.savedNotes.map((n: any) => (
                  <Link key={n.id} href="/study-notes" className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-sm font-bold">{n.title}</p>
                    <p className="text-xs text-ink-muted">{n.subjectName} · {n.noteType}</p>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
