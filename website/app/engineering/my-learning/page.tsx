'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  PlayCircle,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateTimeUserTZ, getAccessToken } from '@/services/api';

function inr(paise: number | string | null | undefined) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

function ValidityCard({
  title,
  subtitle,
  purchasedAt,
  activatedAt,
  expiresAt,
  remainingDays,
  effectiveStatus,
  primaryHref,
  primaryLabel,
  renewHref,
}: {
  title: string;
  subtitle: string;
  purchasedAt?: string | null;
  activatedAt?: string | null;
  expiresAt?: string | null;
  remainingDays?: number;
  effectiveStatus?: 'active' | 'expired' | 'revoked';
  primaryHref: string;
  primaryLabel: string;
  renewHref: string;
}) {
  const expired = effectiveStatus === 'expired' || effectiveStatus === 'revoked';
  return (
    <div
      className={`space-y-3 rounded-2xl border p-5 shadow-card ${
        expired
          ? 'border-red-200 bg-red-50/40 dark:border-red-900/50 dark:bg-red-950/20'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold text-ink dark:text-white">{title}</p>
          <p className="text-[11px] text-ink-muted">{subtitle}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
            expired ? 'bg-red-100 text-danger' : 'bg-emerald-100 text-emerald-700'
          }`}
        >
          {expired ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
          {expired ? (effectiveStatus === 'revoked' ? 'Revoked' : 'Expired') : 'Active'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-[11px] dark:bg-slate-800/70 sm:grid-cols-2">
        <div>
          <p className="text-ink-muted">Purchase Date</p>
          <p className="font-semibold text-ink dark:text-white">{formatDateTimeUserTZ(purchasedAt)}</p>
        </div>
        <div>
          <p className="text-ink-muted">Activation Date</p>
          <p className="font-semibold text-ink dark:text-white">{formatDateTimeUserTZ(activatedAt || purchasedAt)}</p>
        </div>
        <div>
          <p className="text-ink-muted">Expiry Date</p>
          <p className="font-semibold text-ink dark:text-white">
            {expiresAt ? `Valid until ${formatDateTimeUserTZ(expiresAt)}` : '365 Days Rolling'}
          </p>
        </div>
        <div>
          <p className="text-ink-muted">Remaining Days</p>
          <p className={`inline-flex items-center gap-1 font-bold ${expired ? 'text-danger' : 'text-emerald-700 dark:text-emerald-400'}`}>
            <Clock className="h-3.5 w-3.5" /> {expired ? '0 days remaining' : `${remainingDays ?? 0} day(s) remaining`}
          </p>
        </div>
      </div>

      {expired ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-white p-3 text-xs dark:border-red-900/50 dark:bg-slate-900">
          <span className="font-semibold text-danger">Your access has expired. Renew now.</span>
          <Link
            href={renewHref}
            className="inline-flex items-center gap-1.5 rounded-lg bg-danger px-3.5 py-1.5 font-bold text-white hover:opacity-90"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Renew / Buy Again
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={primaryHref}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark"
          >
            {primaryLabel}
          </Link>
          <Link
            href={renewHref}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-ink-muted hover:border-primary hover:text-primary dark:border-slate-700"
          >
            Extend / View Plan
          </Link>
        </div>
      )}
    </div>
  );
}

export default function MyLearningPage() {
  const [tab, setTab] = useState<'learning' | 'downloads' | 'purchases'>('learning');
  const [learning, setLearning] = useState<any>(null);
  const [downloads, setDownloads] = useState<any>(null);
  const [purchases, setPurchases] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    const qTab = new URLSearchParams(window.location.search).get('tab');
    if (qTab === 'downloads' || qTab === 'purchases') setTab(qTab);
    if (!getAccessToken()) {
      setLoggedIn(false);
      setLoading(false);
      return;
    }
    setLoggedIn(true);
    Promise.all([
      authed<any>('/engineering/my-learning').catch(() => null),
      authed<any>('/engineering/downloads').catch(() => null),
      authed<any>('/engineering/my-purchases').catch(() => null),
    ]).then(([l, d, p]) => {
      setLearning(l);
      setDownloads(d);
      setPurchases(p);
      setLoading(false);
    });
  }, []);

  const hasPurchased =
    (learning?.courses?.length || 0) +
      (learning?.packages?.length || 0) +
      (learning?.testSeries?.length || 0) >
    0;

  return (
    <AppShell>
      <div className="space-y-6 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">My Learning &amp; Purchases</h1>
            <p className="text-xs text-ink-muted">
              Exact rolling validity (default 365 × 24 hours from payment confirmation UTC, displayed in your local timezone). Progress &amp; scores are preserved even after expiry.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              ['learning', 'My Learning', BookOpen],
              ['downloads', 'Downloads', Download],
              ['purchases', 'Purchase History', Receipt],
            ].map(([k, label, Icon]: any) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
                  tab === k ? 'bg-primary text-white' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        {!loggedIn ? (
          <div className="rounded-xl border bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-semibold">Please sign in to access your courses, validity dates, downloads, and purchases.</p>
            <Link href="/login?next=/engineering/my-learning" className="mt-4 inline-block rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white">Login</Link>
          </div>
        ) : loading ? (
          <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : tab === 'learning' ? (
          <div className="space-y-6">
            {/* Enrolled Courses, Packages & Test Series with exact Purchase/Expiry Timestamps */}
            <section className="space-y-3">
              <h2 className="text-base font-extrabold">Courses, Packages &amp; Test Series Validity</h2>
              {!hasPurchased ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-700 dark:bg-slate-900">
                  No enrolled courses or paid test series yet. Explore <Link href="/courses" className="font-bold text-primary underline">Courses</Link> or <Link href="/test-series" className="font-bold text-primary underline">Test Series</Link>.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {(learning?.courses || []).map((c: any) => (
                    <ValidityCard
                      key={`c-${c.id}`}
                      title={c.title}
                      subtitle={`Course · ${c.completedLectures || 0}/${c.totalLectures || 0} lectures completed`}
                      purchasedAt={c.purchasedAt}
                      activatedAt={c.activatedAt}
                      expiresAt={c.expiresAt}
                      remainingDays={c.remainingDays}
                      effectiveStatus={c.effectiveStatus}
                      primaryHref={`/learn/${c.id}`}
                      primaryLabel="Continue Course"
                      renewHref={`/courses/${c.id}`}
                    />
                  ))}
                  {(learning?.testSeries || []).map((ts: any) => (
                    <ValidityCard
                      key={`ts-${ts.id}`}
                      title={ts.title}
                      subtitle="Test Series"
                      purchasedAt={ts.purchasedAt}
                      activatedAt={ts.activatedAt}
                      expiresAt={ts.expiresAt}
                      remainingDays={ts.remainingDays}
                      effectiveStatus={ts.effectiveStatus}
                      primaryHref={`/test-series/${ts.id}`}
                      primaryLabel="Open Test Series"
                      renewHref={`/test-series/${ts.id}`}
                    />
                  ))}
                  {(learning?.packages || []).map((p: any) => (
                    <ValidityCard
                      key={`p-${p.id}`}
                      title={p.name}
                      subtitle="Exam Preparation Package"
                      purchasedAt={p.purchasedAt || p.startsAt}
                      activatedAt={p.activatedAt || p.startsAt}
                      expiresAt={p.expiresAt}
                      remainingDays={p.remainingDays}
                      effectiveStatus={p.effectiveStatus}
                      primaryHref="/engineering"
                      primaryLabel="Open Package Content"
                      renewHref="/engineering"
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Continue Watching (Preserved even after expiry!) */}
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <PlayCircle className="h-5 w-5 text-primary" /> Continue Watching &amp; Watch History
              </h2>
              {(learning?.continueWatching || []).length === 0 ? (
                <p className="text-xs text-ink-muted">No watch history yet. <Link href="/courses" className="text-primary underline">Explore courses</Link>.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {learning.continueWatching.map((w: any) => (
                    <Link key={w.lectureId} href={`/courses/${w.courseId}`} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-xs font-bold">{w.lectureTitle}</p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">{w.courseTitle}</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className="h-full bg-accent" style={{ width: `${w.watchedPercent || 0}%` }} />
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-primary">
                        <PlayCircle className="h-3 w-3" /> {Math.round(Number(w.watchedPercent || 0))}% watched
                      </p>
                    </Link>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-ink-muted">
                <Link href="/attempted-tests" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">
                  <ClipboardCheck className="h-3.5 w-3.5" /> View Full Test Attempt History &amp; Scores →
                </Link>
              </p>
            </section>
          </div>
        ) : tab === 'downloads' ? (
          <div className="space-y-4">
            <h2 className="text-base font-extrabold">Saved &amp; Authorized PDFs / Resources</h2>
            {[...(downloads?.saved || []), ...(downloads?.availableResources || [])].length === 0 ? (
              <p className="rounded-xl border bg-white p-6 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
                No downloadable PDFs attached yet. Visit <Link href="/study-notes" className="text-primary underline">Study Notes</Link> or <Link href="/books" className="text-primary underline">Books</Link>.
              </p>
            ) : (
              <div className="space-y-2">
                {[...(downloads?.saved || []), ...(downloads?.availableResources || [])].map((d: any, i: number) => (
                  <div key={i} className="flex items-center justify-between rounded-xl border bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      <p className="font-bold">{d.title}</p>
                      <p className="text-ink-muted">{d.resourceType}</p>
                    </div>
                    <a href={d.url} target="_blank" rel="noreferrer" className="rounded-lg bg-accent px-3 py-1.5 font-bold text-white">Open / Download</a>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-slate-800">
                {(purchases?.orders || []).length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No orders yet.</td></tr>
                ) : (
                  purchases.orders.map((o: any) => (
                    <tr key={`${o.type}-${o.id}`}>
                      <td className="px-4 py-3 font-bold">{o.name}</td>
                      <td className="px-4 py-3 uppercase">{o.type}</td>
                      <td className="px-4 py-3 font-semibold">{inr(o.amountPaise)}</td>
                      <td className="px-4 py-3">{o.status}</td>
                      <td className="px-4 py-3">{formatDateTimeUserTZ(o.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
