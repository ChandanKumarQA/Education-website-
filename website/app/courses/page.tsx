'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  GraduationCap,
  PlayCircle,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api, computeDiscountPercent, formatDuration, formatINR, resolveMediaUrl } from '@/services/api';

interface PublicCourse {
  id: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  pricePaise: number;
  originalPricePaise: number;
  validityDays: number;
  validityLabel?: string;
  discountPercent?: number;
  accessType: string;
  totalLectures: number;
  totalDurationSec: number;
  teacherName?: string;
  examId?: string;
  examName?: string;
  branchCode?: string;
  subjectName?: string;
  demoLecturesCount: number;
}

interface ExamOption {
  id: string;
  name: string;
  categoryName?: string;
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [examFilter, setExamFilter] = useState('');
  const [priceFilter, setPriceFilter] = useState('All');
  const [hideDemo, setHideDemo] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [cs, ex] = await Promise.all([
          api<PublicCourse[]>('/public/courses?limit=250'),
          api<ExamOption[]>('/exam-selection/exams').catch(() => []),
        ]);
        setCourses(cs);
        setExams(ex);
      } catch {
        setCourses([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const groupedExams = useMemo(() => {
    const map = new Map<string, ExamOption[]>();
    for (const ex of exams) {
      const k = ex.categoryName || 'Other Exams';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(ex);
    }
    return Array.from(map.entries());
  }, [exams]);

  const demoCount = useMemo(
    () => courses.filter((c) => c.title.startsWith('[DEMO]')).length,
    [courses],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (hideDemo && c.title.startsWith('[DEMO]')) return false;
      if (examFilter && c.examId !== examFilter) return false;
      if (priceFilter === 'Free' && c.pricePaise > 0) return false;
      if (priceFilter === 'Paid' && c.pricePaise === 0) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        String(c.description || '').toLowerCase().includes(q) ||
        String(c.examName || '').toLowerCase().includes(q) ||
        String(c.branchCode || '').toLowerCase().includes(q) ||
        String(c.teacherName || '').toLowerCase().includes(q) ||
        String(c.subjectName || '').toLowerCase().includes(q)
      );
    });
  }, [courses, search, examFilter, priceFilter, hideDemo]);

  useEffect(() => {
    setPage(1);
  }, [search, examFilter, priceFilter, hideDemo, pageSize]);

  const paginatedCourses = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <div className="rounded-2xl bg-gradient-to-r from-secondary via-secondary-light to-primary-dark p-6 text-white shadow-card sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            SUPERCOACHING &amp; SUBJECT-WISE COURSES
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Explore All Courses
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-200">
            View syllabus, teachers, prices, validity &amp; free demo videos without logging in. Enroll only when ready.
          </p>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses, exams, branches, teachers…"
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
            {['All', 'Free', 'Paid'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriceFilter(p)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  priceFilter === p ? 'bg-secondary text-white dark:bg-primary' : 'bg-surface text-ink-muted dark:bg-slate-800'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {demoCount > 0 && (
            <button
              type="button"
              onClick={() => setHideDemo((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                hideDemo ? 'border-primary bg-primary text-white' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              {hideDemo ? 'Custom Only' : `Hide [DEMO] (${demoCount})`}
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-muted dark:border-slate-700 dark:bg-slate-900">
            No published courses match your filter.
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-ink-muted">
              Showing {filtered.length} matching course(s) out of {courses.length} published
            </p>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {paginatedCourses.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition hover:-translate-y-0.5 hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    {c.thumbnailUrl ? (
                      <img src={resolveMediaUrl(c.thumbnailUrl)} alt={c.title} className="h-40 w-full object-cover" />
                    ) : (
                      <div className="flex h-40 items-center justify-center bg-gradient-to-br from-primary/15 to-accent/15 text-primary">
                        <GraduationCap className="h-12 w-12" />
                      </div>
                    )}
                    <div className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.examName && (
                          <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            {c.examName}{c.branchCode ? ` · ${c.branchCode}` : ''}
                          </span>
                        )}
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.pricePaise === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {c.pricePaise === 0 ? 'FREE' : 'PREMIUM'}
                        </span>
                        {c.demoLecturesCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <PlayCircle className="h-3 w-3" /> {c.demoLecturesCount} Demo
                          </span>
                        )}
                      </div>

                      <h2 className="line-clamp-2 text-base font-bold text-ink dark:text-white">{c.title}</h2>
                      {c.description && <p className="line-clamp-2 text-xs text-ink-muted">{c.description}</p>}

                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-ink-muted">
                        <span className="flex items-center gap-1"><UserCheck className="h-3.5 w-3.5" /> {c.teacherName || 'EngineersGuru Faculty'}</span>
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {c.totalLectures} lectures · {formatDuration(c.totalDurationSec)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 p-4 dark:border-slate-800">
                    <div>
                      {computeDiscountPercent(c.originalPricePaise, c.pricePaise) > 0 && (
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-ink-muted line-through">
                            {formatINR(c.originalPricePaise)}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            ({c.discountPercent || computeDiscountPercent(c.originalPricePaise, c.pricePaise)}% OFF)
                          </span>
                        </div>
                      )}
                      <p className="text-lg font-black text-ink dark:text-white">
                        {c.pricePaise === 0 ? 'Free' : formatINR(c.pricePaise)}
                        {c.validityLabel ? <span className="text-xs font-bold"> for {c.validityLabel}</span> : null}
                      </p>
                      {!c.validityLabel && (
                        <p className="text-[10px] text-ink-muted">Validity: {c.validityDays || 365} days</p>
                      )}
                    </div>
                    <Link
                      href={`/courses/${c.id}`}
                      className="shrink-0 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark"
                    >
                      View Details →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <PaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[12, 24, 48]}
              scrollToTop
              label="courses"
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
