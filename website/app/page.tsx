'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  Crown,
  ExternalLink,
  Flame,
  GraduationCap,
  Library,
  Newspaper,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, formatDateIST, formatDuration, formatINR, getAccessToken } from '@/services/api';
import { branchUrlSegment } from '@/lib/seo';

interface OverviewPayload {
  visibility: Record<string, any>;
  stats: {
    examsCount?: number;
    coursesCount?: number;
    testSeriesCount?: number;
    testsCount?: number;
    booksCount?: number;
  };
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
    totalLectures: number;
    totalDurationSec: number;
    teacherName?: string;
    examName?: string;
    branchCode?: string;
    demoLecturesCount: number;
  }>;
  popularTestSeries: Array<{
    id: string;
    title: string;
    description: string;
    accessType: string;
    totalTests: number;
    freeTests: number;
    paidTests: number;
    discountPricePaise: number;
    originalPricePaise: number;
    validityDays: number;
    examName?: string;
    branchCode?: string;
  }>;
  freeMockTests: Array<{
    id: string;
    title: string;
    durationMin: number;
    questionCount: number;
    marksPerQuestion: number;
    negativeMarks: number;
    seriesTitle: string;
    examName?: string;
    branchCode?: string;
  }>;
  books: Array<{ id: string; title: string; author?: string; accessType: string; pricePaise: number; pages: number }>;
  notes: Array<{ id: string; title: string; noteType: string; accessType: string }>;
  currentAffairs: Array<{ id: string; category: string; title: string; summary: string; publishedOn: string }>;
  jobNotifications: Array<{ id: string; title: string; organization: string; vacancies: string; applyEnd: string; officialUrl: string; status: string }>;
  selections: Array<{ id: string; studentName: string; year: number; rankLabel: string; postName: string; testimonial: string }>;
  passPlans: Array<{
    id: string;
    planVersionId: string;
    name: string;
    description: string;
    isRecommended: boolean;
    pricePaise: number;
    originalPricePaise: number;
    discountPercent: number;
    validityDays: number;
    benefits: Array<{ key: string; label: string }>;
  }>;
}

export default function HomePage() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [passStatus, setPassStatus] = useState<{ state: string; daysLeft: number; endsAt?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState('all');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api<OverviewPayload>('/public/overview');
      setData(res);
      if (getAccessToken()) {
        api<any>('/pass/me', { token: getAccessToken() })
          .then((p) => setPassStatus(p))
          .catch(() => null);
      }
    } catch (e: any) {
      setError(e.message || 'Unable to connect to the PrepArena API server.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const examsFiltered = useMemo(() => {
    if (!data) return [];
    return data.exams
      .filter((e) => (activeCat === 'all' ? true : e.categorySlug === activeCat))
      .slice(0, 18);
  }, [data, activeCat]);

  const v = data?.visibility || {};

  return (
    <AppShell>
      <div className="space-y-8">
        {loading && (
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-danger">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Unable to load public catalog</p>
                  <p className="mt-1 text-xs opacity-90">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={load}
                className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-3 py-1.5 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          </div>
        )}

        {!loading && data && (
          <>
            {/* Admin-controlled Offer Strip */}
            {v.showOfferBanner !== false && v.offerBannerText && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4" /> {v.offerBannerText}
                </span>
                <Link
                  href={v.offerBannerLink || '/pass'}
                  className="rounded-lg bg-white/20 px-3 py-1 hover:bg-white/30"
                >
                  Explore Offer →
                </Link>
              </div>
            )}

            {/* Logged-in Pass Status Alert */}
            {passStatus?.state === 'expired' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm dark:border-red-900/50 dark:bg-red-950/30">
                <span className="font-semibold text-danger dark:text-red-300">
                  Your PrepArena Pass expired. Renew now to continue unlimited mock tests &amp; notes.
                </span>
                <Link href="/pass" className="rounded-lg bg-danger px-4 py-1.5 text-xs font-bold text-white">
                  Renew Pass
                </Link>
              </div>
            )}

            {/* Hero Banner */}
            <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-10">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                    SSC · Railways · GATE · Engineering · PSU · State · Banking · Teaching · Defence
                  </span>
                  <h1 className="text-2xl font-black leading-tight sm:text-4xl">
                    {data.banners[0]?.title || 'Crack India’s Top Competitive Exams with PrepArena'}
                  </h1>
                  <p className="text-sm text-indigo-100 sm:text-base">
                    {data.banners[0]?.subtitle ||
                      'Explore courses, syllabus, test series, free mock tests, books & current affairs without logging in. Sign up only when you enroll or save progress.'}
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <Link
                      href="/exams"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-xs font-extrabold text-primary hover:bg-indigo-50"
                    >
                      Explore All Exams <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/test-series"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-5 py-2.5 text-xs font-bold text-white backdrop-blur hover:bg-white/25"
                    >
                      <ClipboardCheck className="h-4 w-4" /> Start Free Mock Test
                    </Link>
                    <Link
                      href="/pass"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-5 py-2.5 text-xs font-bold text-white hover:opacity-90"
                    >
                      <Crown className="h-4 w-4 text-amber-300" /> View Pass Plans
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-80 lg:grid-cols-2">
                  {[
                    ['Exams', data.stats.examsCount || data.exams.length],
                    ['Courses', data.stats.coursesCount || data.popularCourses.length],
                    ['Test Series', data.stats.testSeriesCount || data.popularTestSeries.length],
                    ['Published Tests', data.stats.testsCount || 0],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="rounded-xl bg-white/10 p-3.5 text-center backdrop-blur-sm">
                      <p className="text-2xl font-black">{val}+</p>
                      <p className="text-[11px] font-medium text-indigo-100">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Quick Feature Tiles */}
            <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { label: 'Free Quizzes', desc: 'Daily GK & CA', href: '/quizzes', icon: Flame },
                { label: 'Practice Bank', desc: 'Weak-topic drills', href: '/practice', icon: Target },
                { label: 'PYP Library', desc: 'Solved shifts', href: '/previous-papers', icon: BookOpen },
                { label: 'Rank Predictor', desc: 'Cutoff estimates', href: '/rank-predictor', icon: TrendingUp },
              ].map((tile) => {
                const Icon = tile.icon;
                return (
                  <Link
                    key={tile.label}
                    href={tile.href}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-ink dark:text-white">{tile.label}</p>
                      <p className="text-[11px] text-ink-muted">{tile.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </section>

            {/* Engineering & GATE Branch Explorer */}
            {data.engineeringCombos.length > 0 && (
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-extrabold">
                      <Cpu className="h-5 w-5 text-primary" /> Engineering &amp; GATE Preparation
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Click any branch to explore syllabus, courses, test series, free mock tests &amp; PYQs without login.
                    </p>
                  </div>
                  <Link href="/engineering" className="text-xs font-bold text-primary hover:underline">
                    Engineering Hub →
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7">
                  {data.engineeringCombos.map((cb) => (
                    <Link
                      key={`${cb.examId}-${cb.branchId}`}
                      href={`/exams/${cb.examSlug}/${branchUrlSegment(cb.examSlug, cb.branchCode)}`}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-primary hover:bg-primary/5 dark:border-slate-700 dark:bg-slate-800/60"
                    >
                      <p className="text-xs font-extrabold text-ink dark:text-white">
                        {cb.examShort || cb.examName} {cb.branchCode}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-ink-muted">{cb.branchName}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Explore All Exam Categories */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold">Popular Exam Categories</h2>
                <Link href="/exams" className="text-xs font-bold text-primary hover:underline">
                  View all {data.exams.length} exams →
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveCat('all')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    activeCat === 'all' ? 'bg-primary text-white' : 'bg-white text-ink-muted border border-slate-200 dark:border-slate-700 dark:bg-slate-900'
                  }`}
                >
                  All
                </button>
                {data.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.slug)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      activeCat === cat.slug ? 'bg-primary text-white' : 'bg-white text-ink-muted border border-slate-200 dark:border-slate-700 dark:bg-slate-900'
                    }`}
                  >
                    {cat.name} ({cat.examsCount})
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {examsFiltered.map((ex) => (
                  <Link
                    key={ex.id}
                    href={`/exams/${ex.slug}`}
                    className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-card transition hover:-translate-y-0.5 hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="truncate text-sm font-extrabold text-ink dark:text-white">
                      {ex.shortName || ex.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">{ex.categoryName}</p>
                    {ex.isUpcoming && (
                      <span className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                        Upcoming
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </section>

            {/* Popular Courses / SuperCoaching */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-extrabold">
                    <GraduationCap className="h-5 w-5 text-primary" /> Popular Courses &amp; SuperCoaching
                  </h2>
                  <p className="text-xs text-ink-muted">Inspect syllabus, teachers, prices &amp; free demo videos without login.</p>
                </div>
                <Link href="/courses" className="text-xs font-bold text-primary hover:underline">
                  Explore all courses →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {data.popularCourses.map((c) => (
                  <Link
                    key={c.id}
                    href={`/courses/${c.id}`}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="space-y-2.5">
                      {c.thumbnailUrl ? (
                        <img
                          src={c.thumbnailUrl}
                          alt={c.title}
                          className="h-32 w-full rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-32 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary">
                          <PlayCircle className="h-10 w-10" />
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.examName && (
                          <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            {c.examName}{c.branchCode ? ` · ${c.branchCode}` : ''}
                          </span>
                        )}
                        {c.demoLecturesCount > 0 && (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            {c.demoLecturesCount} Free Demo
                          </span>
                        )}
                      </div>
                      <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">{c.title}</h3>
                      <p className="text-[11px] text-ink-muted">
                        {c.teacherName || 'PrepArena Faculty'} · {c.totalLectures} lectures · {formatDuration(c.totalDurationSec)}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <span className="text-sm font-black text-ink dark:text-white">
                        {c.pricePaise === 0 ? 'FREE' : formatINR(c.pricePaise)}
                      </span>
                      <span className="text-xs font-bold text-primary">View Details →</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            {/* Popular Test Series */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-extrabold">
                    <ClipboardCheck className="h-5 w-5 text-primary" /> Popular Test Series
                  </h2>
                  <p className="text-xs text-ink-muted">Topic-wise, chapter-wise, PYPs &amp; full-length mock tests.</p>
                </div>
                <Link href="/test-series" className="text-xs font-bold text-primary hover:underline">
                  View all test series →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {data.popularTestSeries.map((ts) => (
                  <Link
                    key={ts.id}
                    href={`/test-series/${ts.id}`}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                          {ts.examName || 'All Exams'}{ts.branchCode ? ` · ${ts.branchCode}` : ''}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ts.accessType === 'FREE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {ts.accessType === 'FREE' ? 'FREE' : 'PAID / PASS'}
                        </span>
                      </div>
                      <h3 className="line-clamp-2 text-sm font-bold text-ink dark:text-white">{ts.title}</h3>
                      <p className="text-[11px] text-ink-muted">
                        {ts.totalTests} tests · {ts.freeTests} free · {ts.paidTests} paid · {ts.validityDays || 365}d validity
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <span className="text-sm font-black text-ink dark:text-white">
                        {ts.discountPricePaise > 0 ? formatINR(ts.discountPricePaise) : 'FREE'}
                      </span>
                      <span className="text-xs font-bold text-primary">Explore Tests →</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            {/* Free Mock Tests */}
            {v.showFreeMocks !== false && data.freeMockTests.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold">
                    <Flame className="h-5 w-5 text-accent" /> Free Mock Tests
                  </h2>
                  <Link href="/test-series" className="text-xs font-bold text-primary hover:underline">
                    All free tests →
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {data.freeMockTests.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div>
                        <p className="text-[11px] font-semibold text-primary">
                          {t.examName || 'General'}{t.branchCode ? ` · ${t.branchCode}` : ''} · {t.seriesTitle}
                        </p>
                        <h3 className="mt-1 text-sm font-bold text-ink dark:text-white">{t.title}</h3>
                        <p className="mt-1.5 flex items-center gap-3 text-[11px] text-ink-muted">
                          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {t.durationMin}m</span>
                          <span>{t.questionCount} Qs</span>
                          <span>-{t.negativeMarks} neg</span>
                        </p>
                      </div>
                      <Link
                        href={`/exam/${t.id}`}
                        className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-accent py-2 text-xs font-bold text-white hover:opacity-90"
                      >
                        Start Free Test →
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Pass Subscription Preview */}
            {v.showPassPlans !== false && data.passPlans.length > 0 && (
              <section className="space-y-4 rounded-2xl bg-gradient-to-br from-secondary to-primary-dark p-6 text-white shadow-card sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                      <Crown className="h-4 w-4" /> PrepArena Pass
                    </p>
                    <h2 className="mt-1 text-2xl font-black">One Pass, Unlimited Access to All Exams</h2>
                  </div>
                  <Link href="/pass" className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-primary hover:bg-indigo-50">
                    Compare Plans &amp; Benefits →
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {data.passPlans.map((p) => (
                    <div
                      key={p.planVersionId}
                      className={`flex flex-col justify-between rounded-xl p-4 ${
                        p.isRecommended ? 'bg-white text-ink shadow-xl ring-2 ring-amber-400' : 'bg-white/10 text-white backdrop-blur'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-sm font-extrabold">{p.name}</p>
                          {p.isRecommended && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              BEST
                            </span>
                          )}
                        </div>
                        <p className={`mt-1 text-xs ${p.isRecommended ? 'text-ink-muted' : 'text-indigo-100'}`}>
                          {p.validityDays} Days Validity
                        </p>
                        <div className="mt-2 flex items-baseline gap-2">
                          <span className="text-2xl font-black">{formatINR(p.pricePaise)}</span>
                          {p.originalPricePaise > p.pricePaise && (
                            <span className={`text-xs line-through ${p.isRecommended ? 'text-slate-400' : 'text-indigo-200'}`}>
                              {formatINR(p.originalPricePaise)}
                            </span>
                          )}
                        </div>
                      </div>
                      <Link
                        href={`/pass?plan=${encodeURIComponent(p.planVersionId)}`}
                        className={`mt-4 inline-flex items-center justify-center rounded-lg py-2 text-xs font-bold ${
                          p.isRecommended ? 'bg-primary text-white hover:bg-primary-dark' : 'bg-white text-secondary hover:bg-indigo-50'
                        }`}
                      >
                        Get Pass →
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Books & Study Material */}
            {v.showBooks !== false && (data.books.length > 0 || data.notes.length > 0) && (
              <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-base font-extrabold">
                      <Library className="h-5 w-5 text-primary" /> Books &amp; E-Library
                    </h2>
                    <Link href="/books" className="text-xs font-bold text-primary hover:underline">All books →</Link>
                  </div>
                  <div className="space-y-2">
                    {data.books.slice(0, 4).map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800">
                        <div className="min-w-0">
                          <p className="truncate font-bold">{b.title}</p>
                          <p className="text-[11px] text-ink-muted">{b.author || 'PrepArena'} · {b.pages || 0} pages</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                          {b.accessType === 'free' ? 'FREE' : formatINR(b.pricePaise)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-base font-extrabold">
                      <BookOpen className="h-5 w-5 text-primary" /> Study Notes &amp; Formula Sheets
                    </h2>
                    <Link href="/study-notes" className="text-xs font-bold text-primary hover:underline">All notes →</Link>
                  </div>
                  <div className="space-y-2">
                    {data.notes.slice(0, 4).map((n) => (
                      <div key={n.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800">
                        <div className="min-w-0">
                          <p className="truncate font-bold">{n.title}</p>
                          <p className="text-[11px] capitalize text-ink-muted">{n.noteType}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {n.accessType?.toUpperCase() || 'FREE'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Current Affairs & Latest Job Updates */}
            {v.showCurrentAffairs !== false && (
              <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-base font-extrabold">
                      <Newspaper className="h-5 w-5 text-primary" /> Daily Current Affairs
                    </h2>
                    <Link href="/current-affairs" className="text-xs font-bold text-primary hover:underline">View all →</Link>
                  </div>
                  <div className="space-y-2">
                    {data.currentAffairs.slice(0, 4).map((ca) => (
                      <div key={ca.id} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800">
                        <p className="text-[10px] font-bold uppercase text-primary">{ca.category} · {formatDateIST(ca.publishedOn)}</p>
                        <p className="mt-0.5 font-bold">{ca.title}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <h2 className="flex items-center gap-2 text-base font-extrabold">
                    <Briefcase className="h-5 w-5 text-accent" /> Latest Govt. Job Updates
                  </h2>
                  <div className="space-y-2">
                    {data.jobNotifications.length === 0 ? (
                      <p className="text-xs text-ink-muted">No new job notifications posted yet.</p>
                    ) : (
                      data.jobNotifications.slice(0, 4).map((j) => (
                        <div key={j.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800">
                          <div className="min-w-0">
                            <p className="truncate font-bold">{j.title}</p>
                            <p className="text-[11px] text-ink-muted">{j.organization} · {j.vacancies} vacancies</p>
                          </div>
                          {j.officialUrl && (
                            <a href={j.officialUrl} target="_blank" rel="noreferrer" className="shrink-0 text-primary hover:underline">
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Why Choose Us */}
            {v.showWhyChooseUs !== false && (
              <section className="space-y-4">
                <h2 className="text-lg font-extrabold">Why Students Choose PrepArena</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { icon: ShieldCheck, title: 'Exam-Pattern Test Engine', desc: 'MCQ, MSQ & NAT questions with negative marking, timer & detailed solutions.' },
                    { icon: Users, title: 'Expert Faculty & Courses', desc: 'Branch-wise structured courses with syllabus tracking and free demo lectures.' },
                    { icon: Award, title: 'Web + Android + iOS Sync', desc: 'Seamless preparation across phone and laptop with live backend persistence.' },
                    { icon: CheckCircle2, title: 'Transparent Guest Preview', desc: 'Check syllabus, teachers, prices & free mock tests before creating an account.' },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Icon className="h-5 w-5" />
                        </div>
                        <h3 className="mt-3 text-sm font-bold text-ink dark:text-white">{item.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Student Success Stories */}
            {v.showSelections !== false && data.selections.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold">
                    <Trophy className="h-5 w-5 text-amber-500" /> Student Success Stories
                  </h2>
                  <Link href="/selections" className="text-xs font-bold text-primary hover:underline">
                    See all selections →
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {data.selections.slice(0, 3).map((s) => (
                    <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-sm italic leading-relaxed text-ink-muted">“{s.testimonial}”</p>
                      <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <p className="text-sm font-extrabold text-ink dark:text-white">{s.studentName}</p>
                        <p className="text-[11px] font-semibold text-primary">
                          {s.postName} · {s.rankLabel} ({s.year})
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
