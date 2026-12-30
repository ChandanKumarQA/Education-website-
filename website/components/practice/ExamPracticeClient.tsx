'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, Clock, Flame, Layers, PlayCircle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, getAccessToken } from '@/services/api';

const DIFF_LABEL: Record<number, { label: string; cls: string }> = {
  1: { label: 'Easy', cls: 'bg-emerald-100 text-emerald-700' },
  2: { label: 'Medium', cls: 'bg-amber-100 text-amber-800' },
  3: { label: 'Hard', cls: 'bg-red-100 text-red-700' },
};

export default function ExamPracticeClient({ examSlug, initialData }: { examSlug: string; initialData?: any }) {
  const [data, setData] = useState<any>(initialData || null);
  const [activeSubject, setActiveSubject] = useState('');
  const [activeBranch, setActiveBranch] = useState('');
  const [loading, setLoading] = useState(!initialData);
  const [err, setErr] = useState<string | null>(null);

  async function load(branch?: string) {
    setLoading(true);
    setErr(null);
    try {
      const qs = branch ? `?branch=${encodeURIComponent(branch)}` : '';
      const res = getAccessToken()
        ? await authed<any>(`/practice-hub/exams/${examSlug}${qs}`)
        : await api<any>(`/practice-hub/exams/${examSlug}${qs}`);
      setData(res);
      if (res?.subjects?.[0] && !activeSubject) setActiveSubject(res.subjects[0].slug);
    } catch (e: any) {
      setErr(e.message || 'Unable to load exam practice data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(activeBranch || undefined);
  }, [examSlug, activeBranch]);

  const currentSubject = data?.subjects?.find((s: any) => s.slug === activeSubject) || data?.subjects?.[0] || null;
  const visibleSets = (data?.practiceSets || []).filter(
    (s: any) => !activeSubject || s.subjectSlug === activeSubject,
  );

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
          <Link href="/practice" className="inline-flex items-center gap-1 text-primary hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> All Practice Exams
          </Link>
          {data?.exam?.categoryName && <span>{data.exam.categoryName}</span>}
        </div>

        {err && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-danger">{err}</div>}

        {loading && !data ? (
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : data ? (
          <>
            <section className="rounded-2xl bg-gradient-to-br from-secondary to-primary p-6 text-white shadow-lg">
              <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-200">{data.exam.categoryName}</p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">{data.exam.name} Practice Questions</h1>
              <p className="mt-1 text-sm text-indigo-100">
                Subject-wise chapters, suggested drills &amp; detailed solutions strictly mapped to {data.exam.shortName || data.exam.name}.
              </p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs font-bold">
                <span className="rounded-lg bg-white/15 px-3 py-1.5">{data.totals.subjects} Subjects</span>
                <span className="rounded-lg bg-white/15 px-3 py-1.5">{data.totals.sets} Practice Sets</span>
                <span className="rounded-lg bg-white/15 px-3 py-1.5">{data.totals.questions} Questions</span>
              </div>
            </section>

            {/* Branch Filter Pills (SSC JE, RRB JE, GATE) */}
            {data.branches?.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-ink-muted">Branch:</span>
                <button
                  type="button"
                  onClick={() => { setActiveBranch(''); setActiveSubject(''); }}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${!activeBranch ? 'bg-secondary text-white' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}
                >
                  All Branches
                </button>
                {data.branches.map((b: any) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => { setActiveBranch(b.code); setActiveSubject(''); }}
                    className={`rounded-full px-3 py-1 text-xs font-bold ${activeBranch === b.code ? 'bg-primary text-white' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}
                  >
                    {b.name} ({b.code})
                  </button>
                ))}
              </div>
            )}

            {/* Subject Tabs */}
            <section className="space-y-4">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {(data.subjects || []).map((sub: any) => (
                  <button
                    key={sub.slug}
                    type="button"
                    onClick={() => setActiveSubject(sub.slug)}
                    className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      currentSubject?.slug === sub.slug
                        ? 'bg-primary text-white shadow'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {sub.name} ({sub.questionsCount})
                  </button>
                ))}
              </div>

              {/* Suggested Chapters */}
              {currentSubject && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-lg font-extrabold">
                      <Layers className="h-5 w-5 text-primary" /> Suggested Chapters — {currentSubject.name}
                    </h2>
                    <Link
                      href={`/practice/${data.exam.slug}/${currentSubject.slug}`}
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      View full subject syllabus →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {(currentSubject.chapters || []).map((ch: any) => {
                      const diff = DIFF_LABEL[ch.difficulty] || DIFF_LABEL[2];
                      return (
                        <div
                          key={ch.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${diff.cls}`}>{diff.label}</span>
                              {ch.bestAccuracy !== null && ch.bestAccuracy !== undefined && (
                                <span className="text-[10px] font-bold text-emerald-600">Best: {ch.bestAccuracy}%</span>
                              )}
                            </div>
                            <h3 className="mt-2.5 text-sm font-extrabold">{ch.name}</h3>
                            <p className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
                              <BookOpen className="h-3.5 w-3.5" /> {ch.questionsCount} Questions
                            </p>
                          </div>
                          <div className="mt-4 flex gap-2">
                            <Link
                              href={`/practice/session/${ch.practiceSetId}`}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary py-2 text-xs font-bold text-white hover:bg-primary-dark"
                            >
                              <PlayCircle className="h-3.5 w-3.5" /> Start Practice
                            </Link>
                            <Link
                              href={`/practice/${data.exam.slug}/${currentSubject.slug}/${ch.slug}`}
                              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold hover:border-primary dark:border-slate-700"
                            >
                              Topics
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* All Practice Sets for Subject */}
            {visibleSets.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-extrabold">Practice Sets</h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {visibleSets.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase">
                          {s.isDemo && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">DEMO</span>}
                          <span className="text-emerald-600">{s.accessType}</span>
                        </div>
                        <h3 className="truncate text-sm font-bold">{s.title}</h3>
                        <p className="mt-0.5 flex items-center gap-3 text-[11px] text-ink-muted">
                          <span>{s.questionsCount} Qs</span>
                          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {s.durationMin} mins</span>
                        </p>
                      </div>
                      <Link
                        href={`/practice/session/${s.id}`}
                        className="shrink-0 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
                      >
                        Start <ArrowRight className="inline h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* PYQ Section (clearly labelled demo vs authentic) */}
            {data.pyqSets?.length > 0 && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-extrabold">
                  <Flame className="h-5 w-5 text-amber-500" /> Previous Year Questions (PYQ)
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {data.pyqSets.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
                      <div className="min-w-0">
                        <span className="rounded bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                          {s.isDemo ? 'SAMPLE PYQ-STYLE (DEMO)' : `PYQ ${s.pyqYear || ''}`}
                        </span>
                        <h3 className="mt-1 truncate text-sm font-bold">{s.title}</h3>
                        <p className="text-[11px] text-ink-muted">{s.questionsCount} Qs · {s.durationMin} mins · {s.pyqShift || 'Pattern'}</p>
                      </div>
                      <Link href={`/practice/session/${s.id}`} className="shrink-0 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white">
                        Practise
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
