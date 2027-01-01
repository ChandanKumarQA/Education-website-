'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Compass, Cpu, Search } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ExamIcon from '@/components/ExamIcon';
import PaginationBar from '@/components/PaginationBar';
import { api } from '@/services/api';
import { branchUrlSegment } from '@/lib/seo';

interface ExamBranch {
  id: string;
  code: string;
  name: string;
}

interface ExamItem {
  id: string;
  name: string;
  slug: string;
  shortName?: string;
  description?: string;
  categoryName: string;
  categorySlug: string;
  requiresBranch?: boolean;
  isPopular?: boolean;
  isUpcoming?: boolean;
  logoUrl?: string | null;
  branches: ExamBranch[];
}

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  examsCount: number;
}

function PublicExamsInner() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams?.get('category') || 'all';
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [activeCat, setActiveCat] = useState(initialCategory);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const res = await api<{ categories: CategoryItem[]; exams: ExamItem[] }>('/public/exams');
        setCategories(res.categories || []);
        setExams(res.exams || []);
      } catch (e: any) {
        setErr(e?.message || 'Could not load exams');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return exams.filter((e) => {
      if (activeCat !== 'all' && e.categorySlug !== activeCat) return false;
      if (!term) return true;
      return (
        e.name.toLowerCase().includes(term) ||
        String(e.shortName || '').toLowerCase().includes(term) ||
        e.categoryName.toLowerCase().includes(term) ||
        e.branches.some((b) => b.code.toLowerCase().includes(term) || b.name.toLowerCase().includes(term))
      );
    });
  }, [exams, activeCat, q]);

  useEffect(() => {
    setPage(1);
  }, [activeCat, q, pageSize]);

  const paginatedExams = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  const branchExams = useMemo(
    () => exams.filter((e) => e.branches && e.branches.length > 0 && ['ssc-je', 'rrb-je', 'gate'].includes(e.slug)),
    [exams],
  );

  return (
    <AppShell>
      <div className="space-y-6 pb-8">
        <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-8">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
            <Compass className="h-3.5 w-3.5" /> Public Exam Explorer
          </p>
          <h1 className="mt-2 text-2xl font-black sm:text-3xl">Explore All Competitive Exams</h1>
          <p className="mt-1 max-w-2xl text-sm text-indigo-100">
            Browse SSC, Railway, GATE, Engineering, PSU, State Government, Banking, Teaching, Defence &amp; Police exams without logging in.
          </p>
        </section>

        {/* Engineering & GATE Branches Highlight */}
        {branchExams.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Cpu className="h-5 w-5 text-primary" /> Engineering &amp; GATE (Branch-wise Overview)
            </h2>
            <div className="space-y-3">
              {branchExams.map((ex) => (
                <div key={ex.id} className="space-y-2">
                  <p className="text-xs font-bold text-ink-muted">{ex.name}</p>
                  <div className="flex flex-wrap gap-2">
                    {ex.branches.map((b) => (
                      <Link
                        key={b.id}
                        href={`/exams/${ex.slug}/${branchUrlSegment(ex.slug, b.code)}`}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold transition hover:border-primary hover:bg-primary/5 dark:border-slate-700 dark:bg-slate-800"
                      >
                        {ex.shortName || ex.name} {b.code} <span className="font-normal text-ink-muted">· {b.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Filter & Search */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              placeholder="Search exam or branch (e.g. GATE EC, SSC CGL, RRB JE)…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveCat('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                activeCat === 'all' ? 'bg-primary text-white' : 'bg-surface text-ink-muted dark:bg-slate-800'
              }`}
            >
              All Categories ({exams.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCat(c.slug)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  activeCat === c.slug ? 'bg-primary text-white' : 'bg-surface text-ink-muted dark:bg-slate-800'
                }`}
              >
                {c.name} ({c.examsCount})
              </button>
            ))}
          </div>
        </div>

        {err && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-danger">{err}</div>}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-muted dark:border-slate-700 dark:bg-slate-900">
            No exams match your search.
          </div>
        ) : (
          <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedExams.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-primary dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                      {ex.categoryName}
                    </span>
                    {ex.isUpcoming && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                        Upcoming
                      </span>
                    )}
                  </div>
                  <div className="flex items-start gap-3">
                    <ExamIcon
                      name={ex.name}
                      shortName={ex.shortName}
                      slug={ex.slug}
                      categorySlug={ex.categorySlug}
                      logoUrl={ex.logoUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-extrabold text-ink dark:text-white">{ex.name}</h3>
                      {ex.description && <p className="line-clamp-2 text-xs text-ink-muted">{ex.description}</p>}
                    </div>
                  </div>
                  {ex.branches.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {ex.branches.map((b) => (
                        <Link
                          key={b.id}
                          href={`/exams/${ex.slug}/${branchUrlSegment(ex.slug, b.code)}`}
                          className="rounded border border-slate-200 px-2 py-0.5 text-[10px] font-bold hover:border-primary hover:text-primary dark:border-slate-700"
                        >
                          {b.code}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                <Link
                  href={`/exams/${ex.slug}`}
                  className="mt-4 inline-flex items-center justify-center rounded-xl bg-primary py-2 text-xs font-bold text-white hover:bg-primary-dark"
                >
                  View Exam Overview →
                </Link>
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
            label="exams"
          />
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function PublicExamsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs text-ink-muted">Loading exams…</div>}>
      <PublicExamsInner />
    </Suspense>
  );
}
