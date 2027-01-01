'use client';

import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Newspaper } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api, computeDiscountPercent, formatDateIST, formatINR, resolveMediaUrl } from '@/services/api';

const CATEGORIES = ['', 'national', 'international', 'economy', 'science', 'sports', 'schemes', 'static_gk'];

export default function CurrentAffairsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
    api<any[]>(`/current-affairs${cat ? `?category=${cat}` : ''}`)
      .then(setItems)
      .catch(() => setItems([]));
  }, [cat]);

  const paginatedItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Newspaper className="h-6 w-6 text-accent" /> GK & Current Affairs
          </h1>
          <p className="text-sm text-ink-muted">Daily news digests, government schemes, economy, science & static GK.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c || 'all'}
              type="button"
              onClick={() => setCat(c)}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                cat === c ? 'bg-primary text-white' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
              }`}
            >
              {c ? c.replace('_', ' ') : 'All'}
            </button>
          ))}
        </div>
        {items.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No current affairs articles found.
          </p>
        ) : (
          <div className="space-y-4">
            {paginatedItems.map((a) => {
              const isFree = a.accessType === 'free' || Number(a.pricePaise || 0) === 0;
              const pct = a.discountPercent || computeDiscountPercent(a.originalPricePaise, a.pricePaise);
              const imgSrc = resolveMediaUrl(a.thumbnailUrl);
              return (
                <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {imgSrc && (
                      <img src={imgSrc} alt={a.title} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-teal-50 px-2 py-0.5 font-bold uppercase text-accent dark:bg-teal-950/40">
                            {a.category}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${isFree ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {isFree ? 'FREE' : String(a.accessType || 'PAID').toUpperCase()}
                          </span>
                        </div>
                        <span className="text-ink-muted">{formatDateIST(a.publishedOn)}</span>
                      </div>
                      <h2 className="mt-2 text-base font-bold">{a.title}</h2>
                      {(pct > 0 || !isFree || a.validityLabel) && (
                        <div className="mt-1.5 space-y-0.5">
                          {pct > 0 && (
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="text-ink-muted line-through">{formatINR(a.originalPricePaise)}</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">({pct}% OFF)</span>
                            </div>
                          )}
                          <p className="text-sm font-extrabold text-ink dark:text-white">
                            {isFree ? 'FREE' : formatINR(a.pricePaise)}
                            {a.validityLabel ? <span className="text-xs font-bold"> for {a.validityLabel}</span> : null}
                          </p>
                        </div>
                      )}
                      <p className="mt-2 text-sm text-ink-muted dark:text-slate-300">{a.body}</p>
                      {a.sourceUrl && (
                        <a href={a.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                          Source <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
            <PaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={items.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[10, 20, 50]}
              scrollToTop
              label="articles"
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
