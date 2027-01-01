'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  scrollToTop?: boolean;
  compact?: boolean;
  label?: string;
}

function getPageNumbers(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(totalPages - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export default function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  scrollToTop = false,
  compact = false,
  label = 'items',
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  if (totalItems === 0) return null;
  if (totalPages <= 1 && !onPageSizeChange) return null;

  function go(next: number) {
    const clamped = Math.min(Math.max(1, next), totalPages);
    if (clamped === safePage) return;
    onPageChange(clamped);
    if (scrollToTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const pageNumbers = getPageNumbers(safePage, totalPages);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900 ${
        compact ? 'px-3 py-2' : 'px-4 py-3'
      }`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Showing <strong className="text-ink dark:text-white">{start}</strong>–
          <strong className="text-ink dark:text-white">{end}</strong> of{' '}
          <strong className="text-ink dark:text-white">{totalItems}</strong> {label}
        </span>
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5">
            <span>Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              aria-label="Items per page"
              className="rounded-lg border border-slate-200 bg-surface px-2 py-1 text-xs font-semibold text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => go(safePage - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-ink transition hover:border-primary hover:text-primary disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {!compact && <span className="hidden sm:inline">Prev</span>}
          </button>

          {pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`e-${idx}`} className="px-1.5 text-slate-400">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => go(item)}
                aria-current={item === safePage ? 'page' : undefined}
                className={`h-8 min-w-[2rem] rounded-lg px-2 text-xs font-bold transition ${
                  item === safePage
                    ? 'bg-primary text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-ink hover:border-primary hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {item}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => go(safePage + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-ink transition hover:border-primary hover:text-primary disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label="Next page"
          >
            {!compact && <span className="hidden sm:inline">Next</span>}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </nav>
      )}
    </div>
  );
}
