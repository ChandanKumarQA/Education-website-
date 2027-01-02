'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Cpu,
  GraduationCap,
  Layers,
  Loader2,
  Package,
  PlayCircle,
  Star,
  Target,
  Zap,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api, authed, computeDiscountPercent, getAccessToken, resolveMediaUrl } from '@/services/api';

function inr(paise: number | string | null | undefined) {
  const n = Number(paise || 0) / 100;
  return n === 0 ? 'Free' : `₹${n.toLocaleString('en-IN')}`;
}

function fmtDur(sec: number | null | undefined) {
  const s = Number(sec || 0);
  if (!s) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function EngineeringHubPage() {
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const [data, setData] = useState<any>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [syllabus, setSyllabus] = useState<any[]>([]);
  const [filteredCourses, setFilteredCourses] = useState<any[]>([]);
  const [filteredSeries, setFilteredSeries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [filterErr, setFilterErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Pagination states
  const [examPage, setExamPage] = useState(1);
  const [syllabusPage, setSyllabusPage] = useState(1);
  const [coursesPage, setCoursesPage] = useState(1);
  const [seriesPage, setSeriesPage] = useState(1);
  const examPageSize = 6;
  const syllabusPageSize = 9;
  const coursesPageSize = 8;
  const seriesPageSize = 6;

  useEffect(() => {
    (async () => {
      try {
        const ov = await api<any>('/engineering/overview');
        setData(ov);
        setFilteredCourses(ov.popularCourses || []);
        setFilteredSeries(ov.recommendedTestSeries || []);
        if (ov.exams?.length) {
          setSelectedExamId(ov.exams[0].id);
        }
      } catch (e: any) {
        setFilterErr(e?.message || 'Could not load engineering catalog.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedExamId) return;
    let active = true;
    setFiltering(true);
    setFilterErr(null);
    setSyllabusPage(1);
    setCoursesPage(1);
    setSeriesPage(1);

    const qs = new URLSearchParams();
    qs.set('examId', selectedExamId);
    if (selectedBranchId) qs.set('branchId', selectedBranchId);

    Promise.all([
      api<any[]>(`/engineering/syllabus?${qs.toString()}`),
      api<any[]>(`/engineering/courses?${qs.toString()}`),
      api<any[]>(`/engineering/test-series?${qs.toString()}`),
    ])
      .then(([syl, cs, ts]) => {
        if (!active) return;
        setSyllabus(Array.isArray(syl) ? syl : []);
        setFilteredCourses(Array.isArray(cs) ? cs : []);
        setFilteredSeries(Array.isArray(ts) ? ts : []);
      })
      .catch((e: any) => {
        if (!active) return;
        setFilterErr(e?.message || 'Could not load exam content. Please retry.');
      })
      .finally(() => {
        if (active) setFiltering(false);
      });

    return () => {
      active = false;
    };
  }, [selectedExamId, selectedBranchId]);

  function selectExam(examId: string, branchId = '', scroll = true) {
    setSelectedExamId(examId);
    setSelectedBranchId(branchId);
    if (scroll) {
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }

  async function buyPackage(pkgId: string) {
    setMsg(null);
    if (!getAccessToken()) {
      window.location.href = '/login';
      return;
    }
    try {
      const res = await authed<any>(`/engineering/packages/${pkgId}/orders`, { method: 'POST' });
      setMsg(`Order ${res.orderId} created (${inr(res.finalAmountPaise)}).`);
    } catch (e: any) {
      setMsg(e.message || 'Payment gateway is not configured yet.');
    }
  }

  const exams = data?.exams || [];
  const activeExam = exams.find((e: any) => e.id === selectedExamId);
  const availableBranches = activeExam?.branches || data?.branches || [];
  const activeBranch = availableBranches.find((b: any) => b.id === selectedBranchId);

  const pagedExams = exams.slice((examPage - 1) * examPageSize, examPage * examPageSize);
  const pagedSyllabus = syllabus.slice((syllabusPage - 1) * syllabusPageSize, syllabusPage * syllabusPageSize);
  const pagedCourses = filteredCourses.slice((coursesPage - 1) * coursesPageSize, coursesPage * coursesPageSize);
  const pagedSeries = filteredSeries.slice((seriesPage - 1) * seriesPageSize, seriesPage * seriesPageSize);

  return (
    <AppShell>
      <div className="space-y-8 pb-10">
        {/* Hero */}
        <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                <Cpu className="h-3.5 w-3.5" /> Engineering Competitive Exams
              </p>
              <h1 className="text-2xl font-black sm:text-3xl">
                SSC JE, GATE, RRB JE &amp; Technical Govt. Exam Hub
              </h1>
              <p className="text-sm text-indigo-100">
                100% admin-driven Exam → Branch → Subject → Chapter → Topic hierarchy with MCQ, MSQ &amp; NAT test engine, video courses, notes &amp; exam packages.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/engineering/my-learning" className="rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-primary hover:bg-indigo-50">
                My Learning
              </Link>
              <Link href="/practice" className="rounded-xl border border-white/40 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10">
                Daily Practice ({data?.practiceQuestionsCount ?? 0}+ Qs)
              </Link>
            </div>
          </div>
        </section>

        {msg && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-warning dark:border-amber-900 dark:bg-amber-950/40">
            {msg}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
          </div>
        ) : (
          <>
            {/* Dynamic Exam Selector Cards (paginated so selected results sit right below!) */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold">Choose Your Engineering Exam</h2>
                <span className="text-xs text-ink-muted">Click any exam or branch chip to open its syllabus, courses &amp; test series</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pagedExams.map((ex: any) => {
                  const active = ex.id === selectedExamId;
                  return (
                    <div
                      key={ex.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => selectExam(ex.id, '', true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectExam(ex.id, '', true);
                        }
                      }}
                      className={`cursor-pointer rounded-xl border p-5 text-left shadow-card transition ${
                        active
                          ? 'border-primary bg-primary-light/50 ring-2 ring-primary/30 dark:bg-primary/15'
                          : 'border-slate-200 bg-white hover:border-primary/40 dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-extrabold text-primary">
                          {ex.shortName || ex.name}
                        </span>
                        <span className="text-[11px] font-semibold text-ink-muted">
                          {ex.coursesCount} courses · {ex.testSeriesCount} series
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-base font-bold">{ex.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-muted dark:text-slate-400">{ex.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {(ex.branches || []).map((b: any) => {
                          const bActive = active && selectedBranchId === b.id;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectExam(ex.id, b.id, true);
                              }}
                              className={`rounded px-2 py-0.5 text-[10px] font-bold transition ${
                                bActive
                                  ? 'bg-primary text-white'
                                  : 'bg-slate-100 text-slate-700 hover:bg-primary hover:text-white dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {b.code}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <PaginationBar
                page={examPage}
                pageSize={examPageSize}
                totalItems={exams.length}
                onPageChange={setExamPage}
                compact
                label="engineering exams"
              />
            </section>

            {/* Selected Exam Results Anchor */}
            <div ref={resultsRef} id="engineering-results" className="scroll-mt-24 space-y-6">
              {activeExam && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-indigo-50/70 px-5 py-3.5 dark:border-primary/40 dark:bg-primary/10">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Selected Engineering Exam</p>
                    <h2 className="flex flex-wrap items-center gap-2 text-lg font-black text-secondary dark:text-white">
                      {activeExam.name}
                      {activeBranch ? <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-white">{activeBranch.code}</span> : null}
                      {filtering && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {filteredCourses.length} courses · {filteredSeries.length} test series · {syllabus.length} syllabus subjects
                    </p>
                  </div>
                  {activeExam.slug && (
                    <Link
                      href={`/exams/${activeExam.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark"
                    >
                      View Full {activeExam.shortName || activeExam.name} Page <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              )}

              {filterErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">
                  {filterErr}
                </div>
              )}

              {/* Dynamic Branch Filter Pills */}
              {availableBranches.length > 0 && (
                <section className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">Branch:</span>
                  <button
                    type="button"
                    onClick={() => setSelectedBranchId('')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      !selectedBranchId ? 'bg-primary text-white' : 'border border-slate-200 bg-white text-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    All Branches
                  </button>
                  {availableBranches.map((b: any) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBranchId(b.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        selectedBranchId === b.id ? 'bg-primary text-white' : 'border border-slate-200 bg-white text-ink hover:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {b.code} — {b.name}
                    </button>
                  ))}
                </section>
              )}

              {/* Courses */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold">
                    <GraduationCap className="h-5 w-5 text-primary" /> Courses ({filteredCourses.length})
                  </h2>
                  <Link href="/courses" className="text-xs font-bold text-primary hover:underline">All Courses →</Link>
                </div>
                {filtering ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[1, 2, 3, 4].map((i) => <div key={i} className="h-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
                  </div>
                ) : filteredCourses.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-6 text-center text-xs text-ink-muted">No courses published for this exam/branch filter yet.</p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {pagedCourses.map((c: any) => {
                        const pct = c.discountPercent || computeDiscountPercent(c.originalPricePaise, c.pricePaise);
                        return (
                          <Link
                            key={c.id}
                            href={`/engineering/courses/${c.id}`}
                            className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                          >
                            {c.thumbnailUrl && (
                              <img src={resolveMediaUrl(c.thumbnailUrl)} alt={c.title} className="mb-3 h-32 w-full rounded-lg object-cover" />
                            )}
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-primary">
                              <span>{c.examShort || 'Engineering'}{c.branchCode ? ` · ${c.branchCode}` : ''}</span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{c.courseType}</span>
                            </div>
                            <h3 className="mt-2 line-clamp-2 text-sm font-bold">{c.title}</h3>
                            <p className="mt-1 text-[11px] text-ink-muted">{c.teacherName || 'EngineersGuru Faculty'}</p>
                            <div className="mt-2 flex items-center gap-3 text-[11px] text-ink-muted">
                              <span>{c.totalLectures || 0} lectures</span>
                              <span>{fmtDur(c.totalDurationSec)}</span>
                              {Number(c.ratingCount) > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-bold text-warning">
                                  <Star className="h-3 w-3 fill-current" /> {c.ratingAvg}
                                </span>
                              )}
                            </div>
                            <div className="mt-auto space-y-0.5 pt-3">
                              {pct > 0 && (
                                <div className="flex items-center gap-1.5 text-[11px]">
                                  <span className="text-slate-400 line-through">{inr(c.originalPricePaise)}</span>
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400">({pct}% OFF)</span>
                                </div>
                              )}
                              <p className="text-base font-black text-accent">
                                {inr(c.pricePaise)}
                                {c.validityLabel ? <span className="text-xs font-bold text-ink dark:text-white"> for {c.validityLabel}</span> : null}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                    <PaginationBar
                      page={coursesPage}
                      pageSize={coursesPageSize}
                      totalItems={filteredCourses.length}
                      onPageChange={setCoursesPage}
                      compact
                      label="courses"
                    />
                  </>
                )}
              </section>

              {/* Test Series */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold">
                    <ClipboardCheck className="h-5 w-5 text-accent" /> Test Series ({filteredSeries.length})
                  </h2>
                  <Link href="/test-series" className="text-xs font-bold text-primary hover:underline">All Test Series →</Link>
                </div>
                {filtering ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
                  </div>
                ) : filteredSeries.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-6 text-center text-xs text-ink-muted">No test series published for this exam/branch filter yet.</p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {pagedSeries.map((ts: any) => {
                        const pct = ts.discountPercent || computeDiscountPercent(ts.originalPricePaise, ts.discountPricePaise);
                        return (
                          <div key={ts.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                            <div>
                              {ts.thumbnailUrl && (
                                <img src={resolveMediaUrl(ts.thumbnailUrl)} alt={ts.title} className="mb-3 h-28 w-full rounded-lg object-cover" />
                              )}
                              <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                                <span className="text-primary">{ts.examShort || 'TECH'}{ts.branchCode ? ` · ${ts.branchCode}` : ''}</span>
                                <span className={`rounded px-1.5 py-0.5 ${ts.accessType === 'FREE' ? 'bg-green-100 text-success' : 'bg-indigo-100 text-primary'}`}>
                                  {ts.accessType}
                                </span>
                              </div>
                              <h3 className="mt-2 text-sm font-bold">{ts.title}</h3>
                              <p className="mt-1 text-[11px] text-ink-muted">{ts.stageLabel || ts.seriesType} · {ts.testsCount} tests</p>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div>
                                {pct > 0 && (
                                  <p className="text-[10px]">
                                    <span className="text-slate-400 line-through">{inr(ts.originalPricePaise)}</span>{' '}
                                    <span className="font-bold text-emerald-600">({pct}% OFF)</span>
                                  </p>
                                )}
                                <span className="text-sm font-extrabold">
                                  {ts.accessType === 'FREE' || Number(ts.discountPricePaise || 0) === 0 ? 'Free' : inr(ts.discountPricePaise)}
                                </span>
                              </div>
                              <Link href={`/test-series/${ts.id}`} className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white hover:bg-primary-dark">
                                Explore Tests
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <PaginationBar
                      page={seriesPage}
                      pageSize={seriesPageSize}
                      totalItems={filteredSeries.length}
                      onPageChange={setSeriesPage}
                      compact
                      label="test series"
                    />
                  </>
                )}
              </section>

              {/* Dynamic Syllabus (only subjects mapped to selected exam + branch!) */}
              {!filtering && syllabus.length > 0 && (
                <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-extrabold">
                      <Layers className="h-5 w-5 text-primary" />
                      {activeExam?.shortName || 'Exam'} Syllabus Subjects
                    </h2>
                    <span className="text-[11px] font-semibold text-ink-muted">
                      Showing {syllabus.length} mapped subjects (Technical, Common &amp; Non-Tech)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {pagedSyllabus.map((s: any, idx: number) => (
                      <div key={`${s.subjectId}-${idx}`} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold">{s.name}</p>
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            s.categoryType === 'technical'
                              ? 'bg-indigo-100 text-primary'
                              : s.categoryType === 'common'
                              ? 'bg-teal-100 text-accent'
                              : 'bg-amber-100 text-warning'
                          }`}>
                            {s.stageLabel || s.categoryType}
                          </span>
                        </div>
                        {s.chapters?.length > 0 && (
                          <p className="mt-1.5 text-[11px] text-ink-muted dark:text-slate-400">
                            {s.chapters.map((c: any) => c.name).join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    page={syllabusPage}
                    pageSize={syllabusPageSize}
                    totalItems={syllabus.length}
                    onPageChange={setSyllabusPage}
                    compact
                    label="subjects"
                  />
                </section>
              )}
            </div>

            {/* Free Mock Tests (MCQ / MSQ / NAT) */}
            {(data?.freeMocks || []).length > 0 && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-extrabold">
                  <Zap className="h-5 w-5 text-warning" /> Free Mock Tests (Try MCQ, MSQ &amp; NAT)
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {data.freeMocks.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-primary">{t.examShort || 'MOCK'}{t.branchCode ? ` · ${t.branchCode}` : ''} · {t.paperStage || 'Mock'}</p>
                        <h3 className="text-sm font-bold">{t.title}</h3>
                        <p className="text-[11px] text-ink-muted">{t.questionCount} Qs · {t.durationMin} min · +{t.marksPerQuestion} / -{t.negativeMarks}</p>
                      </div>
                      <Link href={`/exam/${t.id}`} className="shrink-0 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-dark">
                        Attempt Free
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Packages (1m / 3m / 6m / 12m bundles) */}
            {(data?.packages || []).length > 0 && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-extrabold">
                  <Package className="h-5 w-5 text-primary" /> Exam-Wise &amp; Combined Packages
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {data.packages.map((p: any) => (
                    <div key={p.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                      {p.thumbnailUrl && (
                        <img src={resolveMediaUrl(p.thumbnailUrl)} alt={p.name} className="mb-3 h-32 w-full rounded-lg object-cover" />
                      )}
                      <span className="w-fit rounded bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-accent">
                        {p.validityLabel || `${p.validityDays} Days Validity`}
                      </span>
                      <h3 className="mt-2 text-sm font-bold">{p.name}</h3>
                      <p className="mt-1 text-xs text-ink-muted">{p.description}</p>
                      <div className="mt-auto pt-4">
                        <div className="mb-2 space-y-0.5">
                          {computeDiscountPercent(p.originalPricePaise, p.pricePaise) > 0 && (
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <span className="text-slate-400 line-through">{inr(p.originalPricePaise)}</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                ({p.discountPercent || computeDiscountPercent(p.originalPricePaise, p.pricePaise)}% OFF)
                              </span>
                            </div>
                          )}
                          <p className="text-lg font-black">
                            {inr(p.pricePaise)}
                            {p.validityLabel ? <span className="text-xs font-bold"> for {p.validityLabel}</span> : null}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => buyPackage(p.id)}
                          className="w-full rounded-lg bg-secondary py-2 text-xs font-bold text-white hover:bg-primary dark:bg-primary"
                        >
                          Buy Package
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Recent Lectures & Upcoming Live */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="flex items-center gap-2 text-base font-extrabold">
                  <PlayCircle className="h-5 w-5 text-accent" /> Recently Added Lectures
                </h2>
                {(data?.recentLectures || []).map((l: any) => (
                  <Link key={l.id} href={`/learn/${l.courseId}`} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs hover:border-primary dark:border-slate-800">
                    <div className="min-w-0">
                      <p className="truncate font-bold">{l.title}</p>
                      <p className="truncate text-[11px] text-ink-muted">{l.courseTitle}</p>
                    </div>
                    <span className="ml-2 shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">
                      {l.accessType === 'free' ? 'DEMO' : fmtDur(l.durationSec)}
                    </span>
                  </Link>
                ))}
              </section>

              <section className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="flex items-center gap-2 text-base font-extrabold">
                  <Calendar className="h-5 w-5 text-primary" /> Upcoming Live Classes
                </h2>
                {(data?.upcomingLiveClasses || []).length === 0 ? (
                  <p className="text-xs text-ink-muted">No upcoming live classes scheduled yet.</p>
                ) : (
                  data.upcomingLiveClasses.map((lc: any) => (
                    <div key={lc.id} className="rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                      <p className="font-bold">{lc.title}</p>
                      <p className="text-[11px] text-ink-muted">{lc.teacherName} · {lc.batchName} · {new Date(lc.startsAt).toLocaleString()}</p>
                    </div>
                  ))
                )}
                <div className="flex gap-2 pt-2">
                  <Link href="/dashboard/student/live-classes" className="rounded-lg border px-3 py-1.5 text-xs font-bold hover:border-primary">
                    Open Live Classes
                  </Link>
                  <Link href="/study-notes" className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold hover:border-primary">
                    <BookOpen className="h-3.5 w-3.5" /> Notes
                  </Link>
                  <Link href="/practice" className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold hover:border-primary">
                    <Target className="h-3.5 w-3.5" /> Practice
                  </Link>
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
