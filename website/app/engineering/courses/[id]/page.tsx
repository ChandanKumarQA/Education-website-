'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Bookmark, CheckCircle2, FileText, Lock, PlayCircle, Star } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, getAccessToken } from '@/services/api';

function inr(paise: number | string | null | undefined) {
  const n = Number(paise || 0) / 100;
  return n === 0 ? 'Free' : `₹${n.toLocaleString('en-IN')}`;
}

function fmtDur(sec: number | null | undefined) {
  const s = Number(sec || 0);
  if (!s) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function EngineeringCourseDetailPage() {
  const params = useParams<{ id: string }>();
  const courseId = params?.id || '';

  const [data, setData] = useState<any>(null);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await api<any>(`/engineering/courses/${courseId}`, { token: getAccessToken() });
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (courseId) load();
  }, [courseId]);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!getAccessToken()) {
      window.location.href = '/login';
      return;
    }
    try {
      await authed(`/engineering/courses/${courseId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating, review: reviewText }),
      });
      setReviewText('');
      setMsg('Review submitted!');
      load();
    } catch (err: any) {
      setMsg(err.message);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      </AppShell>
    );
  }
  if (!data?.course) {
    return (
      <AppShell>
        <p className="p-8 text-center text-sm text-ink-muted">Course not found.</p>
      </AppShell>
    );
  }

  const c = data.course;
  const prog = data.progress || { totalLectures: 0, completedLectures: 0, percent: 0 };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Breadcrumb Hierarchy */}
        <nav className="text-xs font-semibold text-ink-muted">
          <Link href="/engineering" className="text-primary hover:underline">Engineering</Link>
          {c.examName && <> → <span>{c.examShort || c.examName}</span></>}
          {c.branchCode && <> → <span>{c.branchCode}</span></>}
          {c.subjectName && <> → <span>{c.subjectName}</span></>}
        </nav>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase text-primary">
                <span>{c.examShort || 'TECH'}</span>
                {c.branchCode && <span>· {c.branchName} ({c.branchCode})</span>}
                {c.stageLabel && <span className="rounded bg-indigo-100 px-2 py-0.5">{c.stageLabel}</span>}
              </div>
              <h1 className="mt-2 text-2xl font-black">{c.title}</h1>
              <p className="mt-2 text-sm text-ink-muted dark:text-slate-300">{c.description}</p>
              <div className="mt-4 flex flex-wrap gap-4 text-xs text-ink-muted">
                <span>Instructor: <strong className="text-ink dark:text-white">{c.teacherName || 'EngineersGuru Faculty'}</strong></span>
                <span>{c.totalLectures || prog.totalLectures} Lectures</span>
                <span>{fmtDur(c.totalDurationSec)}</span>
                <span className="inline-flex items-center gap-1 font-bold text-warning">
                  <Star className="h-3.5 w-3.5 fill-current" /> {c.ratingAvg || '0.0'} ({c.ratingCount || 0})
                </span>
              </div>
              {prog.totalLectures > 0 && (
                <div className="mt-4 space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>Course Progress</span>
                    <span>{prog.completedLectures}/{prog.totalLectures} ({prog.percent}%)</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${prog.percent}%` }} />
                  </div>
                </div>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href={`/learn/${c.id}`} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-dark">
                  <PlayCircle className="h-4 w-4" /> {data.unlocked ? 'Continue Watching' : 'Watch Free Demo'}
                </Link>
                <Link href="/engineering/my-learning" className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold hover:border-primary">
                  <Bookmark className="h-4 w-4" /> My Learning
                </Link>
              </div>
            </div>

            {/* Curriculum Tree */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-extrabold">Course Curriculum</h2>
              {(data.sections || []).length === 0 ? (
                <p className="text-xs text-ink-muted">No published lectures yet.</p>
              ) : (
                data.sections.map((sec: any) => (
                  <div key={sec.id} className="space-y-2 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold">{sec.title}</h3>
                      {sec.chapterName && <span className="text-[11px] text-ink-muted">{sec.subjectName} · {sec.chapterName}</span>}
                    </div>
                    <div className="space-y-1.5">
                      {(sec.lectures || []).map((l: any) => (
                        <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                          <Link href={`/learn/${c.id}`} className="flex min-w-0 items-center gap-2 font-semibold hover:text-primary">
                            {l.locked ? (
                              <Lock className="h-4 w-4 shrink-0 text-warning" />
                            ) : l.completed ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                            ) : (
                              <PlayCircle className="h-4 w-4 shrink-0 text-primary" />
                            )}
                            <span className="truncate">{l.title}</span>
                            {l.accessType === 'free' && (
                              <span className="rounded bg-green-100 px-1.5 py-0.5 text-[9px] font-bold text-success">FREE DEMO</span>
                            )}
                          </Link>
                          <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                            {l.notesUrl && (
                              <a href={l.notesUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                                <FileText className="h-3 w-3" /> Notes
                              </a>
                            )}
                            {l.practiceTestId && (
                              <Link href={`/exam/${l.practiceTestId}`} className="font-bold text-accent hover:underline">
                                Practice Test
                              </Link>
                            )}
                            <span>{fmtDur(l.durationSec)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* Student Reviews */}
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-extrabold">Student Reviews & Ratings</h2>
              <form onSubmit={submitReview} className="space-y-2 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">Your Rating:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} stars`}>
                      <Star className={`h-5 w-5 ${n <= rating ? 'fill-warning text-warning' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  rows={2}
                  placeholder="Share your feedback on lectures, notes and test quality..."
                  className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button type="submit" className="rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-white">Submit Review</button>
                {msg && <p className="text-xs font-semibold text-accent">{msg}</p>}
              </form>
              <div className="space-y-2">
                {(data.reviews || []).map((r: any) => (
                  <div key={r.id} className="rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{r.studentName}</span>
                      <span className="font-bold text-warning">{'★'.repeat(r.rating)}</span>
                    </div>
                    <p className="mt-1 text-ink-muted dark:text-slate-300">{r.review}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Purchase Card */}
          <aside className="space-y-4">
            <div className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-ink dark:text-white">{inr(c.pricePaise)}</span>
                {Number(c.originalPricePaise) > Number(c.pricePaise) && (
                  <span className="text-sm text-slate-400 line-through">{inr(c.originalPricePaise)}</span>
                )}
              </div>
              <p className="text-xs text-ink-muted">Validity: {c.validityDays || 365} days · Web + Android + iOS sync</p>
              {data.unlocked ? (
                <Link href={`/learn/${c.id}`} className="block w-full rounded-xl bg-success py-3 text-center text-xs font-bold text-white">
                  Unlocked — Open Player
                </Link>
              ) : (
                <Link href="/pass" className="block w-full rounded-xl bg-accent py-3 text-center text-xs font-bold text-white hover:bg-accent-dark">
                  Enroll / Unlock with Pass
                </Link>
              )}
              {(data.packages || []).length > 0 && (
                <div className="space-y-2 border-t pt-3 dark:border-slate-800">
                  <p className="text-xs font-bold">Included in Packages:</p>
                  {data.packages.map((p: any) => (
                    <Link key={p.id} href="/engineering" className="block rounded-lg border p-2.5 text-xs hover:border-primary dark:border-slate-700">
                      <p className="font-bold">{p.name}</p>
                      <p className="text-ink-muted">{p.validityDays} days · {inr(p.pricePaise)}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
