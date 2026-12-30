'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  Clock,
  Crown,
  Flame,
  GraduationCap,
  Library,
  PlayCircle,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, formatDuration, formatINR } from '@/services/api';

function ExamDetailInner() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = params?.slug || '';
  const branchParam = searchParams?.get('branch') || '';

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const qs = branchParam ? `?branch=${encodeURIComponent(branchParam)}` : '';
        const res = await api<any>(`/public/exams/${encodeURIComponent(slug)}${qs}`);
        setData(res);
      } catch (e: any) {
        setErr(e?.message || 'Exam not found');
      } finally {
        setLoading(false);
      }
    })();
  }, [slug, branchParam]);

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <Link href="/exams" className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> All Exams
        </Link>

        {loading && <div className="h-60 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}

        {err && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-danger">
            {err}
          </div>
        )}

        {!loading && data && (
          <>
            <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-8">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-100">
                {data.exam.categoryName}
                {data.activeBranch ? ` · ${data.activeBranch.code} (${data.activeBranch.name})` : ''}
              </p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">
                {data.exam.name} {data.activeBranch ? `— ${data.activeBranch.name}` : ''}
              </h1>
              {data.exam.description && (
                <p className="mt-2 max-w-3xl text-sm text-indigo-100">{data.exam.description}</p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/pass" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-primary">
                  <Crown className="h-4 w-4" /> Unlock All Tests with Pass
                </Link>
              </div>
            </section>

            {/* Branch Switcher */}
            {data.branches?.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-ink-muted">Branch:</span>
                <Link
                  href={`/exams/${slug}`}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    !data.activeBranch ? 'bg-primary text-white' : 'bg-white border border-slate-200 text-ink-muted dark:border-slate-700 dark:bg-slate-900'
                  }`}
                >
                  All Branches
                </Link>
                {data.branches.map((b: any) => (
                  <Link
                    key={b.id}
                    href={`/exams/${slug}?branch=${encodeURIComponent(b.code)}`}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      data.activeBranch?.code === b.code ? 'bg-primary text-white' : 'bg-white border border-slate-200 text-ink-muted dark:border-slate-700 dark:bg-slate-900'
                    }`}
                  >
                    {b.code} — {b.name}
                  </Link>
                ))}
              </div>
            )}

            {/* Syllabus Subjects */}
            {data.syllabus?.length > 0 && (
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="flex items-center gap-2 text-base font-extrabold">
                  <BookOpen className="h-5 w-5 text-primary" /> Syllabus Subjects
                </h2>
                <div className="flex flex-wrap gap-2">
                  {data.syllabus.map((s: any, idx: number) => (
                    <span key={`${s.id}-${idx}`} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800">
                      {s.name}{s.stageLabel ? ` (${s.stageLabel})` : ''}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Courses */}
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <GraduationCap className="h-5 w-5 text-primary" /> Courses ({data.courses?.length || 0})
              </h2>
              {data.courses?.length === 0 ? (
                <p className="text-xs text-ink-muted">No published courses mapped yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.courses.map((c: any) => (
                    <Link
                      key={c.id}
                      href={`/courses/${c.id}`}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {c.branchCode && (
                            <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">{c.branchCode}</span>
                          )}
                          {c.demoLecturesCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <PlayCircle className="h-3 w-3" /> {c.demoLecturesCount} Free Demo
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold">{c.title}</h3>
                        <p className="text-[11px] text-ink-muted">
                          {c.teacherName || 'PrepArena Faculty'} · {c.totalLectures} lectures · {formatDuration(c.totalDurationSec)}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                        <span className="font-black">{c.pricePaise === 0 ? 'FREE' : formatINR(c.pricePaise)}</span>
                        <span className="font-bold text-primary">View Syllabus →</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Test Series */}
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <ClipboardCheck className="h-5 w-5 text-primary" /> Test Series ({data.testSeries?.length || 0})
              </h2>
              {data.testSeries?.length === 0 ? (
                <p className="text-xs text-ink-muted">No published test series mapped yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.testSeries.map((ts: any) => (
                    <Link
                      key={ts.id}
                      href={`/test-series/${ts.id}`}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            {ts.branchCode || 'All Branches'}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ts.accessType === 'FREE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {ts.accessType}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold">{ts.title}</h3>
                        <p className="text-[11px] text-ink-muted">
                          {ts.totalTests} tests · {ts.freeTests} free · {ts.paidTests} paid · {ts.validityDays || 365}d validity
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                        <span className="font-black">{ts.discountPricePaise > 0 ? formatINR(ts.discountPricePaise) : 'FREE'}</span>
                        <span className="font-bold text-primary">Open Series →</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Free Mock Tests */}
            {data.freeMocks?.length > 0 && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-extrabold">
                  <Flame className="h-5 w-5 text-accent" /> Free Mock Tests
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {data.freeMocks.map((t: any) => (
                    <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-[11px] text-ink-muted">{t.seriesTitle}</p>
                      <h3 className="mt-0.5 text-sm font-bold">{t.title}</h3>
                      <p className="mt-1 flex items-center gap-2 text-[11px] text-ink-muted">
                        <Clock className="h-3.5 w-3.5" /> {t.durationMin}m · {t.questionCount} Qs
                      </p>
                      <Link href={`/exam/${t.id}`} className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-accent py-2 text-xs font-bold text-white">
                        Start Free Test →
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Study Notes & Books */}
            {(data.notes?.length > 0 || data.books?.length > 0) && (
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {data.notes?.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><BookOpen className="h-4 w-4 text-primary" /> Study Notes</h3>
                    <ul className="space-y-2 text-xs">
                      {data.notes.map((n: any) => (
                        <li key={n.id} className="flex justify-between rounded bg-slate-50 px-3 py-2 dark:bg-slate-800">
                          <span className="font-semibold">{n.title}</span>
                          <span className="uppercase text-ink-muted">{n.accessType}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {data.books?.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><Library className="h-4 w-4 text-primary" /> Books</h3>
                    <ul className="space-y-2 text-xs">
                      {data.books.map((b: any) => (
                        <li key={b.id} className="flex justify-between rounded bg-slate-50 px-3 py-2 dark:bg-slate-800">
                          <span className="font-semibold">{b.title}</span>
                          <span className="font-bold text-primary">{b.accessType === 'free' ? 'FREE' : formatINR(b.pricePaise)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function ExamDetailPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs text-ink-muted">Loading exam overview…</div>}>
      <ExamDetailInner />
    </Suspense>
  );
}
