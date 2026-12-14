import { BookOpen, Clock, Target, Award } from 'lucide-react';

interface StatItem {
  label: string;
  value: string;
  subtext: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
}

const DEFAULT_STATS: StatItem[] = [
  {
    label: 'Enrolled Courses',
    value: '3',
    subtext: '1 in progress',
    icon: BookOpen,
    colorClass: 'bg-primary-light text-primary',
  },
  {
    label: 'Learning Hours',
    value: '24.5h',
    subtext: '+3.2h this week',
    icon: Clock,
    colorClass: 'bg-blue-50 text-blue-600',
  },
  {
    label: 'Test Accuracy',
    value: '84%',
    subtext: 'Top 12% of batch',
    icon: Target,
    colorClass: 'bg-emerald-50 text-emerald-600',
  },
  {
    label: 'Certificates',
    value: '2',
    subtext: 'Verified credentials',
    icon: Award,
    colorClass: 'bg-amber-50 text-amber-600',
  },
];

export default function DashboardStats({ stats = DEFAULT_STATS }: { stats?: StatItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900"
          >
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.colorClass}`}>
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">{stat.label}</p>
              <p className="text-2xl font-bold text-ink dark:text-white">{stat.value}</p>
              <p className="truncate text-xs text-ink-muted">{stat.subtext}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
