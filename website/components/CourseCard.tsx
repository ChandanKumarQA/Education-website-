import Link from 'next/link';
import { Clock, PlayCircle, Star, User } from 'lucide-react';
import { computeDiscountPercent, resolveMediaUrl } from '@/services/api';

export interface CourseCardProps {
  id: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  pricePaise: number;
  originalPricePaise?: number;
  validityLabel?: string;
  teacherName?: string;
  duration?: string;
  lecturesCount?: number;
  rating?: number;
  category?: string;
}

export default function CourseCard({
  id,
  title,
  description,
  thumbnailUrl,
  pricePaise,
  originalPricePaise,
  validityLabel,
  teacherName = 'Expert Faculty',
  duration = '42h 30m',
  lecturesCount = 48,
  rating = 4.8,
  category = 'Featured',
}: CourseCardProps) {
  const priceRupees = Math.round(pricePaise / 100);
  const originalRupees = originalPricePaise ? Math.round(originalPricePaise / 100) : 0;
  const offPct = computeDiscountPercent(originalPricePaise, pricePaise);
  const imgSrc = resolveMediaUrl(thumbnailUrl);

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900">
      {/* Thumbnail Banner */}
      {imgSrc ? (
        <div className="relative h-40 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          <img src={imgSrc} alt={title} className="h-full w-full object-cover" />
          <span className="absolute left-3 top-3 inline-block rounded-full bg-black/50 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            {category}
          </span>
          <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-black/45 px-2 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{rating.toFixed(1)}</span>
          </div>
        </div>
      ) : (
        <div className="relative h-40 bg-gradient-to-br from-secondary via-secondary-light to-primary p-4 text-white">
          <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
            {category}
          </span>
          <div className="mt-3 line-clamp-2 text-lg font-bold leading-snug">{title}</div>
          <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-black/30 px-2 py-1 text-xs font-semibold backdrop-blur-sm">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{rating.toFixed(1)}</span>
          </div>
        </div>
      )}

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-3">
          {imgSrc && (
            <h3 className="line-clamp-2 text-sm font-extrabold text-ink dark:text-white">{title}</h3>
          )}
          {description && (
            <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">{description}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted">
            <span className="flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-primary" />
              {teacherName}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {duration}
            </span>
            <span className="flex items-center gap-1">
              <PlayCircle className="h-3.5 w-3.5 text-primary" />
              {lecturesCount} Lectures
            </span>
          </div>
        </div>

        {/* Price & Actions */}
        <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="mb-3 space-y-0.5">
            {offPct > 0 && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-ink-muted line-through">
                  ₹{originalRupees.toLocaleString('en-IN')}
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  ({offPct}% OFF)
                </span>
              </div>
            )}
            <p className="text-lg font-extrabold text-ink dark:text-white">
              {pricePaise === 0 ? 'Free' : `₹${priceRupees.toLocaleString('en-IN')}`}
              {validityLabel ? <span className="text-sm font-bold"> for {validityLabel}</span> : null}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href={`/courses/${id}`}
              className="rounded-xl border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-ink transition hover:border-primary hover:text-primary dark:border-slate-700 dark:text-slate-200"
            >
              View Details
            </Link>
            <Link
              href={`/checkout?courseId=${id}`}
              className="rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-primary-dark"
            >
              {pricePaise === 0 ? 'Enroll Free' : 'Buy Now'}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
