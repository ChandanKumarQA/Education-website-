'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import ExamIcon from '@/components/ExamIcon';
import { api, authed, getAccessToken } from '@/services/api';

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description?: string;
  examsCount: number;
  practiceSetsCount: number;
}

interface ExamRow {
  id: string;
  name: string;
  shortName?: string;
  slug: string;
  categoryName: string;
  categorySlug: string;
  logoUrl?: string | null;
  setsCount: number;
  questionsCount: number;
  branches?: Array<{ id: string; code: string; name: string }>;
}

export default function PracticeHubPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [query, setQuery] = useState('');
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api<{ categories: CategoryRow[]; exams: ExamRow[] }>('/practice-hub/goals')
      .then((res) => {
        setCategories(res?.categories || []);
        setExams(res?.exams || []);
      })
      .catch((e) => setErr(e.message || 'Unable to load practice exams'))
      .finally(() => setLoading(false));

    if (getAccessToken()) {
      authed<any>('/practice-hub/my-analytics')
        .then(setAnalytics)
        .catch(() => setAnalytics(null));
    }
  }, []);

  const filteredExams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exams.filter((e) => {
      if (selectedCat && e.categorySlug !== selectedCat) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        (e.shortName || '').toLowerCase().includes(q) ||
        e.categoryName.toLowerCase().includes(q)
      );
    });
  }, [exams, selectedCat, query]);

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        {/* Hero Overview */}
        <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-secondary via-indigo-900 to-primary p-6 text-white shadow-lg sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
            <Target className="h-3.5 w-3.5" /> EngineersGuru Practice Engine
          </span>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
            Practice Best Questions Across All Exams
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-indigo-100">
            Subject-wise, chapter-wise, and PYQ-pattern drills for SSC, Railways, GATE, Engineering, Banking, Teaching, Defence, UGC NET, CUET, JEE, NEET, UPSC, State PSC, PSU, ITI, Nursing, Police &amp; Judiciary exams.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { icon: Sparkles, label: 'Practice Best Questions', sub: 'MCQ, MSQ, NAT & PYQ-style' },
              { icon: CheckCircle2, label: 'Created by Experts', sub: 'Exam & branch isolated' },
              { icon: RotateCcw, label: 'Reattempt Questions', sub: 'Incorrect & skipped modes' },
              { icon: BarChart3, label: 'Detailed Solutions & Analytics', sub: 'Formulas & weak topics' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-xl bg-white/10 p-3.5 backdrop-blur">
                  <Icon className="h-5 w-5 text-cyan-300" />
                  <p className="mt-2 text-xs font-extrabold">{item.label}</p>
                  <p className="text-[11px] text-indigo-100/90">{item.sub}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Personal Analytics Strip (logged-in students) */}
        {analytics?.summary && Number(analytics.summary.totalAttempts) > 0 && (
          <section className="grid grid-cols-2 gap-3 rounded-2xl border border-indigo-100 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
            <div>
              <p className="text-[10px] font-bold uppercase text-ink-muted">Completed Sets</p>
              <p className="text-xl font-black text-primary">{analytics.summary.totalAttempts}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-ink-muted">Avg Accuracy</p>
              <p className="text-xl font-black text-emerald-600">{analytics.summary.avgAccuracy}%</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-ink-muted">Correct Answers</p>
              <p className="text-xl font-black">{analytics.summary.totalCorrect}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-ink-muted">Weak Focus Topic</p>
              <p className="truncate text-sm font-bold text-danger">
                {analytics.weakTopics?.[0]?.topicName || 'Doing great!'}
              </p>
            </div>
          </section>
        )}

        {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

        {/* Select Your Goal */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black text-ink dark:text-white">Select Your Goal</h2>
              <p className="text-xs text-ink-muted">
                Choose your exam category and exam to unlock syllabus-aligned chapters, topics, and practice sets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search SSC JE, GATE EC, RRB, NEET..."
                  className="w-60 rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <select
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                aria-label="Filter by exam category"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Categories ({categories.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.examsCount})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Category Horizontal Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCat('')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                selectedCat === ''
                  ? 'bg-primary text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              All Exams
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCat(c.slug)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedCat === c.slug
                    ? 'bg-primary text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Exam Cards */}
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
              No exams match your search.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredExams.map((ex) => (
                <Link
                  key={ex.id}
                  href={`/practice/${ex.slug}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-primary/50 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start gap-3">
                    <ExamIcon name={ex.name} shortName={ex.shortName} slug={ex.slug} categorySlug={ex.categorySlug} logoUrl={ex.logoUrl} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-bold uppercase tracking-wider text-primary">
                        {ex.categoryName}
                      </p>
                      <h3 className="truncate text-sm font-extrabold text-ink group-hover:text-primary dark:text-white">
                        {ex.name}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-semibold text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" /> {ex.setsCount} Sets
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5 text-amber-500" /> {ex.questionsCount} Qs
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-primary dark:border-slate-800">
                    <span>Start Practising</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent Attempts */}
        {analytics?.recentAttempts?.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold">
              <TrendingUp className="h-5 w-5 text-emerald-600" /> Recent Practice History
            </h3>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {analytics.recentAttempts.slice(0, 6).map((a: any) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-bold">{a.setTitle}</p>
                    <p className="text-ink-muted">{a.examName} · {a.correctCount}/{a.totalQuestions} correct</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      {a.accuracy}% Acc
                    </span>
                    <Link
                      href={`/practice/session/${a.practiceSetId}?review=${a.id}`}
                      className="rounded-lg bg-primary/10 px-2.5 py-1 font-bold text-primary"
                    >
                      Solutions
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
