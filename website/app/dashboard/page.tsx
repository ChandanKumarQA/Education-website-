'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Layers,
  PlayCircle,
  Plus,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, getAccessToken } from '@/services/api';

function inr(paise: number | string | null | undefined) {
  const n = Number(paise || 0) / 100;
  return n === 0 ? 'Free' : `₹${n.toLocaleString('en-IN')}`;
}

export default function PersonalizedDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(examId?: string, branchId?: string | null) {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (examId) qs.set('examId', examId);
      if (branchId) qs.set('branchId', branchId);
      const res = await authed<any>(`/exam-selection/me/dashboard?${qs.toString()}`);
      if (!res.hasSelection) {
        window.location.href = '/select-exam';
        return;
      }
      setData(res);
    } catch (e: any) {
      setError(e.message || 'Could not load personalized dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!getAccessToken()) {
      window.location.href = '/login';
      return;
    }
    load();
  }, []);

  async function switchExam(selectionId: string) {
    try {
      await authed('/exam-selection/me/switch', {
        method: 'PUT',
        body: JSON.stringify({ selectionId }),
      });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function removeExam(selectionId: string) {
    try {
      const res = await authed<any>(`/exam-selection/me/exams/${selectionId}`, { method: 'DELETE' });
      if (!res.hasSelection) {
        window.location.href = '/select-exam';
        return;
      }
      load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !data?.activeSelection) {
    return (
      <AppShell>
        <div className="rounded-xl border bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-danger">{error || 'Please select your target exam.'}</p>
          <Link href="/select-exam" className="mt-4 inline-block rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white">
            Select Exam
          </Link>
        </div>
      </AppShell>
    );
  }

  const active = data.activeSelection;
  const label = `${active.shortName || active.name}${active.branchCode ? ` ${active.branchCode}` : ''}`;
  const selectedExams = data.selectedExams || [];

  return (
    <AppShell>
      <div className="space-y-7">
        {/* Header: My Selected Exam + Quick Exam Switcher */}
        <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-teal-200">
                My Selected Exam · {active.categoryName}
              </p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">{label} Dashboard</h1>
              <p className="mt-1 text-xs text-indigo-100">
                Showing only courses, test series, lectures, notes & syllabus mapped to <strong>{label}</strong>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/select-exam"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-primary hover:bg-indigo-50"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Change Exam
              </Link>
              <Link
                href="/select-exam?mode=add"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/40 px-4 py-2 text-xs font-bold text-white hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" /> Add Exam
              </Link>
            </div>
          </div>

          {selectedExams.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">Quick Switch:</span>
              {selectedExams.map((se: any) => {
                const isCur = se.examId === active.id && (se.branchId || null) === (active.branchId || null);
                return (
                  <div
                    key={se.id}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      isCur ? 'bg-white text-primary' : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <button type="button" onClick={() => switchExam(se.id)}>
                      {se.examShort || se.examName}{se.branchCode ? ` ${se.branchCode}` : ''}
                    </button>
                    {selectedExams.length > 1 && (
                      <button type="button" onClick={() => removeExam(se.id)} aria-label="Remove exam" className="opacity-70 hover:opacity-100">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Courses */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <GraduationCap className="h-5 w-5 text-primary" /> {label} Courses ({data.courses?.length || 0})
            </h2>
            <Link href="/engineering/my-learning" className="text-xs font-bold text-primary hover:underline">My Purchased Courses →</Link>
          </div>
          {(data.courses || []).length === 0 ? (
            <p className="rounded-xl border border-dashed p-5 text-xs text-ink-muted">No courses mapped to {label} yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.courses.map((c: any) => (
                <Link key={c.id} href={`/engineering/courses/${c.id}`} className="rounded-xl border bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[10px] font-bold uppercase text-primary">{c.courseType}{c.branchCode ? ` · ${c.branchCode}` : ''}</p>
                  <h3 className="mt-1 text-sm font-bold">{c.title}</h3>
                  <p className="mt-1 text-xs text-ink-muted">{c.teacherName || 'EngineersGuru Faculty'} · {c.totalLectures || 0} lectures</p>
                  <p className="mt-2 text-base font-black text-accent">{inr(c.pricePaise)}</p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Test Series & Free Mocks */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <ClipboardCheck className="h-5 w-5 text-accent" /> {label} Test Series ({data.testSeries?.length || 0})
            </h2>
            {(data.testSeries || []).length === 0 ? (
              <p className="rounded-xl border border-dashed p-5 text-xs text-ink-muted">No test series mapped to {label} yet.</p>
            ) : (
              data.testSeries.map((ts: any) => (
                <div key={ts.id} className="flex items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <div className="mb-1 flex items-center gap-1.5">
                      {ts.title?.includes('[DEMO]') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-800">DEMO / SAMPLE</span>
                      )}
                      <span className="text-[10px] font-bold uppercase text-primary">{ts.accessType}</span>
                    </div>
                    <h3 className="text-sm font-bold">{ts.title}</h3>
                    <p className="text-[11px] text-ink-muted">{ts.testsCount} tests · {inr(ts.discountPricePaise)}</p>
                  </div>
                  <Link href="/test-series" className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white">Open</Link>
                </div>
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Zap className="h-5 w-5 text-warning" /> {label} Demo & Free Tests ({data.freeMocks?.length || 0})
            </h2>
            {(data.freeMocks || []).length === 0 ? (
              <p className="rounded-xl border border-dashed p-5 text-xs text-ink-muted">No free mocks mapped to {label} yet.</p>
            ) : (
              data.freeMocks.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <div className="mb-1 flex items-center gap-1.5">
                      {t.title?.includes('[DEMO]') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-800">DEMO</span>
                      )}
                      <span className="text-[10px] font-semibold text-ink-muted">{t.paperStage || 'Mock'}</span>
                    </div>
                    <h3 className="text-sm font-bold">{t.title}</h3>
                    <p className="text-[11px] text-ink-muted">{t.questionCount} Qs · {t.durationMin} min · +{t.marksPerQuestion} / -{t.negativeMarks}</p>
                  </div>
                  <Link href={`/exam/${t.id}`} className="shrink-0 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-bold text-white">Attempt</Link>
                </div>
              ))
            )}
          </section>
        </div>

        {/* Video Lectures & PDF Notes */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="space-y-2.5 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <PlayCircle className="h-5 w-5 text-primary" /> {label} Video Lectures ({data.lectures?.length || 0})
            </h2>
            {(data.lectures || []).length === 0 ? (
              <p className="text-xs text-ink-muted">No lectures mapped yet.</p>
            ) : (
              data.lectures.slice(0, 12).map((l: any) => (
                <Link key={l.id} href={`/learn/${l.courseId}`} className="flex items-start gap-3 rounded-lg border p-2.5 text-xs hover:border-primary dark:border-slate-800">
                  {l.thumbnailUrl ? (
                    <img src={l.thumbnailUrl} alt={l.title} className="h-14 w-24 shrink-0 rounded-md object-cover bg-slate-100" />
                  ) : (
                    <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-primary">
                      <PlayCircle className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(l.title?.includes('[DEMO]') || l.accessType === 'free') && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-800">DEMO</span>
                      )}
                      <span className="text-[10px] font-semibold text-ink-muted">
                        {l.teacherName || 'Demo Instructor'} · {l.durationSec ? `${Math.round(l.durationSec / 60)} min` : 'Preview'}
                      </span>
                    </div>
                    <p className="mt-0.5 font-bold">{l.title}</p>
                    {l.description && <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-muted">{l.description}</p>}
                  </div>
                </Link>
              ))
            )}
          </section>

          <section className="space-y-2.5 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <FileText className="h-5 w-5 text-accent" /> {label} PDF Notes & Books
            </h2>
            {[...(data.notes || []), ...(data.books || [])].length === 0 ? (
              <p className="text-xs text-ink-muted">No study notes or books mapped yet.</p>
            ) : (
              [...(data.notes || []), ...(data.books || [])].slice(0, 6).map((n: any) => (
                <Link key={n.id} href={n.author ? '/books' : '/study-notes'} className="flex items-center justify-between rounded-lg border p-2.5 text-xs hover:border-primary dark:border-slate-800">
                  <span className="font-bold">{n.title}</span>
                  <span className="text-[10px] uppercase text-ink-muted">{n.noteType || 'Book'}</span>
                </Link>
              ))
            )}
          </section>
        </div>

        {/* Relevant Syllabus Subjects (Technical + Common + Non-Tech) */}
        {(data.syllabus || []).length > 0 && (
          <section className="rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
              <Layers className="h-5 w-5 text-primary" /> {label} Syllabus Subjects ({data.syllabus.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {data.syllabus.map((s: any, i: number) => (
                <span key={`${s.subjectId}-${i}`} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800">
                  {s.name} {s.stageLabel ? <em className="text-[10px] text-primary">({s.stageLabel})</em> : null}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Quick Links: PYP, Practice */}
        <div className="flex flex-wrap gap-2">
          <Link href="/practice" className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-4 py-2 text-xs font-bold hover:border-primary dark:border-slate-700 dark:bg-slate-900">
            Practice Questions
          </Link>
          <Link href="/previous-papers" className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-4 py-2 text-xs font-bold hover:border-primary dark:border-slate-700 dark:bg-slate-900">
            <BookOpen className="h-3.5 w-3.5" /> Previous Year Papers ({data.pypPapers?.length || 0})
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
