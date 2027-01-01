'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  ClipboardCheck,
  Clock,
  Crown,
  HelpCircle,
  Lock,
  MinusCircle,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api, computeDiscountPercent, formatINR, getAccessToken, resolveMediaUrl } from '@/services/api';

export default function TestSeriesDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id || '';

  const [series, setSeries] = useState<any>(null);
  const [activeType, setActiveType] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const res = await api<any>(`/public/test-series/${id}`);
        setSeries(res);
      } catch (e: any) {
        setErr(e?.message || 'Test series not found');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const t of series?.tests || []) set.add(t.testType || 'full_mock');
    return Array.from(set);
  }, [series]);

  const filteredTests = useMemo(() => {
    const all = series?.tests || [];
    if (activeType === 'all') return all;
    return all.filter((t: any) => (t.testType || 'full_mock') === activeType);
  }, [series, activeType]);

  useEffect(() => {
    setPage(1);
  }, [activeType, pageSize]);

  const paginatedTests = useMemo(
    () => filteredTests.slice((page - 1) * pageSize, page * pageSize),
    [filteredTests, page, pageSize],
  );

  function startTest(t: any) {
    if (t.accessType !== 'free' && !getAccessToken()) {
      router.push(`/login?next=${encodeURIComponent(`/exam/${t.id}`)}`);
      return;
    }
    router.push(`/exam/${t.id}`);
  }

  return (
    <AppShell>
      <div className="space-y-6 pb-12">
        <Link href="/test-series" className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Test Series
        </Link>

        {loading && <div className="h-56 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}

        {err && <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-danger">{err}</div>}

        {!loading && series && (
          <>
            <section className="rounded-2xl bg-gradient-to-r from-secondary via-secondary-light to-primary-dark p-6 text-white shadow-card sm:p-8">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {series.examName && (
                      <Link href={`/exams/${series.examSlug || ''}`} className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold hover:bg-white/25">
                        {series.examName}{series.branchCode ? ` · ${series.branchCode}` : ''}
                      </Link>
                    )}
                    <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold">
                      Languages: {(series.languages || ['en', 'hi']).map((l: string) => l.toUpperCase()).join(', ')}
                    </span>
                  </div>
                  <h1 className="text-2xl font-extrabold sm:text-3xl">{series.title}</h1>
                  {series.description && <p className="text-sm text-slate-200">{series.description}</p>}
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-200">
                    <span><strong>{series.totalTests}</strong> Total Tests</span>
                    <span><strong className="text-emerald-300">{series.freeTests}</strong> Free Tests</span>
                    <span><strong className="text-amber-300">{series.paidTests}</strong> Paid Tests</span>
                    <span>Validity: <strong>{series.validityDays || 365} days</strong></span>
                  </div>
                </div>
                <div className="shrink-0 space-y-2 rounded-2xl bg-white/10 p-5 backdrop-blur-sm lg:w-64">
                  {series.thumbnailUrl && (
                    <img src={resolveMediaUrl(series.thumbnailUrl)} alt={series.title} className="h-28 w-full rounded-xl object-cover" />
                  )}
                  <p className="text-xs text-slate-200">Test Series Price</p>
                  {computeDiscountPercent(series.originalPricePaise, series.discountPricePaise) > 0 && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-300 line-through">{formatINR(series.originalPricePaise)}</span>
                      <span className="font-bold text-emerald-300">
                        ({series.discountPercent || computeDiscountPercent(series.originalPricePaise, series.discountPricePaise)}% OFF)
                      </span>
                    </div>
                  )}
                  <p className="text-2xl font-black">
                    {series.accessType === 'FREE' || Number(series.discountPricePaise || 0) === 0 ? 'FREE' : formatINR(series.discountPricePaise)}
                    {series.validityLabel ? <span className="text-sm font-bold"> for {series.validityLabel}</span> : null}
                  </p>
                  {series.accessType === 'FREE' || Number(series.discountPricePaise || 0) === 0 ? (
                    <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500/25 py-2 text-xs font-extrabold text-emerald-100">
                      FREE — No Purchase Needed
                    </span>
                  ) : (
                    <Link href="/pass" className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-extrabold text-secondary hover:bg-indigo-50">
                      <Crown className="h-4 w-4 text-amber-500" /> Unlock with Pass
                    </Link>
                  )}
                </div>
              </div>
            </section>

            {/* Category filter */}
            {categories.length > 1 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveType('all')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${activeType === 'all' ? 'bg-primary text-white' : 'bg-white border border-slate-200 text-ink-muted dark:border-slate-700 dark:bg-slate-900'}`}
                >
                  All Tests ({series.totalTests})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveType(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${activeType === cat ? 'bg-primary text-white' : 'bg-white border border-slate-200 text-ink-muted dark:border-slate-700 dark:bg-slate-900'}`}
                  >
                    {cat.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-3">
              {filteredTests.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-700 dark:bg-slate-900">
                  No published tests inside this series yet.
                </div>
              ) : (
                <>
                {paginatedTests.map((t: any) => {
                  const isFree = t.accessType === 'free';
                  return (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-ink dark:text-white">{t.title}</h3>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${isFree ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {isFree ? 'FREE' : 'PAID / PASS'}
                          </span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-ink-muted dark:bg-slate-800">
                            {(t.testType || 'full_mock').replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
                          <span className="flex items-center gap-1"><HelpCircle className="h-3.5 w-3.5 text-primary" /> {t.questionCount} Qs</span>
                          <span className="flex items-center gap-1"><Award className="h-3.5 w-3.5 text-primary" /> {t.totalMarks} Marks</span>
                          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-primary" /> {t.durationMin} Mins</span>
                          <span className="flex items-center gap-1"><MinusCircle className="h-3.5 w-3.5 text-accent" /> -{t.negativeMarks} Neg</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => startTest(t)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white ${isFree ? 'bg-accent hover:opacity-90' : 'bg-primary hover:bg-primary-dark'}`}
                      >
                        {isFree ? <ClipboardCheck className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
                        {isFree ? 'Start Free Test' : 'Start Test'}
                      </button>
                    </div>
                  );
                })}
                <PaginationBar
                  page={page}
                  pageSize={pageSize}
                  totalItems={filteredTests.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  pageSizeOptions={[10, 20, 50]}
                  label="tests"
                />
                </>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
