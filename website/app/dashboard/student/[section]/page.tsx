'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Bell,
  BookOpen,
  Calendar,
  ExternalLink,
  HelpCircle,
  MessageCircleQuestion,
  PlayCircle,
  Radio,
  Share2,
  ShoppingBag,
  User,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, formatDateTimeUserTZ, formatINR, getAccessToken } from '@/services/api';

interface LiveClassRow {
  id: string;
  title: string;
  startsAt?: string;
  endsAt?: string | null;
  teacherName?: string | null;
  courseId?: string | null;
  courseTitle?: string | null;
  status?: string | null;
  provider?: string | null;
  accessType?: string | null;
  examShort?: string | null;
  examName?: string | null;
  branchCode?: string | null;
  isPurchased?: boolean;
  matchesPreference?: boolean;
  canJoin?: boolean;
}

export default function StudentSectionPage() {
  const params = useParams<{ section: string }>();
  const section = params?.section || 'live-classes';

  const [loading, setLoading] = useState(true);
  const [liveClasses, setLiveClasses] = useState<LiveClassRow[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    async function load() {
      try {
        if (section === 'live-classes') {
          if (getAccessToken()) {
            // Logged-in students see strictly purchased courses + selected exam preference (e.g. GATE ECE) live classes.
            const myRes = await authed<LiveClassRow[]>('/live/upcoming').catch(() => []);
            if (active) setLiveClasses(Array.isArray(myRes) ? myRes : []);
          } else {
            const pubRes = await api<{ liveClasses?: LiveClassRow[] }>('/public/overview').catch(() => ({ liveClasses: [] }));
            if (active) setLiveClasses(Array.isArray(pubRes?.liveClasses) ? pubRes.liveClasses : []);
          }
        } else if (section === 'notifications' && getAccessToken()) {
          const rows = await authed<any[]>('/notifications').catch(() => []);
          if (active) setNotifications(Array.isArray(rows) ? rows : []);
        } else if (section === 'my-orders' && getAccessToken()) {
          const rows = await authed<any[]>('/me/payments').catch(() => []);
          if (active) setPayments(Array.isArray(rows) ? rows : []);
        } else if (section === 'e-books' || section === 'online-books') {
          const pubRes = await api<{ books?: any[] }>('/public/overview').catch(() => ({ books: [] }));
          if (active) setBooks(pubRes?.books || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [section]);

  const nowMs = Date.now();

  return (
    <AppShell>
      <div className="space-y-6">
        {section === 'live-classes' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
                  <Radio className="h-6 w-6 text-red-600" /> Live Classes
                </h1>
                <p className="mt-1 text-sm text-ink-muted dark:text-slate-400">
                  Ongoing &amp; upcoming live sessions scheduled on EngineersGuru.
                </p>
              </div>
              <Link
                href="/courses"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-ink hover:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                Explore Courses →
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
                ))}
              </div>
            ) : liveClasses.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
                <Radio className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 text-base font-bold">No live classes scheduled right now</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Only live classes from your <strong>purchased courses</strong> and <strong>selected exam preference</strong> (e.g. GATE ECE, including YouTube Live) appear here.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link href="/select-exam" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                    Set Exam Preference
                  </Link>
                  <Link href="/courses" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
                    Browse Courses
                  </Link>
                  <Link href="/test-series" className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold">
                    Attempt Mock Tests
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {liveClasses.map((lc) => {
                  const startMs = lc.startsAt ? new Date(lc.startsAt).getTime() : 0;
                  const endMs = lc.endsAt ? new Date(lc.endsAt).getTime() : startMs + 3600_000;
                  const isLive = lc.status === 'live' || (startMs > 0 && nowMs >= startMs && nowMs <= endMs);
                  const isCompleted = lc.status === 'completed' || (endMs > 0 && nowMs > endMs);

                  return (
                    <div
                      key={lc.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-primary/40 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-primary dark:bg-primary/20 dark:text-indigo-200">
                              {lc.examShort || lc.examName
                                ? `${lc.examShort || lc.examName}${lc.branchCode ? ` · ${lc.branchCode}` : ''}`
                                : (lc.courseTitle || 'EngineersGuru Live')}
                            </span>
                            {lc.isPurchased && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold uppercase text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Purchased
                              </span>
                            )}
                            {lc.matchesPreference && !lc.isPurchased && (
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[9.5px] font-bold uppercase text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                                For Your Exam
                              </span>
                            )}
                            {String(lc.provider || '').toLowerCase() === 'youtube' && (
                              <span className="rounded-full bg-red-50 px-2 py-0.5 text-[9.5px] font-bold uppercase text-red-700 dark:bg-red-950/60 dark:text-red-300">
                                YouTube Live
                              </span>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              isLive
                                ? 'bg-red-600 text-white'
                                : isCompleted
                                ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            }`}
                          >
                            {isLive ? 'LIVE NOW' : isCompleted ? 'Completed' : 'Upcoming'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold leading-snug text-ink dark:text-white">{lc.title}</h3>
                        <div className="space-y-1 text-xs text-ink-muted dark:text-slate-400">
                          {lc.courseTitle && (
                            <p className="truncate text-[11px] font-semibold text-primary">{lc.courseTitle}</p>
                          )}
                          <p className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5" /> {lc.teacherName || 'EngineersGuru Faculty'}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5" /> {lc.startsAt ? formatDateTimeUserTZ(lc.startsAt) : 'Schedule TBA'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-5">
                        {isLive ? (
                          <Link
                            href={`/live/${lc.id}`}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <Radio className="h-4 w-4" /> {String(lc.provider || '').toLowerCase() === 'youtube' ? 'Watch YouTube Live' : 'Join Live Class'}
                          </Link>
                        ) : (lc.canJoin || lc.isPurchased || String(lc.accessType || '').toLowerCase() === 'free') ? (
                          <Link
                            href={`/live/${lc.id}`}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-bold text-white hover:bg-primary-dark"
                          >
                            <ExternalLink className="h-4 w-4" /> Open Live Classroom
                          </Link>
                        ) : lc.courseId ? (
                          <Link
                            href={`/courses/${lc.courseId}`}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 py-2.5 text-xs font-bold text-primary hover:bg-primary/5"
                          >
                            <PlayCircle className="h-4 w-4" /> View Course &amp; Unlock
                          </Link>
                        ) : (
                          <Link
                            href={`/live/${lc.id}`}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 py-2.5 text-xs font-bold text-primary hover:bg-primary/5"
                          >
                            <ExternalLink className="h-4 w-4" /> Open Class Room
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {section === 'notifications' && (
          <>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
                <Bell className="h-6 w-6 text-primary" /> Notifications
              </h1>
              <p className="mt-1 text-sm text-ink-muted">Live updates, test releases, and announcements.</p>
            </div>
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              {loading ? (
                <p className="text-xs text-ink-muted">Loading notifications...</p>
              ) : notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-ink-muted">No notifications yet.</p>
              ) : (
                notifications.map((n, i) => (
                  <div key={n.id || i} className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                      <Bell className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{n.title}</p>
                      {n.body && <p className="text-xs text-ink-muted">{n.body}</p>}
                      {n.createdAt && <p className="mt-1 text-[11px] font-medium text-primary">{formatDateTimeUserTZ(n.createdAt)}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {section === 'my-orders' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
                  <ShoppingBag className="h-6 w-6 text-primary" /> My Orders &amp; Purchases
                </h1>
                <p className="mt-1 text-sm text-ink-muted">Course, test series, and Pass purchase history.</p>
              </div>
              <Link href="/engineering/my-learning" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
                View Active Validity →
              </Link>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              {loading ? (
                <p className="text-xs text-ink-muted">Loading payments...</p>
              ) : payments.length === 0 ? (
                <p className="py-6 text-center text-xs text-ink-muted">No completed payments yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p, i) => (
                    <div key={p.id || i} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                      <div>
                        <p className="font-bold">{p.courseTitle || p.description || 'EngineersGuru Purchase'}</p>
                        <p className="text-ink-muted">{p.createdAt ? formatDateTimeUserTZ(p.createdAt) : '—'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold">{formatINR(p.amountPaise || 0)}</span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                          {p.status || 'paid'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {(section === 'e-books' || section === 'online-books') && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink dark:text-white">
                  <BookOpen className="h-6 w-6 text-primary" /> Digital Books Library
                </h1>
                <p className="mt-1 text-sm text-ink-muted">Published EngineersGuru handbooks &amp; PDFs.</p>
              </div>
              <Link href="/books" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
                Open Full Library →
              </Link>
            </div>
            {books.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
                {loading ? 'Loading books...' : 'No published books found.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {books.map((b) => (
                  <Link
                    key={b.id}
                    href="/books"
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card hover:border-primary/40 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-sm font-bold">{b.title}</p>
                    <p className="mt-1 text-xs text-ink-muted">{b.author || 'EngineersGuru'} · {b.pages || 0} pages</p>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'doubts' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <MessageCircleQuestion className="mx-auto h-10 w-10 text-primary" />
            <h1 className="mt-3 text-xl font-extrabold">Ask &amp; Track Doubts</h1>
            <p className="mt-1 text-xs text-ink-muted">Submit questions with subject &amp; images in the live EngineersGuru Doubt Portal.</p>
            <Link href="/doubts" className="mt-4 inline-flex rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white">
              Open Doubt Support →
            </Link>
          </div>
        )}

        {section === 'refer' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <Share2 className="mx-auto h-10 w-10 text-primary" />
            <h1 className="mt-3 text-xl font-extrabold">Refer &amp; Earn</h1>
            <p className="mt-1 text-xs text-ink-muted">Invite friends to EngineersGuru using your personal referral code.</p>
            <Link href="/refer" className="mt-4 inline-flex rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white">
              View My Referral Code →
            </Link>
          </div>
        )}

        {section === 'faqs' && (
          <>
            <h1 className="text-2xl font-extrabold">Frequently Asked Questions</h1>
            <div className="space-y-3">
              {[
                { q: 'How does content purchase validity work?', a: 'Purchases grant exact 365 × 24 hours rolling UTC validity starting from successful payment confirmation.' },
                { q: 'Do I keep my progress after expiry?', a: 'Yes. Watch history, scores, and test attempts are preserved even after access expires.' },
              ].map((f) => (
                <div key={f.q} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <p className="flex items-center gap-2 text-sm font-bold"><HelpCircle className="h-4 w-4 text-primary" /> {f.q}</p>
                  <p className="mt-1.5 text-xs text-ink-muted">{f.a}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
