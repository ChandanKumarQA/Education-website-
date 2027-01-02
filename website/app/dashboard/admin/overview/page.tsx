'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Crown,
  FileCheck2,
  HelpCircle,
  IndianRupee,
  MessageCircleQuestion,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react';
import { api, authed, formatINR } from '@/services/api';

export default function AdminOverviewPage() {
  const [data, setData] = useState<any>(null);
  const [integrations, setIntegrations] = useState<Record<string, any> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [ov, ints] = await Promise.all([
        authed<any>('/admin/v2/analytics/overview'),
        api<Record<string, any>>('/system/integrations').catch(() => null),
      ]);
      setData(ov);
      setIntegrations(ints);
    } catch (e: any) {
      setError(e.message || 'Sign in as an Admin to load live dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const kpis = data
    ? [
        { label: 'Total Students', value: data.totalStudents, icon: Users },
        { label: 'DAU / MAU', value: `${data.dau} / ${data.mau}`, icon: Users },
        { label: 'Active Passes', value: data.activeSubscriptions, icon: Crown },
        { label: 'Total Revenue', value: formatINR(data.totalRevenuePaise), icon: IndianRupee },
        { label: 'Exams', value: data.totalExams, icon: BookOpen },
        { label: 'Question Bank', value: data.totalQuestions, icon: HelpCircle },
        { label: 'Tests Conducted', value: data.testsConducted, icon: FileCheck2 },
        { label: 'Open Doubts / Refunds', value: `${data.openDoubts} / ${data.pendingRefunds}`, icon: MessageCircleQuestion },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-xl font-extrabold">EngineersGuru Live Admin Overview</h2>
          <p className="text-xs text-ink-muted">Real-time PostgreSQL aggregations (zero mock data).</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-primary-dark"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Could not load admin analytics</p>
            <p>{error}</p>
            <Link href="/login" className="mt-1 inline-block font-bold underline">Sign in as Admin →</Link>
          </div>
        </div>
      )}

      {loading && !data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-medium text-ink-muted">{k.label}</p>
                      <p className="mt-1 text-2xl font-extrabold">{k.value}</p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-light text-primary dark:bg-primary/20 dark:text-primary-soft">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-bold">Monthly Pass Revenue</h3>
              {data.revenueMonthly?.length === 0 ? (
                <p className="mt-4 text-xs text-ink-muted">No paid Pass orders yet.</p>
              ) : (
                <div className="mt-4 space-y-2 text-xs">
                  {data.revenueMonthly.map((m: any) => (
                    <div key={m.month} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                      <span className="font-mono font-bold">{m.month}</span>
                      <span>{m.orders} orders</span>
                      <span className="font-extrabold text-primary">{formatINR(m.revenuePaise)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">External Integration Status</h3>
                <Link href="/dashboard/admin/integrations" className="text-xs font-semibold text-primary hover:underline">
                  Details
                </Link>
              </div>
              {integrations && (
                <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  {Object.entries(integrations).map(([key, info]: [string, any]) => (
                    <div key={key} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 dark:border-slate-800">
                      <span className="truncate font-medium">{info.label}</span>
                      {info.status === 'configured' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <RotateCcw className="h-4 w-4 shrink-0 text-warning" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
