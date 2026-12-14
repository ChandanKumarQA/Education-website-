'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  UserCheck,
  GraduationCap,
  BookOpen,
  ClipboardList,
  IndianRupee,
  Video,
  FileCheck2,
  TrendingUp,
  RefreshCw,
  Calendar,
  Search,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import {
  ADMIN_KPIS,
  REVENUE_SERIES,
  MOCK_COURSE_PERF,
  MOCK_ENROLLMENTS,
  MOCK_UPCOMING_CLASSES,
  MOCK_TRANSACTIONS,
  MOCK_ACTIVITIES,
} from '@/services/adminMock';

const KPI_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  students: Users,
  active: UserCheck,
  teachers: GraduationCap,
  courses: BookOpen,
  enrollments: ClipboardList,
  revenue: IndianRupee,
  live: Video,
  tests: FileCheck2,
};

export default function AdminOverviewPage() {
  const [dateRange, setDateRange] = useState('Last 30 Days');
  const [revTab, setRevTab] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [courseSearch, setCourseSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  function handleRefresh() {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  }

  const revData = REVENUE_SERIES[revTab];
  const maxRev = Math.max(...revData.map((d) => d.value), 1);

  const filteredCourses = MOCK_COURSE_PERF.filter(
    (c) =>
      c.name.toLowerCase().includes(courseSearch.toLowerCase()) ||
      c.teacher.toLowerCase().includes(courseSearch.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-ink dark:text-white sm:text-2xl">
            Welcome back, Admin!
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
            Here&apos;s what&apos;s happening with your learning platform today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-3 py-2 text-xs font-medium text-ink-muted dark:bg-slate-800">
            <Calendar className="h-3.5 w-3.5 text-primary" />
            {today}
          </span>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label="Date range"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option>Today</option>
            <option>Last 7 Days</option>
            <option>Last 30 Days</option>
            <option>This Year</option>
          </select>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-primary-dark"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* 8 KPI Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ADMIN_KPIS.map((kpi) => {
          const Icon = KPI_ICONS[kpi.id] || TrendingUp;
          return (
            <div
              key={kpi.id}
              className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-ink-muted">{kpi.label}</p>
                  <p className="mt-1.5 text-2xl font-bold text-ink dark:text-white">{kpi.value}</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-xs">
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-600">
                  <ArrowUpRight className="h-3 w-3" />
                  {kpi.change}
                </span>
                <span className="text-ink-muted">{kpi.period}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Revenue Analytics + Student Analytics */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Revenue Chart */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 xl:col-span-2">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-bold text-ink dark:text-white">Revenue Analytics</h3>
              <p className="text-xs text-ink-muted">Total: ₹42.8L • Avg: ₹7.1L/mo • +22.1% growth</p>
            </div>
            <div className="inline-flex rounded-xl bg-surface p-1 dark:bg-slate-800">
              {(['daily', 'monthly', 'yearly'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRevTab(tab)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                    revTab === tab
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex h-52 items-end gap-3 sm:gap-5">
            {revData.map((item) => {
              const pct = Math.max(12, Math.round((item.value / maxRev) * 100));
              return (
                <div key={item.label} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[10px] font-semibold text-ink-muted">
                    ₹{(item.value / 1000).toFixed(0)}k
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-xl bg-gradient-to-t from-primary to-teal-400 transition-all duration-300 hover:from-primary-dark hover:to-primary"
                      style={{ height: `${pct}%` }}
                      title={`${item.label}: ₹${item.value.toLocaleString('en-IN')}`}
                    />
                  </div>
                  <span className="text-xs font-medium text-ink-muted">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Student Analytics */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-bold text-ink dark:text-white">Student Analytics</h3>
          <p className="text-xs text-ink-muted">Active vs Inactive & Course Breakdown</p>

          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex justify-between text-xs font-semibold">
                <span>Active Students (8,940)</span>
                <span className="text-primary">71.6%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full w-[71.6%] rounded-full bg-primary" />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-xs font-semibold">
                <span>Inactive Students (3,540)</span>
                <span className="text-ink-muted">28.4%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full w-[28.4%] rounded-full bg-slate-400" />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-muted">
                Top Course Enrollments
              </p>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="truncate font-medium">Foundation & Aptitude</span>
                  <span className="font-bold text-ink dark:text-white">4,520</span>
                </div>
                <div className="flex justify-between">
                  <span className="truncate font-medium">Full Stack Web Dev</span>
                  <span className="font-bold text-ink dark:text-white">1,920</span>
                </div>
                <div className="flex justify-between">
                  <span className="truncate font-medium">Python & Data Science</span>
                  <span className="font-bold text-ink dark:text-white">1,350</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Course Performance Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-ink dark:text-white">Course Performance</h3>
            <p className="text-xs text-ink-muted">Overview of top performing courses and revenue</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
              placeholder="Search course or teacher..."
              className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-xs outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
              <tr>
                <th className="px-5 py-3 font-semibold">Course Name</th>
                <th className="px-5 py-3 font-semibold">Teacher</th>
                <th className="px-5 py-3 font-semibold">Students</th>
                <th className="px-5 py-3 font-semibold">Enrollments</th>
                <th className="px-5 py-3 font-semibold">Revenue</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredCourses.map((c) => (
                <tr key={c.id} className="hover:bg-surface/60 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-ink dark:text-white">{c.name}</td>
                  <td className="px-5 py-3.5 text-ink-muted">{c.teacher}</td>
                  <td className="px-5 py-3.5">{c.students.toLocaleString()}</td>
                  <td className="px-5 py-3.5">{c.enrollments.toLocaleString()}</td>
                  <td className="px-5 py-3.5 font-semibold text-ink dark:text-white">{c.revenue}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        c.status === 'Published'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href="/dashboard/admin/courses"
                      className="font-semibold text-primary hover:text-primary-dark"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Enrollments & Upcoming Live Classes */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
            <h3 className="text-base font-bold text-ink dark:text-white">Recent Enrollments</h3>
            <Link href="/dashboard/admin/enrollments" className="text-xs font-semibold text-primary">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Course</th>
                  <th className="px-4 py-2.5 font-semibold">Amount</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {MOCK_ENROLLMENTS.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 font-semibold text-ink dark:text-white">{e.student}</td>
                    <td className="px-4 py-3 text-ink-muted">{e.course}</td>
                    <td className="px-4 py-3 font-semibold">{e.amount}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          e.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : e.status === 'Free'
                            ? 'bg-primary-light text-primary-dark'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {e.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upcoming Live Classes */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-ink dark:text-white">Upcoming Live Classes</h3>
            <Link href="/dashboard/admin/live-classes" className="text-xs font-semibold text-primary">
              Manage
            </Link>
          </div>
          <div className="space-y-3">
            {MOCK_UPCOMING_CLASSES.map((lc) => (
              <div
                key={lc.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-surface p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-ink dark:text-white">
                      {lc.title}
                    </span>
                    {lc.status === 'Live' && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-accent">
                        LIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {lc.teacher} • {lc.batch} • {lc.date} at {lc.time}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-primary">
                  {lc.students} joined
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions & Recent Activities */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900 xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
            <h3 className="text-base font-bold text-ink dark:text-white">Recent Transactions</h3>
            <Link href="/dashboard/admin/payments" className="text-xs font-semibold text-primary">
              All Payments
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Txn ID</th>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Method</th>
                  <th className="px-4 py-2.5 font-semibold">Amount</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {MOCK_TRANSACTIONS.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-ink dark:text-white">
                      {t.id}
                    </td>
                    <td className="px-4 py-3">{t.student}</td>
                    <td className="px-4 py-3 text-ink-muted">{t.method}</td>
                    <td className="px-4 py-3 font-semibold">{t.amount}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          t.status === 'Success'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-accent'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Activity Timeline */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-bold text-ink dark:text-white">Recent Activities</h3>
          <div className="space-y-4">
            {MOCK_ACTIVITIES.map((a) => (
              <div key={a.id} className="flex items-start gap-3">
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">
                  <Clock className="h-3.5 w-3.5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-ink dark:text-white">{a.title}</p>
                  <p className="text-[11px] text-ink-muted">{a.desc}</p>
                  <p className="mt-0.5 text-[10px] font-medium text-primary">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
