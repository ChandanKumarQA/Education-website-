import { Calendar, Clock, Radio, User } from 'lucide-react';

export interface LiveClassCardProps {
  title: string;
  teacherName: string;
  batchName: string;
  timeLabel: string;
  isLive?: boolean;
  onJoin?: () => void;
}

export default function LiveClassCard({
  title,
  teacherName,
  batchName,
  timeLabel,
  isLive = false,
  onJoin,
}: LiveClassCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-lg bg-primary-light px-2.5 py-1 text-[11px] font-semibold text-primary-dark">
            {batchName}
          </span>
          {isLive ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-accent">
              <Radio className="h-3 w-3 animate-pulse" />
              LIVE NOW
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-ink-muted dark:bg-slate-800">
              <Clock className="h-3 w-3" />
              Upcoming
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 text-base font-bold text-ink dark:text-white">{title}</h3>

        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <span className="flex items-center gap-1">
            <User className="h-3.5 w-3.5 text-primary" />
            {teacherName}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-primary" />
            {timeLabel}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onJoin}
        className={`mt-4 w-full rounded-xl py-2.5 text-xs font-semibold transition ${
          isLive
            ? 'bg-accent text-white hover:bg-red-700'
            : 'bg-primary text-white hover:bg-primary-dark'
        }`}
      >
        {isLive ? 'Join Live Class' : 'Set Reminder'}
      </button>
    </div>
  );
}
