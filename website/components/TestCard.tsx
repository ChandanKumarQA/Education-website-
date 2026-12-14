import Link from 'next/link';
import { ClipboardCheck, Clock, HelpCircle, Award } from 'lucide-react';

export interface TestCardProps {
  id: string;
  title: string;
  category: string;
  questionsCount: number;
  maxMarks: number;
  durationMin: number;
}

export default function TestCard({
  id,
  title,
  category,
  questionsCount,
  maxMarks,
  durationMin,
}: TestCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="rounded-lg bg-secondary/10 px-2.5 py-1 text-[11px] font-semibold uppercase text-secondary dark:bg-primary/20 dark:text-primary-light">
            {category}
          </span>
          <ClipboardCheck className="h-4 w-4 text-primary" />
        </div>
        <h3 className="line-clamp-2 text-base font-bold text-ink dark:text-white">{title}</h3>
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface p-2.5 text-center text-xs dark:bg-slate-800">
          <div>
            <p className="flex items-center justify-center gap-1 text-ink-muted">
              <HelpCircle className="h-3 w-3" /> Qs
            </p>
            <p className="font-bold text-ink dark:text-white">{questionsCount}</p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-1 text-ink-muted">
              <Award className="h-3 w-3" /> Marks
            </p>
            <p className="font-bold text-ink dark:text-white">{maxMarks}</p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-1 text-ink-muted">
              <Clock className="h-3 w-3" /> Time
            </p>
            <p className="font-bold text-ink dark:text-white">{durationMin}m</p>
          </div>
        </div>
      </div>

      <Link
        href={`/test-series?start=${id}`}
        className="mt-4 block w-full rounded-xl bg-primary py-2.5 text-center text-xs font-semibold text-white transition hover:bg-primary-dark"
      >
        Start Test
      </Link>
    </div>
  );
}
