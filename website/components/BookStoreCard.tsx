'use client';

import { ArrowDown, BookOpen } from 'lucide-react';
import { computeDiscountPercent, formatINR, resolveMediaUrl } from '@/services/api';

export interface BookStoreItem {
  id: string;
  title: string;
  author?: string | null;
  description?: string | null;
  coverUrl?: string | null;
  hasPdf?: boolean;
  allowDownload?: boolean;
  bookCategory?: string | null;
  badgeLabel?: string | null;
  isFeatured?: boolean;
  pages?: number;
  accessType?: string;
  originalPricePaise?: number | string;
  pricePaise?: number | string;
  validityLabel?: string | null;
  discountPercent?: number;
  examName?: string | null;
  examShort?: string | null;
  subjectName?: string | null;
}

export function classifyBookSection(book: BookStoreItem): 'gate' | 'railway' | 'other' {
  const cat = String(book.bookCategory || '').toLowerCase();
  if (cat === 'gate') return 'gate';
  if (cat === 'railway') return 'railway';
  const hay = `${book.title || ''} ${book.examName || ''} ${book.examShort || ''} ${book.subjectName || ''}`.toLowerCase();
  if (/\bgate\b/.test(hay)) return 'gate';
  if (/\b(rrb|railway|railways|ntpc|alp|group[\s-]?d|rpf|technician)\b/.test(hay)) return 'railway';
  return 'other';
}

function fallbackGradient(section: 'gate' | 'railway' | 'other') {
  if (section === 'gate') {
    return 'from-indigo-50 via-white to-violet-100 dark:from-indigo-950/60 dark:via-slate-900 dark:to-violet-950/60';
  }
  if (section === 'railway') {
    return 'from-sky-50 via-white to-rose-50 dark:from-sky-950/60 dark:via-slate-900 dark:to-rose-950/50';
  }
  return 'from-amber-50 via-white to-emerald-50 dark:from-amber-950/50 dark:via-slate-900 dark:to-emerald-950/50';
}

function spineGradient(section: 'gate' | 'railway' | 'other') {
  if (section === 'gate') return 'from-indigo-700 to-violet-600';
  if (section === 'railway') return 'from-sky-600 to-blue-700';
  return 'from-slate-800 to-primary-dark';
}

export default function BookStoreCard({
  book,
  onClick,
}: {
  book: BookStoreItem;
  onClick?: () => void;
}) {
  const coverSrc = resolveMediaUrl(book.coverUrl);
  const section = classifyBookSection(book);
  const isFree = book.accessType === 'free' || Number(book.pricePaise || 0) === 0;
  const origPaise = Number(book.originalPricePaise || 0);
  const pricePaise = isFree ? 0 : Number(book.pricePaise || 0);
  const pct = book.discountPercent || computeDiscountPercent(origPaise, pricePaise);
  const badge = book.badgeLabel?.trim() || (isFree ? 'FREE' : null);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex h-full w-full flex-col text-left focus:outline-none"
    >
      {/* Square Rounded Book Cover */}
      <div
        className={`relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br ${fallbackGradient(section)} shadow-sm transition duration-200 group-hover:-translate-y-1 group-hover:shadow-lg dark:border-slate-800`}
      >
        {coverSrc ? (
          <img
            src={coverSrc}
            alt={book.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-5">
            <div className={`relative flex h-full w-[78%] flex-col justify-between overflow-hidden rounded-r-lg rounded-l-sm bg-gradient-to-br ${spineGradient(section)} p-3.5 text-white shadow-xl ring-1 ring-black/10`}>
              <div className="absolute inset-y-0 left-0 w-2 bg-black/25" />
              <div className="pl-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/75">
                  EngineersGuru Books
                </p>
                <p className="mt-1 inline-block rounded bg-white/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase">
                  {book.bookCategory || book.examShort || (section === 'other' ? 'Exam' : section)}
                </p>
              </div>
              <p className="line-clamp-3 pl-2 text-xs font-extrabold leading-snug sm:text-sm">
                {book.title}
              </p>
              <div className="flex items-center justify-between pl-2 text-[9px] font-semibold text-white/80">
                <span className="truncate">{book.author || 'Expert Faculty'}</span>
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
              </div>
            </div>
          </div>
        )}

        {badge && (
          <span
            className={`absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase shadow-sm ${
              badge.toUpperCase() === 'FREE'
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-400 text-slate-900'
            }`}
          >
            {badge}
          </span>
        )}
      </div>

      {/* Title */}
      <h3 className="mt-3 line-clamp-2 text-[13px] font-bold leading-snug text-ink group-hover:text-primary dark:text-white sm:text-sm">
        {book.title}
      </h3>

      {/* Price Strip: ↓57%  ₹1,647  ₹699 */}
      <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 text-xs sm:text-[13px]">
        {isFree ? (
          <>
            {origPaise > 0 && (
              <>
                <span className="inline-flex items-center font-extrabold text-emerald-600 dark:text-emerald-400">
                  <ArrowDown className="h-3 w-3" />100%
                </span>
                <span className="text-slate-400 line-through">{formatINR(origPaise)}</span>
              </>
            )}
            <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">FREE</span>
          </>
        ) : (
          <>
            {pct > 0 && (
              <span className="inline-flex items-center font-extrabold text-emerald-600 dark:text-emerald-400">
                <ArrowDown className="h-3 w-3" />{pct}%
              </span>
            )}
            {origPaise > pricePaise && (
              <span className="text-slate-400 line-through">{formatINR(origPaise)}</span>
            )}
            <span className="text-sm font-black text-ink dark:text-white">
              {formatINR(pricePaise)}
            </span>
          </>
        )}
      </div>
      {book.validityLabel && (
        <p className="mt-0.5 text-[10px] font-medium text-ink-muted">for {book.validityLabel}</p>
      )}
    </button>
  );
}
