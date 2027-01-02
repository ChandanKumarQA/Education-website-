'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Compass,
  Cpu,
  Crown,
  Flame,
  GraduationCap,
  HelpCircle,
  Library,
  Newspaper,
  PlayCircle,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import ExamIcon from '@/components/ExamIcon';
import { api, computeDiscountPercent, formatDateIST, formatDuration, formatINR, getAccessToken, getStoredUser, resolveMediaUrl } from '@/services/api';
import { branchUrlSegment } from '@/lib/seo';

interface OverviewPayload {
  visibility: Record<string, any>;
  stats: {
    examsCount?: number;
    coursesCount?: number;
    testSeriesCount?: number;
    testsCount?: number;
    booksCount?: number;
    attemptsCount?: number;
    selectionsCount?: number;
  } | null;
  banners: Array<{ id: string; title: string; subtitle: string; ctaLabel: string; linkUrl: string }>;
  categories: Array<{ id: string; name: string; slug: string; examsCount: number }>;
  exams: Array<{
    id: string;
    name: string;
    slug: string;
    shortName: string;
    categoryName: string;
    categorySlug: string;
    isPopular: boolean;
    isUpcoming: boolean;
    logoUrl?: string | null;
  }>;
  engineeringCombos: Array<{
    examId: string;
    examName: string;
    examSlug: string;
    examShort: string;
    branchId: string;
    branchCode: string;
    branchName: string;
  }>;
  popularCourses: Array<{
    id: string;
    title: string;
    description: string;
    thumbnailUrl?: string;
    pricePaise: number;
    originalPricePaise: number;
    validityDays: number;
    validityLabel?: string;
    discountPercent?: number;
    totalLectures: number;
    recordedVideos: number;
    liveClassesCount: number;
    totalDurationSec: number;
    languages?: string[];
    teacherName?: string;
    examName?: string;
    examSlug?: string;
    branchCode?: string;
    demoLecturesCount: number;
  }>;
  popularTestSeries: Array<{
    id: string;
    title: string;
    description: string;
    thumbnailUrl?: string;
    accessType: string;
    totalTests: number;
    freeTests: number;
    paidTests: number;
    fullMockTests: number;
    subjectTests: number;
    chapterTests: number;
    languages?: string[];
    discountPricePaise: number;
    originalPricePaise: number;
    discountPercent?: number;
    validityDays: number;
    validityLabel?: string;
    examName?: string;
    examSlug?: string;
    branchCode?: string;
  }>;
  freeMockTests: Array<{
    id: string;
    title: string;
    durationMin: number;
    questionCount: number;
    negativeMarks: number;
    seriesTitle: string;
    examName?: string;
    branchCode?: string;
  }>;
  liveClasses: Array<{
    id: string;
    title: string;
    startsAt: string;
    teacherName?: string;
    courseId: string;
    courseTitle: string;
  }>;
  pypPapers: Array<{
    id: string;
    title: string;
    year: number;
    shift?: string;
    examName: string;
    examSlug: string;
    testId?: string;
    accessType: string;
  }>;
  books: Array<{
    id: string;
    title: string;
    author?: string;
    coverUrl?: string;
    bookCategory?: string;
    badgeLabel?: string;
    accessType: string;
    originalPricePaise?: number;
    pricePaise: number;
    discountPercent?: number;
    validityLabel?: string;
    pages: number;
  }>;
  notes: Array<{ id: string; title: string; noteType: string; accessType: string; thumbnailUrl?: string }>;
  currentAffairs: Array<{
    id: string;
    category: string;
    title: string;
    summary: string;
    publishedOn: string;
    thumbnailUrl?: string;
    accessType?: string;
    originalPricePaise?: number;
    pricePaise?: number;
    validityLabel?: string;
    discountPercent?: number;
  }>;
  selections: Array<{ id: string; studentName: string; year: number; rankLabel: string; postName: string; testimonial: string }>;
  passPlans: Array<{
    id: string;
    planVersionId: string;
    name: string;
    description: string;
    isRecommended: boolean;
    pricePaise: number;
    originalPricePaise: number;
    validityDays: number;
  }>;
}

const DEFAULT_ORDER = [
  'exams',
  'courses',
  'testSeries',
  'engineeringHub',
  'liveClasses',
  'books',
  'pyp',
  'currentAffairs',
  'quizzes',
  'pass',
  'selections',
  'faq',
];

const FAQS = [
  {
    q: 'Can I explore EngineersGuru exams, courses and syllabus without logging in?',
    a: 'Yes. The entire public catalog — exam details, syllabus, course previews, test-series breakdowns, books metadata, and current affairs — is open in Guest Mode. Login is only required to enroll, save progress, or attempt restricted tests.',
  },
  {
    q: 'Which engineering exams are supported on EngineersGuru?',
    a: 'EngineersGuru supports SSC JE (Civil, Mechanical, Electrical), RRB JE (Civil, Mechanical, Electrical, Electronics), GATE (ECE, EE, ME, CE, CSE, IN), State JE/AE, and PSU Technical examinations.',
  },
  {
    q: 'Are demo courses and tests clearly labelled?',
    a: 'Yes. All sample/demo courses and test series are explicitly tagged as [DEMO] / Sample Content so you can distinguish them from live production batches and official previous year papers.',
  },
  {
    q: 'How does EngineersGuru Pass work across website, Android and iOS?',
    a: 'EngineersGuru Pass unlocks eligible mock test series, previous year papers, practice sets, and study notes on your account across web, Android, and iOS through a single unified backend.',
  },
];

export default function HomePage() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [passStatus, setPassStatus] = useState<{ state: string; daysLeft: number } | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [examTab, setExamTab] = useState('all');
  const [courseTab, setCourseTab] = useState('all');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const accessToken = getAccessToken();
      const storedUser = getStoredUser();
      const adminFlag = storedUser?.role === 'admin' || storedUser?.role === 'super_admin';
      const res = await api<OverviewPayload>('/public/overview', accessToken ? { token: accessToken } : {});
      setData(res);
      if (accessToken) {
        setLoggedIn(true);
        setIsAdmin(adminFlag);
        api<any>('/pass/me', { token: accessToken })
          .then(setPassStatus)
          .catch(() => null);
      } else {
        setLoggedIn(false);
        setIsAdmin(false);
      }
    } catch (e: any) {
      setError(e?.message || 'Unable to connect to the EngineersGuru API server.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const onLogout = () => {
      setLoggedIn(false);
      setIsAdmin(false);
      setPassStatus(null);
    };
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  const filteredExams = useMemo(() => {
    if (!data) return [];
    return data.exams
      .filter((e) => (examTab === 'all' ? true : e.categorySlug === examTab))
      .slice(0, 12);
  }, [data, examTab]);

  const filteredCourses = useMemo(() => {
    if (!data) return [];
    if (courseTab === 'all') return data.popularCourses.slice(0, 8);
    const kw = courseTab.toLowerCase();
    return data.popularCourses
      .filter(
        (c) =>
          c.title.toLowerCase().includes(kw) ||
          String(c.examName || '').toLowerCase().includes(kw) ||
          String(c.branchCode || '').toLowerCase().includes(kw),
      )
      .slice(0, 8);
  }, [data, courseTab]);

  const v = data?.visibility || {};
  const order: string[] = Array.isArray(v.sectionOrder) && v.sectionOrder.length > 0 ? v.sectionOrder : DEFAULT_ORDER;

  const sectionRenderers: Record<string, () => React.ReactNode> = {
    exams: () =>
      data && (
        <section id="section-exams" key="exams" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-secondary dark:text-white sm:text-2xl">Popular Exams</h2>
              <p className="text-xs text-ink-muted">Explore syllabus, exam patterns, courses and mock tests for every category.</p>
            </div>
            <Link href="/exams" className="text-xs font-bold text-primary hover:underline">Explore All Exams →</Link>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button type="button" onClick={() => setExamTab('all')} className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold ${examTab === 'all' ? 'bg-primary text-white' : 'border border-slate-200 bg-white text-ink-muted dark:border-slate-700 dark:bg-slate-900'}`}>All</button>
            {data.categories.map((cat) => (
              <button key={cat.id} type="button" onClick={() => setExamTab(cat.slug)} className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold ${examTab === cat.slug ? 'bg-primary text-white' : 'border border-slate-200 bg-white text-ink-muted dark:border-slate-700 dark:bg-slate-900'}`}>
                {cat.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {filteredExams.map((ex) => (
              <Link key={ex.id} href={`/exams/${ex.slug}`} className="group flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-2.5 transition group-hover:scale-105">
                  <ExamIcon
                    name={ex.name}
                    shortName={ex.shortName}
                    slug={ex.slug}
                    categorySlug={ex.categorySlug}
                    logoUrl={ex.logoUrl}
                    size="md"
                  />
                </div>
                <p className="line-clamp-1 text-sm font-extrabold text-ink dark:text-white">{ex.shortName || ex.name}</p>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-muted">{ex.categoryName}</p>
              </Link>
            ))}
          </div>
        </section>
      ),

    courses: () =>
      data && (
        <section id="section-courses" key="courses" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black text-secondary dark:text-white sm:text-2xl">
                <GraduationCap className="h-6 w-6 text-primary" /> Top Courses &amp; Complete Study Material
              </h2>
              <p className="text-xs text-ink-muted">Branch-wise recorded lectures, live classes, PDFs and syllabus previews.</p>
            </div>
            <Link href="/courses" className="text-xs font-bold text-primary hover:underline">View All Courses →</Link>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[
              ['all', 'All Courses'],
              ['SSC JE', 'SSC JE'],
              ['RRB JE', 'RRB JE'],
              ['GATE', 'GATE'],
              ['PSU', 'PSU Technical'],
            ].map(([k, label]) => (
              <button key={k} type="button" onClick={() => setCourseTab(k)} className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold ${courseTab === k ? 'bg-secondary text-white dark:bg-primary' : 'border border-slate-200 bg-white text-ink-muted dark:border-slate-700 dark:bg-slate-900'}`}>
                {label}
              </button>
            ))}
          </div>
          {filteredCourses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-700 dark:bg-slate-900">
              No courses found under this tab yet. <Link href="/courses" className="font-bold text-primary underline">Browse all courses</Link>.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredCourses.map((c) => {
                const isDemo = c.title.startsWith('[DEMO]');
                return (
                  <div key={c.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      {c.thumbnailUrl ? (
                        <img src={resolveMediaUrl(c.thumbnailUrl)} alt={c.title} loading="lazy" className="h-36 w-full object-cover" />
                      ) : (
                        <div className="flex h-36 items-center justify-center bg-gradient-to-br from-indigo-50 to-teal-50 text-primary dark:from-slate-800 dark:to-slate-800">
                          <PlayCircle className="h-11 w-11" />
                        </div>
                      )}
                      <div className="space-y-2 p-4">
                        <div className="flex flex-wrap gap-1.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.pricePaise === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {c.pricePaise === 0 ? 'FREE' : 'PREMIUM'}
                          </span>
                          {isDemo && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              DEMO
                            </span>
                          )}
                          {c.examName && (
                            <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                              {c.examName}{c.branchCode ? ` · ${c.branchCode}` : ''}
                            </span>
                          )}
                        </div>
                        <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">{c.title}</h3>
                        <p className="flex items-center gap-1 text-[11px] text-ink-muted">
                          <UserCheck className="h-3.5 w-3.5 shrink-0" /> {c.teacherName || 'EngineersGuru Faculty'}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {c.recordedVideos || c.totalLectures} videos · {c.liveClassesCount || 0} live · {formatDuration(c.totalDurationSec)} · {(c.languages || ['EN', 'HI']).map((l) => l.toUpperCase()).join('/')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                      <div>
                        {computeDiscountPercent(c.originalPricePaise, c.pricePaise) > 0 && (
                          <div className="flex items-center gap-1 text-[10px]">
                            <span className="text-slate-400 line-through">{formatINR(c.originalPricePaise)}</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              ({c.discountPercent || computeDiscountPercent(c.originalPricePaise, c.pricePaise)}% OFF)
                            </span>
                          </div>
                        )}
                        <p className="text-sm font-black">
                          {c.pricePaise === 0 ? 'FREE' : formatINR(c.pricePaise)}
                          {c.validityLabel ? <span className="text-[11px] font-bold"> for {c.validityLabel}</span> : null}
                        </p>
                      </div>
                      <Link href={`/courses/${c.id}`} className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white hover:bg-primary-dark">
                        View Course
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ),

    testSeries: () =>
      data && (
        <section id="section-testSeries" key="testSeries" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black text-secondary dark:text-white sm:text-2xl">
                <ClipboardCheck className="h-6 w-6 text-emerald-600" /> Popular Test Series
              </h2>
              <p className="text-xs text-ink-muted">Full-length mocks, subject-wise tests, chapter-wise tests and previous year papers.</p>
            </div>
            <Link href="/test-series" className="text-xs font-bold text-primary hover:underline">Explore All Test Series →</Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.popularTestSeries.slice(0, 8).map((ts) => {
              const isDemo = ts.title.startsWith('[DEMO]');
              return (
                <div key={ts.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-500 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                  <div className="space-y-2.5">
                    {ts.thumbnailUrl && (
                      <img src={resolveMediaUrl(ts.thumbnailUrl)} alt={ts.title} loading="lazy" className="h-28 w-full rounded-xl object-cover" />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
                        <ClipboardCheck className="h-5 w-5" />
                      </div>
                      <div className="flex gap-1">
                        {isDemo && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">DEMO</span>}
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ts.accessType === 'FREE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {ts.accessType === 'FREE' ? 'FREE' : 'PASS'}
                        </span>
                      </div>
                    </div>
                    <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">{ts.title}</h3>
                    <p className="text-[11px] font-semibold text-primary">
                      {ts.totalTests} Total Tests · <span className="text-emerald-600">{ts.freeTests} Free</span>
                    </p>
                    <div className="space-y-0.5 rounded-xl bg-slate-50 p-2.5 text-[11px] text-ink-muted dark:bg-slate-800">
                      <p>Full Mocks: <strong>{ts.fullMockTests}</strong> · Subject: <strong>{ts.subjectTests}</strong> · Chapter: <strong>{ts.chapterTests}</strong></p>
                      <p>Languages: {(ts.languages || ['en', 'hi']).map((l) => l.toUpperCase()).join(', ')}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div>
                      {computeDiscountPercent(ts.originalPricePaise, ts.discountPricePaise) > 0 && (
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className="text-slate-400 line-through">{formatINR(ts.originalPricePaise)}</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            ({ts.discountPercent || computeDiscountPercent(ts.originalPricePaise, ts.discountPricePaise)}% OFF)
                          </span>
                        </div>
                      )}
                      <p className="text-sm font-black">
                        {ts.accessType === 'FREE' || Number(ts.discountPricePaise || 0) === 0 ? 'FREE' : formatINR(ts.discountPricePaise)}
                        {ts.validityLabel ? <span className="text-[11px] font-bold"> for {ts.validityLabel}</span> : null}
                      </p>
                    </div>
                    <Link href={`/test-series/${ts.id}`} className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                      View Test Series
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ),

    engineeringHub: () =>
      data && (
        <section id="section-engineeringHub" key="engineeringHub" className="scroll-mt-32 rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-primary-dark p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                <Cpu className="h-3.5 w-3.5" /> Engineering Hub
              </p>
              <h2 className="mt-2 text-2xl font-black">Dedicated Preparation for Technical Aspirants</h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-300">
                Branch-wise video lectures, PDF notes, chapter-wise quizzes, PYQs, subject-wise &amp; full-length MCQ / MSQ / NAT mock tests.
              </p>
            </div>
            <Link href="/engineering" className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-secondary hover:bg-indigo-50">
              Open Engineering Hub →
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7">
            {data.engineeringCombos.map((cb) => (
              <Link
                key={`${cb.examId}-${cb.branchId}`}
                href={`/exams/${cb.examSlug}/${branchUrlSegment(cb.examSlug, cb.branchCode)}`}
                className="rounded-xl border border-white/15 bg-white/10 p-3 transition hover:bg-white/20"
              >
                <p className="text-xs font-extrabold text-white">{cb.examShort || cb.examName} {cb.branchCode}</p>
                <p className="mt-0.5 truncate text-[10px] text-indigo-200">{cb.branchName}</p>
              </Link>
            ))}
          </div>
        </section>
      ),

    liveClasses: () =>
      data && (
        <section id="section-liveClasses" key="liveClasses" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl font-black text-secondary dark:text-white">
              <Radio className="h-5 w-5 text-red-500" /> Free &amp; Upcoming Live Classes
            </h2>
            <Link href={loggedIn ? '/dashboard/student/live-classes' : '/courses'} className="text-xs font-bold text-primary hover:underline">
              Explore Classes →
            </Link>
          </div>
          {data.liveClasses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-ink-muted dark:border-slate-700 dark:bg-slate-900">
              No live classes scheduled right now. Explore recorded demo lectures in <Link href="/courses" className="font-bold text-primary underline">Courses</Link>.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {data.liveClasses.map((lc) => (
                <Link key={lc.id} href={`/courses/${lc.courseId}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">
                    <Radio className="h-3 w-3" /> {formatDateIST(lc.startsAt)}
                  </span>
                  <h3 className="mt-2 text-sm font-bold">{lc.title}</h3>
                  <p className="mt-1 text-[11px] text-ink-muted">{lc.teacherName || 'Faculty'} · {lc.courseTitle}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      ),

    books: () =>
      data && v.showBooks !== false && (
        <section id="section-books" key="books" className="scroll-mt-32 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold"><Library className="h-5 w-5 text-primary" /> Popular Books &amp; E-Books</h2>
              <Link href="/books" className="text-xs font-bold text-primary hover:underline">All Books →</Link>
            </div>
            {data.books.length === 0 ? (
              <p className="text-xs text-ink-muted">No books published yet.</p>
            ) : (
              data.books.slice(0, 4).map((b) => {
                const isFree = b.accessType === 'free' || Number(b.pricePaise || 0) === 0;
                const pct = b.discountPercent || computeDiscountPercent(b.originalPricePaise, b.pricePaise);
                return (
                  <Link key={b.id} href="/books" className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs hover:bg-primary/5 dark:bg-slate-800">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {b.coverUrl ? (
                        <img src={resolveMediaUrl(b.coverUrl)} alt={b.title} loading="lazy" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[9px] font-bold uppercase text-primary">
                          {b.bookCategory || 'BOOK'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-bold">{b.title}</p>
                        <p className="text-[11px] text-ink-muted">{b.author || 'EngineersGuru'} · {b.pages || 0} pages</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {pct > 0 && !isFree && (
                        <p className="text-[10px] font-extrabold text-emerald-600">↓{pct}% <span className="font-normal text-slate-400 line-through">{formatINR(b.originalPricePaise)}</span></p>
                      )}
                      <span className={`text-xs font-black ${isFree ? 'text-emerald-600' : 'text-ink dark:text-white'}`}>
                        {isFree ? 'FREE' : formatINR(b.pricePaise)}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold"><BookOpen className="h-5 w-5 text-primary" /> Study Notes &amp; Formula Sheets</h2>
              <Link href="/study-notes" className="text-xs font-bold text-primary hover:underline">All Notes →</Link>
            </div>
            {data.notes.length === 0 ? (
              <p className="text-xs text-ink-muted">No study notes published yet.</p>
            ) : (
              data.notes.slice(0, 4).map((n) => (
                <Link key={n.id} href="/study-notes" className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs hover:bg-primary/5 dark:bg-slate-800">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {n.thumbnailUrl ? (
                      <img src={resolveMediaUrl(n.thumbnailUrl)} alt={n.title} loading="lazy" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-primary dark:bg-slate-900">
                        <BookOpen className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold">{n.title}</p>
                      <p className="text-[11px] capitalize text-ink-muted">{n.noteType}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    {(n.accessType || 'free').toUpperCase()}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>
      ),

    pyp: () =>
      data && (
        <section id="section-pyp" key="pyp" className="scroll-mt-32 space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-black"><BookOpen className="h-5 w-5 text-primary" /> Previous Year Question Papers</h2>
            <Link href="/previous-papers" className="text-xs font-bold text-primary hover:underline">All PYPs →</Link>
          </div>
          {data.pypPapers.length === 0 ? (
            <p className="text-xs text-ink-muted">Browse published mock tests &amp; practice papers inside <Link href="/previous-papers" className="font-bold text-primary underline">Previous Papers</Link>.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {data.pypPapers.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{p.title}</p>
                    <p className="text-[11px] text-ink-muted">{p.examName} · {p.year}{p.shift ? ` · ${p.shift}` : ''}</p>
                  </div>
                  <Link href={p.testId ? `/exam/${p.testId}` : `/exams/${p.examSlug}`} className="shrink-0 rounded-lg bg-primary px-3 py-1.5 font-bold text-white">
                    Open
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      ),

    currentAffairs: () =>
      data && v.showCurrentAffairs !== false && (
        <section id="section-currentAffairs" key="currentAffairs" className="scroll-mt-32 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-black text-secondary dark:text-white">
              <Newspaper className="h-5 w-5 text-primary" /> Daily Current Affairs
            </h2>
            <Link href="/current-affairs" className="text-xs font-bold text-primary hover:underline">Read All →</Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {data.currentAffairs.slice(0, 3).map((ca) => {
              const isFree = !ca.accessType || ca.accessType === 'free' || Number(ca.pricePaise || 0) === 0;
              const pct = ca.discountPercent || computeDiscountPercent(ca.originalPricePaise, ca.pricePaise);
              return (
                <Link key={ca.id} href="/current-affairs" className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    {ca.thumbnailUrl && (
                      <img src={resolveMediaUrl(ca.thumbnailUrl)} alt={ca.title} loading="lazy" className="mb-2.5 h-28 w-full rounded-xl object-cover" />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold uppercase text-primary">{ca.category} · {formatDateIST(ca.publishedOn)}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${isFree ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {isFree ? 'FREE' : String(ca.accessType).toUpperCase()}
                      </span>
                    </div>
                    <h3 className="mt-1 line-clamp-2 text-sm font-bold">{ca.title}</h3>
                    {ca.summary && <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{ca.summary}</p>}
                  </div>
                  {(pct > 0 || !isFree) && (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {pct > 0 && (
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className="text-slate-400 line-through">{formatINR(ca.originalPricePaise)}</span>
                          <span className="font-bold text-emerald-600">({pct}% OFF)</span>
                        </div>
                      )}
                      <p className="text-xs font-black">
                        {isFree ? 'FREE' : formatINR(ca.pricePaise)}
                        {ca.validityLabel ? <span className="font-bold"> for {ca.validityLabel}</span> : null}
                      </p>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      ),

    quizzes: () =>
      data && (
        <section id="section-quizzes" key="quizzes" className="scroll-mt-32 space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { icon: Flame, title: 'Free Daily Quizzes', desc: 'Current affairs, GK & subject quizzes with instant solutions.', href: '/quizzes', cta: 'Play Free Quizzes', color: 'text-orange-600 bg-orange-50' },
              { icon: Target, title: 'Subject-Wise Practice', desc: 'Drill weak topics with explanations and accuracy tracking.', href: '/practice', cta: 'Start Practicing', color: 'text-primary bg-indigo-50' },
              { icon: TrendingUp, title: 'Rank Predictor', desc: 'Estimate rank & cutoff ranges across exams (illustrative).', href: '/rank-predictor', cta: 'Check Estimate', color: 'text-emerald-600 bg-emerald-50' },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link key={card.title} href={card.href} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-base font-extrabold">{card.title}</h3>
                    <p className="mt-1 text-xs text-ink-muted">{card.desc}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-primary">{card.cta} <ArrowRight className="h-3.5 w-3.5" /></span>
                </Link>
              );
            })}
          </div>

          {v.showFreeMocks !== false && data.freeMockTests.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold">Try Free Mock Tests Now (No Login Required to Preview)</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {data.freeMockTests.slice(0, 3).map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">{t.title}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                        <Clock className="h-3 w-3" /> {t.durationMin}m · {t.questionCount} Qs
                      </p>
                    </div>
                    <Link href={`/exam/${t.id}`} className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white">Start</Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ),

    pass: () =>
      data && v.showPassPlans !== false && data.passPlans.length > 0 && (
        <section id="section-pass" key="pass" className="scroll-mt-32 rounded-3xl bg-gradient-to-r from-primary-dark via-primary to-emerald-600 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Crown className="h-4 w-4" /> EngineersGuru Pass
              </p>
              <h2 className="mt-1 text-2xl font-black">One Pass for All Competitive Exams</h2>
            </div>
            <Link href="/pass" className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-primary hover:bg-indigo-50">
              Compare All Plans →
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.passPlans.map((p) => (
              <div key={p.planVersionId} className={`flex flex-col justify-between rounded-2xl p-4 ${p.isRecommended ? 'bg-white text-ink shadow-xl ring-2 ring-amber-400' : 'bg-white/10 text-white backdrop-blur'}`}>
                <div>
                  <p className="text-sm font-extrabold">{p.name}</p>
                  <p className={`text-[11px] ${p.isRecommended ? 'text-ink-muted' : 'text-indigo-100'}`}>{p.validityDays} Days Validity</p>
                  <p className="mt-2 text-2xl font-black">{formatINR(p.pricePaise)}</p>
                </div>
                <Link href={`/pass?plan=${encodeURIComponent(p.planVersionId)}`} className={`mt-3 inline-flex justify-center rounded-lg py-2 text-xs font-bold ${p.isRecommended ? 'bg-primary text-white' : 'bg-white text-secondary'}`}>
                  Get Pass →
                </Link>
              </div>
            ))}
          </div>
        </section>
      ),

    selections: () =>
      data && v.showSelections !== false && (
        <section id="section-selections" key="selections" className="scroll-mt-32 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-black text-secondary dark:text-white">
              <Trophy className="h-5 w-5 text-amber-500" /> Student Success Stories
            </h2>
            <Link href="/selections" className="text-xs font-bold text-primary hover:underline">See All →</Link>
          </div>
          {data.selections.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-ink-muted dark:border-slate-700 dark:bg-slate-900">
              Verified student stories will appear here as soon as Admin publishes consent-verified selections.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {data.selections.slice(0, 3).map((s) => (
                <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-sm italic text-ink-muted">“{s.testimonial}”</p>
                  <p className="mt-3 text-sm font-extrabold">{s.studentName}</p>
                  <p className="text-[11px] font-semibold text-primary">{s.postName} · {s.rankLabel} ({s.year})</p>
                </div>
              ))}
            </div>
          )}
        </section>
      ),

    faq: () => (
      <section id="section-faq" key="faq" className="scroll-mt-32 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-xl font-black text-secondary dark:text-white">
          <HelpCircle className="h-5 w-5 text-primary" /> Frequently Asked Questions
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {FAQS.map((item, i) => (
            <div key={item.q} className="py-3">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                aria-expanded={openFaq === i}
                className="flex w-full items-center justify-between text-left text-sm font-bold text-ink dark:text-white"
              >
                <span>{item.q}</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === i && (
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    ),
  };

  return (
    <AppShell>
      <div className="space-y-10 pb-8">
        {/* Admin Offer Strip */}
        {data && v.showOfferBanner !== false && v.offerBannerText && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm">
            <span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4" /> {v.offerBannerText}</span>
            <Link href={v.offerBannerLink || '/pass'} className="rounded-lg bg-white/20 px-3 py-1 hover:bg-white/30">View Offer →</Link>
          </div>
        )}

        {/* Expired Pass Strip (Logged-in only) */}
        {passStatus?.state === 'expired' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-danger">
            <span>Your EngineersGuru Pass has expired. Renew to continue premium access.</span>
            <Link href="/pass" className="rounded-lg bg-danger px-3 py-1.5 font-bold text-white">Renew Pass</Link>
          </div>
        )}

        {/* Hero Section (Always renders crisp immediate content!) */}
        <section className="overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-emerald-50 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 sm:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
                <Award className="h-3.5 w-3.5" /> Learn. Practice. Crack It.
              </span>
              <h1 className="text-3xl font-black leading-tight tracking-tight text-secondary dark:text-white sm:text-5xl">
                Crack Your Dream Govt. &amp; Engineering Exam
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
                Get exam-level mock tests, live classes, previous year papers, practice questions and study notes for SSC, Railway, GATE, PSU &amp; State Exams — all in one place.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/test-series" className="inline-flex items-center gap-2 rounded-xl border border-emerald-600 bg-white px-6 py-3 text-sm font-bold text-emerald-700 hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-400">
                  Explore Test Series
                </Link>
              </div>
              {isAdmin && data?.stats && (
                <div className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3">
                  {[
                    ['Active Exams', data.stats.examsCount ?? data.exams.length],
                    ['Published Courses', data.stats.coursesCount ?? data.popularCourses.length],
                    ['Published Tests', data.stats.testsCount ?? 0],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="rounded-xl border border-slate-200 bg-white/80 p-3 dark:border-slate-700 dark:bg-slate-800/80">
                      <p className="text-xl font-black text-secondary dark:text-white">{val}</p>
                      <p className="text-[11px] font-medium text-ink-muted">{label}</p>
                    </div>
                  ))}
                </div>
              )}
              {isAdmin && data?.stats && (
                <p className="text-[10px] text-ink-muted">Live platform counts from PostgreSQL database (Admin only).</p>
              )}
            </div>

            {/* Clean Original SVG Student / Learning Illustration */}
            <div className="hidden lg:col-span-5 lg:flex lg:justify-center">
              <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-br from-primary to-emerald-500 p-6 text-white shadow-2xl">
                <div className="space-y-4 rounded-2xl bg-white/10 p-5 backdrop-blur">
                  <div className="flex items-center gap-3">
                    <img src="/app-icon.png" alt="EngineersGuru Competitive Exam Prep" className="h-12 w-12 rounded-xl shadow" />
                    <div>
                      <p className="text-sm font-black">EngineersGuru Portal</p>
                      <p className="text-[11px] text-indigo-100">Web · Android · iOS Synced</p>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    {[
                      [ShieldCheck, 'MCQ, MSQ & NAT Test Engine'],
                      [Users, 'SSC JE · RRB JE · GATE · PSU'],
                      [GraduationCap, 'Demo Videos & Syllabus Preview'],
                    ].map(([Icon, text]: any) => (
                      <div key={text} className="flex items-center gap-2 rounded-lg bg-white/15 px-3 py-2 font-semibold">
                        <Icon className="h-4 w-4 text-amber-300" /> {text}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Loading / Error States for Public Catalog */}
        {loading && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-60 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-danger dark:border-red-900/50 dark:bg-red-950/30">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Unable to load public catalog</p>
                  <p className="mt-1 text-xs opacity-90">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={load}
                className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-4 py-2 text-xs font-bold text-white hover:opacity-90"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          </div>
        )}

        {/* Dynamic Admin-Ordered Homepage Sections */}
        {!loading && data && order.map((key) => sectionRenderers[key]?.() ?? null)}
      </div>
    </AppShell>
  );
}
