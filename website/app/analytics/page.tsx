'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, BookOpen, FileText, PlayCircle, Sparkles, Target, TrendingUp } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateIST, getAccessToken } from '@/services/api';

export default function PerformanceAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!getAccessToken()) {
      setLoggedIn(false);
      setLoading(false);
      return;
    }
    setLoggedIn(true);
    authed<any>('/ecosystem/analytics')
      .then(setData)
      .catch((e) => setErr(e.message || 'Unable to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  const s = data?.summary || {};
  const recs = data?.recommendations || {};
  const hasRecs = (recs.lectures?.length || 0) + (recs.notes?.length || 0) + (recs.practiceSets?.length || 0) + (recs.tests?.length || 0) > 0;

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black">
            <BarChart3 className="h-6 w-6 text-primary" /> Performance Analytics &amp; Weak Topics
          </h1>
          <p className="text-sm text-ink-muted">Live accuracy, speed, subject mastery, and smart study recommendations from your actual attempts.</p>
        </div>

        {!loggedIn ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-bold">Sign in to view your personalized performance analytics.</p>
            <Link href="/login?next=/analytics" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white">Sign In</Link>
          </div>
        ) : loading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : err ? (
          <div className="rounded-xl bg-red-50 p-4 text-xs font-semibold text-danger">{err}</div>
        ) : (
          <>
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Tests Attempted', val: s.testsAttempted ?? 0, cls: 'text-primary' },
                { label: 'Practice Sets', val: s.practiceSetsAttempted ?? 0, cls: 'text-indigo-600' },
                { label: 'Questions Solved', val: s.questionsAttempted ?? 0, cls: 'text-ink dark:text-white' },
                { label: 'Overall Accuracy', val: `${s.overallAccuracy ?? 0}%`, cls: 'text-emerald-600' },
                { label: 'Avg Time / Q', val: `${s.avgTimePerQuestionSec ?? 0}s`, cls: 'text-amber-600' },
                { label: 'Completed Lectures', val: s.completedLectures ?? 0, cls: 'text-sky-600' },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[10px] font-bold uppercase text-ink-muted">{k.label}</p>
                  <p className={`mt-1 text-2xl font-black ${k.cls}`}>{k.val}</p>
                </div>
              ))}
            </section>

            {/* Subject-wise Performance Graph */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 text-sm font-extrabold">Subject-wise Accuracy</h2>
                {(data?.subjectPerformance || []).length === 0 ? (
                  <p className="text-xs text-ink-muted">Attempt a practice set or mock test to populate subject analytics.</p>
                ) : (
                  <div className="space-y-3">
                    {data.subjectPerformance.map((sub: any) => (
                      <div key={sub.name} className="space-y-1 text-xs">
                        <div className="flex justify-between font-bold">
                          <span>{sub.name}</span>
                          <span>{sub.correct}/{sub.attempted} · {sub.accuracy}%</span>
                        </div>
                        <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${sub.accuracy >= 75 ? 'bg-emerald-600' : sub.accuracy >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                            style={{ width: `${sub.accuracy}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold">
                  <TrendingUp className="h-4 w-4 text-emerald-600" /> Strong vs Weak Topics
                </h2>
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="mb-1.5 font-bold text-danger">Needs Practice (&lt;60% Accuracy)</p>
                    {(data?.weakTopics || []).length === 0 ? (
                      <p className="text-ink-muted">No weak topics identified yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.weakTopics.map((w: any) => (
                          <div key={w.topicId} className="flex items-center justify-between rounded-lg bg-red-50/70 px-3 py-2 dark:bg-red-950/20">
                            <span className="font-semibold">{w.topicName} ({w.subjectName || 'General'})</span>
                            <span className="font-bold text-danger">{w.accuracy}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="mb-1.5 font-bold text-success">Strong Topics (&ge;75% Accuracy)</p>
                    {(data?.strongTopics || []).length === 0 ? (
                      <p className="text-ink-muted">Keep practising to build mastery!</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.strongTopics.map((st: any) => (
                          <div key={st.topicId} className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-2 dark:bg-emerald-950/20">
                            <span className="font-semibold">{st.topicName}</span>
                            <span className="font-bold text-success">{st.accuracy}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>

            {/* Auto-Recommendations based on Weak Topics */}
            {hasRecs && (
              <section className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5 shadow-card dark:border-indigo-900/50 dark:bg-indigo-950/20">
                <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
                  <Sparkles className="h-5 w-5 text-primary" /> Recommended for Your Weak Topics
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                  {(recs.lectures || []).map((l: any) => (
                    <Link key={l.id} href={`/learn/${l.courseId}`} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                      <p className="flex items-center gap-1 font-bold text-primary"><PlayCircle className="h-3.5 w-3.5" /> Video Lecture</p>
                      <p className="mt-1 font-semibold">{l.title}</p>
                    </Link>
                  ))}
                  {(recs.notes || []).map((n: any) => (
                    <Link key={n.id} href="/study-notes" className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                      <p className="flex items-center gap-1 font-bold text-amber-600"><FileText className="h-3.5 w-3.5" /> Short Notes</p>
                      <p className="mt-1 font-semibold">{n.title}</p>
                    </Link>
                  ))}
                  {(recs.practiceSets || []).map((ps: any) => (
                    <Link key={ps.id} href={`/practice/session/${ps.id}`} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                      <p className="flex items-center gap-1 font-bold text-emerald-600"><Target className="h-3.5 w-3.5" /> Practice Set</p>
                      <p className="mt-1 font-semibold">{ps.title}</p>
                    </Link>
                  ))}
                  {(recs.tests || []).map((t: any) => (
                    <Link key={t.id} href={`/exam/${t.id}`} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs hover:border-primary dark:border-slate-800 dark:bg-slate-900">
                      <p className="flex items-center gap-1 font-bold text-purple-600"><BookOpen className="h-3.5 w-3.5" /> Chapter Test</p>
                      <p className="mt-1 font-semibold">{t.title}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Recent Submitted Tests */}
            {(data?.recentTests || []).length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 text-sm font-extrabold">Recent Test Attempts</h2>
                <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {data.recentTests.map((t: any) => (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="font-semibold">{t.title}</span>
                      <span className="text-ink-muted">Score: <strong>{t.score}</strong> · Acc: <strong>{t.accuracy}%</strong> · {formatDateIST(t.submittedAt)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
