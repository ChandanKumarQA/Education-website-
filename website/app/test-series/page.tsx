'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  ClipboardCheck,
  Clock,
  HelpCircle,
  MinusCircle,
  Search,
} from 'lucide-react';
import { api, computeDiscountPercent, formatINR, getAccessToken, resolveMediaUrl } from '@/services/api';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';

interface PublicSeries {
  id: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  accessType: string;
  seriesType?: string;
  languages?: string[];
  originalPricePaise: number;
  discountPricePaise: number;
  discountPercent?: number;
  validityDays?: number;
  validityLabel?: string;
  examId?: string | null;
  examName?: string | null;
  branchCode?: string | null;
  totalTests: number;
  freeTests: number;
  paidTests: number;
}

interface LiveTest {
  id: string;
  title: string;
  durationMin: number;
  marksPerQuestion: number;
  negativeMarks: number;
  accessType: string;
  seriesId: string;
  seriesTitle: string;
  examId?: string | null;
  examName?: string | null;
  categoryName?: string | null;
  branchCode?: string | null;
  questionCount: number;
  totalMarks: number;
}

interface ExamOption {
  id: string;
  name: string;
  categoryName?: string | null;
}

export default function TestSeriesPage() {
  const [tab, setTab] = useState<'series' | 'tests'>('series');
  const [seriesList, setSeriesList] = useState<PublicSeries[]>([]);
  const [tests, setTests] = useState<LiveTest[]>([]);
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [examFilter, setExamFilter] = useState('');
  const [accessFilter, setAccessFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideDemo, setHideDemo] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    setIsLoggedIn(Boolean(getAccessToken()));
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const [seriesRes, liveTests, exList] = await Promise.all([
          api<PublicSeries[]>('/public/test-series?limit=200'),
          api<LiveTest[]>('/engineering/tests?limit=300'),
          api<ExamOption[]>('/exam-selection/exams').catch(() => []),
        ]);
        setSeriesList(seriesRes);
        setTests(liveTests);
        setExams(exList);
      } catch (e: any) {
        setErr(e?.message || 'Could not load live test series.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const groupedExams = useMemo(() => {
    const map = new Map<string, ExamOption[]>();
    for (const ex of exams) {
      const key = ex.categoryName || 'Other Exams';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ex);
    }
    return Array.from(map.entries());
  }, [exams]);

  const demoSeriesCount = useMemo(
    () => seriesList.filter((s) => s.title.startsWith('[DEMO]')).length,
    [seriesList],
  );
  const demoTestCount = useMemo(
    () => tests.filter((t) => String(t.seriesTitle || '').startsWith('[DEMO]')).length,
    [tests],
  );

  const filteredSeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return seriesList.filter((s) => {
      if (hideDemo && s.title.startsWith('[DEMO]')) return false;
      if (examFilter && s.examId !== examFilter) return false;
      if (accessFilter !== 'All' && String(s.accessType || 'FREE').toUpperCase() !== accessFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        String(s.examName || '').toLowerCase().includes(q) ||
        String(s.branchCode || '').toLowerCase().includes(q)
      );
    });
  }, [seriesList, examFilter, accessFilter, searchQuery, hideDemo]);

  const filteredTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tests.filter((t) => {
      if (hideDemo && String(t.seriesTitle || '').startsWith('[DEMO]')) return false;
      if (examFilter && t.examId !== examFilter) return false;
      if (accessFilter !== 'All' && t.accessType.toUpperCase() !== accessFilter) return false;
      if (!q) return true;
      return (
        String(t.title || '').toLowerCase().includes(q) ||
        String(t.seriesTitle || '').toLowerCase().includes(q) ||
        String(t.examName || '').toLowerCase().includes(q) ||
        String(t.branchCode || '').toLowerCase().includes(q)
      );
    });
  }, [tests, examFilter, accessFilter, searchQuery, hideDemo]);

  useEffect(() => {
    setPage(1);
  }, [tab, examFilter, accessFilter, searchQuery, hideDemo, pageSize]);

  const paginatedSeries = useMemo(
    () => filteredSeries.slice((page - 1) * pageSize, page * pageSize),
    [filteredSeries, page, pageSize],
  );

  const paginatedTests = useMemo(
    () => filteredTests.slice((page - 1) * pageSize, page * pageSize),
    [filteredTests, page, pageSize],
  );

  return (
    <AppShell>
      <div className="space-y-6 pb-8">
        <div className="rounded-2xl bg-gradient-to-r from-secondary via-secondary-light to-primary-dark p-6 text-white shadow-card sm:p-8">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
            ONLINE EXAMINATION PORTAL
          </span>
          <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">Test Series &amp; Mock Tests</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-200">
            Explore complete test series, syllabus breakdown, free &amp; paid tests without login. Attempt free tests instantly.
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setTab('series')}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === 'series' ? 'bg-white text-secondary' : 'bg-white/15 text-white'}`}
            >
              Test Series ({seriesList.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('tests')}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === 'tests' ? 'bg-white text-secondary' : 'bg-white/15 text-white'}`}
            >
              All Individual Tests ({tests.length})
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              placeholder="Search test, series, or exam (e.g. GATE EC, SSC CGL, RRB)…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Exams</option>
            {groupedExams.map(([cat, list]) => (
              <optgroup key={cat} label={cat}>
                {list.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.name}</option>
                ))}
              </optgroup>
            ))}
          </select>

          <div className="flex gap-1.5">
            {['All', 'FREE', 'PAID'].map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAccessFilter(a)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  accessFilter === a ? 'bg-secondary text-white dark:bg-primary' : 'bg-surface text-ink-muted hover:text-ink dark:bg-slate-800'
                }`}
              >
                {a === 'All' ? 'All' : a}
              </button>
            ))}
          </div>

          {(tab === 'series' ? demoSeriesCount : demoTestCount) > 0 && (
            <button
              type="button"
              onClick={() => setHideDemo((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                hideDemo ? 'border-primary bg-primary text-white' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              {hideDemo
                ? 'Custom Only'
                : `Hide [DEMO] (${tab === 'series' ? demoSeriesCount : demoTestCount})`}
            </button>
          )}
        </div>

        {err && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-danger">{err}</div>}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
            ))}
          </div>
        ) : tab === 'series' ? (
          filteredSeries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-muted dark:border-slate-700 dark:bg-slate-900">
              No published test series found for this filter.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {paginatedSeries.map((s) => {
                const isFree = String(s.accessType || 'FREE').toUpperCase() === 'FREE';
                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="space-y-3">
                      {s.thumbnailUrl && (
                        <img src={resolveMediaUrl(s.thumbnailUrl)} alt={s.title} className="h-32 w-full rounded-xl object-cover" />
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate rounded-lg bg-primary-light px-2.5 py-1 text-[11px] font-semibold text-primary-dark">
                          {s.examName || 'All Exams'}{s.branchCode ? ` · ${s.branchCode}` : ''}
                        </span>
                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${isFree ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {isFree ? 'FREE' : 'PASS / PAID'}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-ink dark:text-white">{s.title}</h2>
                      {s.description && <p className="line-clamp-2 text-xs text-ink-muted">{s.description}</p>}
                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface p-3 text-center text-xs dark:bg-slate-800">
                        <div>
                          <p className="font-black text-ink dark:text-white">{s.totalTests}</p>
                          <p className="text-[10px] text-ink-muted">Total Tests</p>
                        </div>
                        <div>
                          <p className="font-black text-emerald-600">{s.freeTests}</p>
                          <p className="text-[10px] text-ink-muted">Free</p>
                        </div>
                        <div>
                          <p className="font-black text-amber-600">{s.paidTests}</p>
                          <p className="text-[10px] text-ink-muted">Paid</p>
                        </div>
                      </div>
                      <p className="text-[11px] text-ink-muted">
                        Languages: {(s.languages || ['en', 'hi']).map((l) => l.toUpperCase()).join(', ')} · Validity: {s.validityDays || 365} days
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div>
                        {computeDiscountPercent(s.originalPricePaise, s.discountPricePaise) > 0 && (
                          <div className="flex items-center gap-1 text-[10px]">
                            <span className="text-slate-400 line-through">{formatINR(s.originalPricePaise)}</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              ({s.discountPercent || computeDiscountPercent(s.originalPricePaise, s.discountPricePaise)}% OFF)
                            </span>
                          </div>
                        )}
                        <p className="text-sm font-black">
                          {isFree || Number(s.discountPricePaise || 0) === 0 ? 'FREE' : formatINR(s.discountPricePaise)}
                          {s.validityLabel ? <span className="text-[11px] font-bold"> for {s.validityLabel}</span> : null}
                        </p>
                      </div>
                      <Link
                        href={`/test-series/${s.id}`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark"
                      >
                        View Details <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
              </div>
              <PaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={filteredSeries.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                pageSizeOptions={[12, 24, 48]}
                scrollToTop
                label="test series"
              />
            </div>
          )
        ) : filteredTests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-muted dark:border-slate-700 dark:bg-slate-900">
            No published tests found for this filter.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {paginatedTests.map((t) => {
              const isFree = t.accessType === 'FREE';
              const targetHref = !isFree && !isLoggedIn ? `/login?next=${encodeURIComponent(`/exam/${t.id}`)}` : `/exam/${t.id}`;
              return (
                <div
                  key={t.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate rounded-lg bg-primary-light px-2.5 py-1 text-[11px] font-semibold text-primary-dark">
                        {t.examName || t.categoryName || 'General Exam'}{t.branchCode ? ` · ${t.branchCode}` : ''}
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${isFree ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {isFree ? 'FREE' : 'PASS / PAID'}
                      </span>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-ink-muted">{t.seriesTitle}</p>
                      <h2 className="mt-0.5 text-base font-bold text-ink dark:text-white">{t.title}</h2>
                    </div>
                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-3 text-xs dark:bg-slate-800">
                      <span className="flex items-center gap-1.5 text-ink-muted"><HelpCircle className="h-3.5 w-3.5 text-primary" /> {t.questionCount} Questions</span>
                      <span className="flex items-center gap-1.5 text-ink-muted"><Award className="h-3.5 w-3.5 text-primary" /> {t.totalMarks} Marks</span>
                      <span className="flex items-center gap-1.5 text-ink-muted"><Clock className="h-3.5 w-3.5 text-primary" /> {t.durationMin} Mins</span>
                      <span className="flex items-center gap-1.5 text-ink-muted"><MinusCircle className="h-3.5 w-3.5 text-accent" /> -{t.negativeMarks} Neg.</span>
                    </div>
                  </div>
                  <Link
                    href={targetHref}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white hover:bg-primary-dark"
                  >
                    <ClipboardCheck className="h-4 w-4" />
                    {!isFree && !isLoggedIn ? 'Login to Start Test' : 'Start Test'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
            </div>
            <PaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={filteredTests.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[12, 24, 48]}
              scrollToTop
              label="tests"
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
