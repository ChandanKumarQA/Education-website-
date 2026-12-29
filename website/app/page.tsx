'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  Crown,
  ExternalLink,
  Flame,
  GraduationCap,
  Newspaper,
  RefreshCw,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, formatDateIST, formatINR, getAccessToken } from '@/services/api';

interface HomePayload {
  passStatus: { state: string; daysLeft: number; endsAt?: string };
  categories: Array<{ id: string; name: string; slug: string }>;
  exams: Array<{ id: string; name: string; slug: string; shortName: string; categoryName: string; isPopular: boolean; isUpcoming: boolean }>;
  banners: Array<{ id: string; title: string; subtitle: string; ctaLabel: string; linkUrl: string }>;
  recommendedTestSeries: Array<{ id: string; title: string; description: string; accessType: string; testsCount: number; discountPricePaise: number; originalPricePaise: number }>;
  recommendedCourses: Array<{ id: string; title: string; description: string; pricePaise: number }>;
  jobNotifications: Array<{ id: string; title: string; organization: string; vacancies: string; applyEnd: string; officialUrl: string; status: string }>;
  currentAffairs: Array<{ id: string; category: string; title: string; summary: string; publishedOn: string }>;
  selections: Array<{ id: string; studentName: string; year: number; rankLabel: string; postName: string; testimonial: string }>;
  recentAttempts: Array<{ id: string; testId: string; title: string; score: number; accuracy: number; status: string }>;
}

export default function HomePage() {
  const [data, setData] = useState<HomePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState<string>('all');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api<HomePayload>('/home', { token: getAccessToken() });
      setData(res);
    } catch (e: any) {
      setError(e.message || 'Unable to connect to the PrepArena API server.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const examsFiltered =
    data?.exams.filter((e) =>
      activeCat === 'all' ? true : e.categoryName.toLowerCase().includes(activeCat.toLowerCase()),
    ) || [];

  return (
    <AppShell>
      <div className="space-y-6">
        {loading && (
          <div className="space-y-4">
            <div className="h-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-danger dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Backend API not reachable</p>
                  <p className="mt-1 text-xs opacity-90">{error}</p>
                  <p className="mt-1 text-xs opacity-80">
                    Start PostgreSQL 16 and the NestJS API (`cd backend && npm run migrate && npm run seed && npm run start:dev`).
                  </p>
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
            {/* Subscription Status Strip (HOME-003) */}
            {data.passStatus.state === 'expired' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm dark:border-red-900/50 dark:bg-red-950/30">
                <span className="font-semibold text-danger dark:text-red-300">
                  Your PrepArena Pass expired on {formatDateIST(data.passStatus.endsAt)}. Renew to unlock mock tests & notes.
                </span>
                <Link href="/pass" className="rounded-lg bg-danger px-4 py-1.5 text-xs font-bold text-white">
                  Renew Now
                </Link>
              </div>
            )}
            {data.passStatus.state === 'expiring' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm dark:border-amber-900/50 dark:bg-amber-950/30">
                <span className="font-semibold text-warning dark:text-amber-300">
                  Your Pass expires in {data.passStatus.daysLeft} day(s). Extend early to keep your streak uninterrupted.
                </span>
                <Link href="/pass" className="rounded-lg bg-warning px-4 py-1.5 text-xs font-bold text-white">
                  Extend Pass
                </Link>
              </div>
            )}
            {data.passStatus.state === 'active' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-5 py-3 text-sm dark:border-teal-900/50 dark:bg-teal-950/30">
                <span className="flex items-center gap-2 font-semibold text-accent dark:text-accent-soft">
                  <Crown className="h-4 w-4" />
                  PrepArena Pass Active — {data.passStatus.daysLeft} days remaining (valid till {formatDateIST(data.passStatus.endsAt)})
                </span>
                <Link href="/pass" className="text-xs font-bold text-accent underline dark:text-accent-soft">
                  Manage Pass
                </Link>
              </div>
            )}

            {/* Hero Banner */}
            <section className="overflow-hidden rounded-xl bg-gradient-to-r from-primary to-accent p-6 text-white shadow-card sm:p-8">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-2xl space-y-2">
                  <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                    SSC · Railways · Banking · UPSC · Teaching · Defence
                  </span>
                  <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {data.banners[0]?.title || 'Crack Your Next Government Exam with PrepArena'}
                  </h1>
                  <p className="text-sm text-indigo-100">
                    {data.banners[0]?.subtitle ||
                      'Real exam-pattern mock tests, solved previous year papers, weak-topic practice, notes, and live doubt support — all synced across web and mobile.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/test-series"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-primary shadow hover:bg-indigo-50"
                  >
                    Start Free Test <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/pass"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-secondary/90 px-4 py-2.5 text-sm font-bold text-white hover:bg-secondary"
                  >
                    <Crown className="h-4 w-4 text-accent-soft" /> Explore Pass
                  </Link>
                </div>
              </div>
            </section>

            {/* Quick Actions */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Free Quizzes', href: '/quizzes', icon: Flame, desc: 'Daily GK & CA' },
                { label: 'Practice Bank', href: '/practice', icon: Target, desc: 'Weak-topic drills' },
                { label: 'PYP Library', href: '/previous-papers', icon: BookOpen, desc: 'Solved shifts' },
                { label: 'Rank Predictor', href: '/rank-predictor', icon: TrendingUp, desc: 'Cutoff estimates' },
              ].map((a) => {
                const Icon = a.icon;
                return (
                  <Link
                    key={a.href}
                    href={a.href}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary dark:bg-primary/20 dark:text-primary-soft">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{a.label}</p>
                      <p className="truncate text-xs text-ink-muted dark:text-slate-400">{a.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </section>

            {/* Recent Attempts / Continue Learning */}
            {data.recentAttempts.length > 0 && (
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-bold">Continue Learning & Recent Tests</h2>
                  <Link href="/attempted-tests" className="text-xs font-semibold text-primary hover:underline dark:text-primary-soft">
                    View all
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {data.recentAttempts.map((a) => (
                    <Link
                      key={a.id}
                      href={a.status === 'in_progress' ? `/exam/${a.testId}` : '/attempted-tests'}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:border-primary dark:border-slate-700"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate text-sm font-semibold">{a.title}</p>
                        <p className="text-xs text-ink-muted dark:text-slate-400">
                          {a.status === 'in_progress'
                            ? 'In progress — Resume'
                            : `Score: ${a.score} · Accuracy: ${a.accuracy}%`}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Exam Categories & Popular Exams */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Explore Exam Categories</h2>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveCat('all')}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      activeCat === 'all'
                        ? 'bg-primary text-white'
                        : 'bg-white text-ink-muted border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    All
                  </button>
                  {data.categories.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveCat(c.name.split(' ')[0])}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        activeCat === c.name.split(' ')[0]
                          ? 'bg-primary text-white'
                          : 'bg-white text-ink-muted border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {c.name.replace(' Exams', '')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {examsFiltered.map((ex) => (
                  <Link
                    key={ex.id}
                    href="/test-series"
                    className="rounded-xl border border-slate-200 bg-white p-3.5 text-center shadow-card transition hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-sm font-bold">{ex.shortName || ex.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted dark:text-slate-400">
                      {ex.categoryName}
                    </p>
                    {ex.isUpcoming && (
                      <span className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-warning dark:bg-amber-900/40 dark:text-amber-300">
                        Upcoming
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </section>

            {/* Recommended Test Series & Courses */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold">
                    <ClipboardCheck className="h-5 w-5 text-primary" /> Recommended Test Series
                  </h2>
                  <Link href="/test-series" className="text-xs font-semibold text-primary hover:underline dark:text-primary-soft">
                    Browse all
                  </Link>
                </div>
                {data.recommendedTestSeries.length === 0 ? (
                  <p className="text-xs text-ink-muted">No published test series yet.</p>
                ) : (
                  <div className="space-y-3">
                    {data.recommendedTestSeries.slice(0, 4).map((ts) => (
                      <div key={ts.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{ts.title}</p>
                          <p className="text-xs text-ink-muted dark:text-slate-400">
                            {ts.testsCount} tests ·{' '}
                            {ts.accessType === 'FREE' ? 'Free' : formatINR(ts.discountPricePaise)}
                          </p>
                        </div>
                        <Link
                          href="/test-series"
                          className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark"
                        >
                          Open
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold">
                    <GraduationCap className="h-5 w-5 text-accent" /> Super Coaching Courses
                  </h2>
                  <Link href="/courses" className="text-xs font-semibold text-accent hover:underline dark:text-accent-soft">
                    View all
                  </Link>
                </div>
                {data.recommendedCourses.length === 0 ? (
                  <p className="text-xs text-ink-muted">No published courses yet.</p>
                ) : (
                  <div className="space-y-3">
                    {data.recommendedCourses.slice(0, 4).map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{c.title}</p>
                          <p className="text-xs text-ink-muted dark:text-slate-400">
                            {c.pricePaise === 0 ? 'Free' : formatINR(c.pricePaise)}
                          </p>
                        </div>
                        <Link
                          href={`/courses/${c.id}`}
                          className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-dark"
                        >
                          Details
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Govt Jobs & Current Affairs */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
                  <Briefcase className="h-5 w-5 text-primary" /> Latest Government Job Updates
                </h2>
                {data.jobNotifications.length === 0 ? (
                  <p className="text-xs text-ink-muted">No active notifications.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.jobNotifications.map((j) => (
                      <li key={j.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div>
                          <p className="text-sm font-semibold">{j.title}</p>
                          <p className="text-xs text-ink-muted dark:text-slate-400">
                            {j.organization} · {j.vacancies} · Last date: {formatDateIST(j.applyEnd)}
                          </p>
                        </div>
                        {j.officialUrl && (
                          <a
                            href={j.officialUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          >
                            Official <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold">
                    <Newspaper className="h-5 w-5 text-accent" /> Daily Current Affairs
                  </h2>
                  <Link href="/current-affairs" className="text-xs font-semibold text-accent hover:underline">
                    Read all
                  </Link>
                </div>
                {data.currentAffairs.length === 0 ? (
                  <p className="text-xs text-ink-muted">No articles published yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.currentAffairs.map((ca) => (
                      <li key={ca.id} className="py-3 first:pt-0 last:pb-0">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-ink-muted dark:bg-slate-800 dark:text-slate-300">
                          {ca.category}
                        </span>
                        <p className="mt-1 text-sm font-semibold">{ca.title}</p>
                        <p className="text-xs text-ink-muted dark:text-slate-400">{ca.summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Verified Selections */}
            {data.selections.length > 0 && (
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold">
                    <Trophy className="h-5 w-5 text-warning" /> Our Selections (Verified)
                  </h2>
                  <Link href="/selections" className="text-xs font-semibold text-primary hover:underline">
                    See all stories
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {data.selections.map((s) => (
                    <div key={s.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                      <p className="text-sm font-bold">
                        {s.studentName} · <span className="text-accent">{s.rankLabel}</span>
                      </p>
                      <p className="text-xs text-ink-muted dark:text-slate-400">
                        {s.postName} ({s.year})
                      </p>
                      <p className="mt-2 text-xs italic text-ink-muted dark:text-slate-300">
                        “{s.testimonial}”
                      </p>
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
