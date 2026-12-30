'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Download, PlayCircle, Receipt } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, getAccessToken } from '@/services/api';

function inr(paise: number | string | null | undefined) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

export default function MyLearningPage() {
  const [tab, setTab] = useState<'learning' | 'downloads' | 'purchases'>('learning');
  const [learning, setLearning] = useState<any>(null);
  const [downloads, setDownloads] = useState<any>(null);
  const [purchases, setPurchases] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qTab = new URLSearchParams(window.location.search).get('tab');
    if (qTab === 'downloads' || qTab === 'purchases') setTab(qTab);
    if (!getAccessToken()) {
      setLoading(false);
      return;
    }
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

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">My Learning Hub</h1>
            <p className="text-xs text-ink-muted">Enrolled courses, packages, continue watching, downloads & purchase history.</p>
          </div>
          <div className="flex gap-2">
            {[
              ['learning', 'My Learning', BookOpen],
              ['downloads', 'Downloads', Download],
              ['purchases', 'My Purchases', Receipt],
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

        {!getAccessToken() ? (
          <div className="rounded-xl border bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-semibold">Please sign in to access your courses, downloads, and purchases.</p>
            <Link href="/login" className="mt-4 inline-block rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white">Login</Link>
          </div>
        ) : loading ? (
          <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : tab === 'learning' ? (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="text-base font-extrabold">Continue Watching</h2>
              {(learning?.continueWatching || []).length === 0 ? (
                <p className="text-xs text-ink-muted">No watch history yet. <Link href="/engineering" className="text-primary underline">Explore engineering courses</Link>.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {learning.continueWatching.map((w: any) => (
                    <Link key={w.lectureId} href={`/learn/${w.courseId}`} className="rounded-xl border bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900">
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
            </section>
            <section className="space-y-3">
              <h2 className="text-base font-extrabold">Enrolled Courses & Packages</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(learning?.courses || []).map((c: any) => (
                  <Link key={c.id} href={`/engineering/courses/${c.id}`} className="rounded-xl border bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-bold">{c.title}</p>
                    <p className="text-xs text-ink-muted">{c.completedLectures}/{c.totalLectures} completed · Expires: {c.expiresAt ? c.expiresAt.slice(0, 10) : 'Lifetime'}</p>
                  </Link>
                ))}
                {(learning?.packages || []).map((p: any) => (
                  <div key={p.id} className="rounded-xl border bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-bold">{p.name}</p>
                    <p className="text-xs text-ink-muted">Status: {p.status} · Expires: {p.expiresAt?.slice(0, 10)}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : tab === 'downloads' ? (
          <div className="space-y-4">
            <h2 className="text-base font-extrabold">Saved & Authorized PDFs / Resources</h2>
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
                  <th className="px-4 py-3">Date</th>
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
                      <td className="px-4 py-3">{o.createdAt?.slice(0, 10)}</td>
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
