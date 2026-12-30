'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  PlayCircle,
  RotateCcw,
  Trash2,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { authed, api, getAccessToken } from '@/services/api';

type Mode = 'full' | 'incorrect' | 'skipped' | 'bookmarked';

export default function PracticeRunner({ setId, initialReviewId }: { setId: string; initialReviewId?: string | null }) {
  const [setMeta, setSetMeta] = useState<any>(null);
  const [prevAttempts, setPrevAttempts] = useState<any[]>([]);
  const [attempt, setAttempt] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [reviewData, setReviewData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function loadMeta() {
    setLoading(true);
    setErr(null);
    try {
      const res = getAccessToken()
        ? await authed<any>(`/practice-hub/sets/${setId}`)
        : await api<any>(`/practice-hub/sets/${setId}`);
      setSetMeta(res.set);
      setPrevAttempts(res.attempts || []);
      if (initialReviewId && getAccessToken()) {
        const rev = await authed<any>(`/practice-hub/attempts/${initialReviewId}/review`);
        setReviewData(rev);
      }
    } catch (e: any) {
      setErr(e.message || 'Unable to load practice set');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMeta();
  }, [setId, initialReviewId]);

  // Countdown timer while session is active
  useEffect(() => {
    if (!attempt || reviewData) return;
    const t = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [attempt, reviewData]);

  async function startSession(mode: Mode = 'full') {
    if (!getAccessToken()) {
      window.location.href = `/login?next=${encodeURIComponent(`/practice/session/${setId}`)}`;
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await authed<any>(`/practice-hub/sets/${setMeta.id}/start`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      setReviewData(null);
      setAttempt(res.attempt);
      setQuestions(res.questions || []);
      setAnswers({});
      setMarked({});
      setIdx(0);
      setElapsedSec(0);
      setSecondsLeft(Math.max(60, Number(res.set?.durationMin || 20) * 60));
      const bm: Record<string, boolean> = {};
      for (const bid of res.bookmarkedIds || []) bm[bid] = true;
      setBookmarked(bm);
    } catch (e: any) {
      setErr(e.message || 'Could not start practice session');
    } finally {
      setBusy(false);
    }
  }

  async function persistAnswer(qId: string, nextVal: string | null, nextMarked: boolean) {
    if (!attempt) return;
    try {
      await authed(`/practice-hub/attempts/${attempt.id}/answer`, {
        method: 'PUT',
        body: JSON.stringify({
          questionId: qId,
          answer: nextVal,
          markedForReview: nextMarked,
          timeSec: Math.max(1, Math.round(elapsedSec / Math.max(1, idx + 1))),
        }),
      });
    } catch {
      // Allow user to keep practising if transient network blip occurs
    }
  }

  function handleSelectMcq(qId: string, letter: string) {
    setAnswers((prev) => ({ ...prev, [qId]: letter }));
    persistAnswer(qId, letter, Boolean(marked[qId]));
  }

  function handleToggleMsq(qId: string, letter: string) {
    const curRaw = answers[qId];
    let arr: string[] = [];
    if (curRaw) {
      try { arr = JSON.parse(curRaw); } catch { arr = curRaw.split(',').filter(Boolean); }
    }
    const next = arr.includes(letter) ? arr.filter((x) => x !== letter) : [...arr, letter].sort();
    const serialized = next.length > 0 ? JSON.stringify(next) : '';
    setAnswers((prev) => ({ ...prev, [qId]: serialized }));
    persistAnswer(qId, serialized || null, Boolean(marked[qId]));
  }

  function handleNatChange(qId: string, val: string) {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
    persistAnswer(qId, val.trim() || null, Boolean(marked[qId]));
  }

  function handleClear(qId: string) {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
    persistAnswer(qId, null, Boolean(marked[qId]));
  }

  function handleToggleMark(qId: string) {
    const nextVal = !marked[qId];
    setMarked((prev) => ({ ...prev, [qId]: nextVal }));
    persistAnswer(qId, answers[qId] || null, nextVal);
  }

  async function toggleBookmark(q: any) {
    if (!getAccessToken()) return;
    try {
      await authed('/bookmarks/toggle', {
        method: 'POST',
        body: JSON.stringify({ objectType: 'question', objectId: q.id, title: q.code || 'Practice Question' }),
      });
      setBookmarked((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
    } catch {
      // ignore
    }
  }

  async function handleSubmit() {
    if (!attempt) return;
    setBusy(true);
    setErr(null);
    try {
      const rev = await authed<any>(`/practice-hub/attempts/${attempt.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ timeTakenSec: Math.max(1, elapsedSec) }),
      });
      setReviewData(rev);
      setAttempt(null);
      loadMeta();
    } catch (e: any) {
      setErr(e.message || 'Submit failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (!setMeta || !getAccessToken()) return;
    await authed(`/practice-hub/sets/${setMeta.id}/reset`, { method: 'POST' });
    setReviewData(null);
    setAttempt(null);
    loadMeta();
  }

  if (loading) {
    return <div className="p-10 text-center text-sm text-ink-muted">Loading practice session...</div>;
  }

  if (err && !setMeta) {
    return <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm font-semibold text-danger">{err}</div>;
  }

  // ===== RESULT, ANALYTICS & DETAILED SOLUTIONS VIEW =====
  if (reviewData) {
    const att = reviewData.attempt;
    return (
      <div className="space-y-6 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href={att.examSlug ? `/practice/${att.examSlug}` : '/practice'} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to {att.examName || 'Practice'}
            </Link>
            <h1 className="mt-1 text-2xl font-black">{att.setTitle} — Analytics &amp; Solutions</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => startSession('full')} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
              <RotateCcw className="h-3.5 w-3.5" /> Reattempt Full Set
            </button>
            {att.incorrectCount > 0 && (
              <button type="button" onClick={() => startSession('incorrect')} className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white">
                Practise Incorrect ({att.incorrectCount})
              </button>
            )}
            {att.skippedCount > 0 && (
              <button type="button" onClick={() => startSession('skipped')} className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white">
                Practise Skipped ({att.skippedCount})
              </button>
            )}
            <button type="button" onClick={handleReset} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              <Trash2 className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Score', val: `${att.score} / ${att.maxScore}`, cls: 'text-primary' },
            { label: 'Accuracy', val: `${att.accuracy}%`, cls: 'text-emerald-600' },
            { label: 'Correct', val: att.correctCount, cls: 'text-success' },
            { label: 'Incorrect', val: att.incorrectCount, cls: 'text-danger' },
            { label: 'Skipped', val: att.skippedCount, cls: 'text-amber-600' },
            { label: 'Time Taken', val: `${Math.floor(att.timeTakenSec / 60)}m ${att.timeTakenSec % 60}s`, cls: 'text-ink dark:text-white' },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[10px] font-bold uppercase text-ink-muted">{k.label}</p>
              <p className={`mt-1 text-xl font-black ${k.cls}`}>{k.val}</p>
            </div>
          ))}
        </div>

        {att.improvementAccuracyDelta !== null && (
          <div className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-bold ${att.improvementAccuracyDelta >= 0 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
            <TrendingUp className="h-4 w-4" />
            {att.improvementAccuracyDelta >= 0
              ? `Improvement: +${att.improvementAccuracyDelta}% accuracy compared to your previous attempt!`
              : `Change: ${att.improvementAccuracyDelta}% accuracy vs previous attempt. Revise weak topics below.`}
          </div>
        )}

        {/* Subject & Topic Breakdown Chart */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold">Subject-wise Performance</h2>
            <div className="space-y-3">
              {(reviewData.subjectBreakdown || []).map((s: any) => (
                <div key={s.name} className="space-y-1 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>{s.name}</span>
                    <span>{s.correct}/{s.total} · {s.accuracy}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${s.accuracy}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold">Weak Topics &amp; Recommendations</h2>
            {reviewData.weakTopics?.length === 0 ? (
              <p className="text-xs text-emerald-600 font-semibold">Great accuracy across all topics in this set!</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {(reviewData.weakTopics || []).map((t: any) => (
                  <li key={t.name} className="flex items-center justify-between rounded-xl bg-red-50/70 px-3 py-2 dark:bg-red-950/20">
                    <span className="font-bold text-ink dark:text-white">{t.name}</span>
                    <span className="font-bold text-danger">{t.accuracy}% Acc · Revise &amp; Reattempt</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Detailed Solutions */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Detailed Solutions ({reviewData.questions?.length || 0})</h2>
            <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'hi')} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900">
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          </div>
          {(reviewData.questions || []).map((q: any, qi: number) => {
            const c = q.content?.[lang] || q.content?.en || q.content || {};
            const expText = q.explanation?.[lang] || q.explanation?.en || q.explanation?.text || q.explanation || 'Detailed solution will be updated soon.';
            return (
              <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase">
                  <span className="rounded bg-indigo-50 px-2 py-0.5 text-primary">Q{qi + 1} · {q.type}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">Diff {q.difficulty}/3</span>
                  <span className="text-ink-muted">{q.subjectName} · {q.topicName}</span>
                  {q.isPyq && <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">PYQ {q.pyqYear}</span>}
                </div>
                <p className="text-sm font-bold">{c.stem}</p>
                {q.imageUrl && <img src={q.imageUrl} alt={`Question ${qi + 1}`} className="mt-3 max-h-60 rounded-xl border border-slate-200" />}

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                  <div className={`rounded-xl p-2.5 font-semibold ${q.isCorrect === true ? 'bg-emerald-50 text-success' : q.isCorrect === false ? 'bg-red-50 text-danger' : 'bg-slate-100 text-slate-600'}`}>
                    Your Answer: {q.userAnswer || 'Skipped'}
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2.5 font-bold text-success">
                    Correct Answer: {q.correctAnswer}
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800">
                  <p className="flex items-center gap-1.5 font-bold">
                    {q.isCorrect ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-danger" />}
                    Explanation
                  </p>
                  <p className="leading-relaxed text-ink dark:text-slate-200">{expText}</p>
                  {q.formulaText && (
                    <p className="mt-2 rounded-lg bg-white px-3 py-1.5 font-mono text-[11px] font-bold text-primary dark:bg-slate-900">
                      Formula: {q.formulaText}
                    </p>
                  )}
                  {q.explanationImageUrl && <img src={q.explanationImageUrl} alt="Solution diagram" className="mt-2 max-h-56 rounded-lg border" />}
                  {q.videoSolutionUrl && (
                    <a href={q.videoSolutionUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-bold text-primary underline">
                      <PlayCircle className="h-3.5 w-3.5" /> Watch Video Solution
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // ===== INTRO / INSTRUCTIONS VIEW (Before Start) =====
  if (!attempt) {
    const lastSub = prevAttempts.find((a) => a.status === 'submitted');
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href={setMeta?.examSlug ? `/practice/${setMeta.examSlug}` : '/practice'} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {setMeta?.examName || 'Practice Hub'}
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase">
            {setMeta?.isDemo && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">DEMO / SAMPLE</span>}
            {setMeta?.accessType === 'premium' ? (
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-primary">PASS REQUIRED</span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-700">FREE</span>
            )}
            <span className="text-ink-muted">{setMeta?.subjectName}</span>
          </div>
          <h1 className="mt-2 text-2xl font-black">{setMeta?.title}</h1>
          {setMeta?.description && <p className="mt-1 text-xs text-ink-muted">{setMeta.description}</p>}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800"><p className="text-[10px] text-ink-muted">Questions</p><p className="text-lg font-black">{setMeta?.questionsCount}</p></div>
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800"><p className="text-[10px] text-ink-muted">Duration</p><p className="text-lg font-black">{setMeta?.durationMin}m</p></div>
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800"><p className="text-[10px] text-ink-muted">Marks / Q</p><p className="text-lg font-black">+{setMeta?.marksPerQuestion}</p></div>
            <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800"><p className="text-[10px] text-ink-muted">Negative</p><p className="text-lg font-black text-danger">-{setMeta?.negativeMarks}</p></div>
          </div>

          {err && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-danger">{err}</p>}

          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => startSession('full')} className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-60">
              <PlayCircle className="h-4 w-4" /> {busy ? 'Starting...' : 'Start Practice'}
            </button>
            {lastSub && (
              <>
                <button type="button" disabled={busy} onClick={() => startSession('incorrect')} className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-danger">
                  Reattempt Incorrect ({lastSub.incorrectCount})
                </button>
                <button type="button" disabled={busy} onClick={() => startSession('skipped')} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800">
                  Practise Skipped ({lastSub.skippedCount})
                </button>
              </>
            )}
          </div>
        </div>

        {prevAttempts.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold">Your Previous Attempts</h2>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {prevAttempts.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>Mode: <strong className="uppercase">{a.mode}</strong> · {a.correctCount}/{a.totalQuestions} correct · {a.accuracy}%</span>
                  {a.status === 'submitted' && (
                    <button
                      type="button"
                      onClick={async () => setReviewData(await authed(`/practice-hub/attempts/${a.id}/review`))}
                      className="font-bold text-primary hover:underline"
                    >
                      View Analytics &amp; Solutions →
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===== ACTIVE PRACTICE ENGINE =====
  const q = questions[idx];
  const content = q?.content?.[lang] || q?.content?.en || q?.content || {};
  const userVal = answers[q?.id] || '';
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const msqSelected: string[] = (() => {
    if (q?.type !== 'msq' || !userVal) return [];
    try { return JSON.parse(userVal); } catch { return userVal.split(','); }
  })();

  return (
    <div className="grid grid-cols-1 gap-5 pb-10 lg:grid-cols-12">
      {/* Main Question Panel */}
      <div className="space-y-4 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-primary px-2.5 py-1 text-white">Q {idx + 1} / {questions.length}</span>
            <span className="rounded bg-slate-100 px-2 py-1 uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{q?.type?.replace('_', ' ')}</span>
            <span className="text-emerald-600">+{q?.marks}</span>
            <span className="text-danger">-{q?.negativeMarks}</span>
          </div>
          <div className="flex items-center gap-2">
            <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'hi')} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold dark:border-slate-700 dark:bg-slate-800">
              <option value="en">EN</option>
              <option value="hi">HI</option>
            </select>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
              <Clock className="h-3.5 w-3.5" /> {mins}:{secs}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-ink-muted">{q?.subjectName} · {q?.topicName}</span>
            <button
              type="button"
              onClick={() => toggleBookmark(q)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${bookmarked[q?.id] ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
            >
              <Bookmark className="h-3.5 w-3.5" /> {bookmarked[q?.id] ? 'Saved' : 'Bookmark'}
            </button>
          </div>

          <p className="text-base font-bold leading-relaxed">{content.stem}</p>
          {q?.imageUrl && <img src={q.imageUrl} alt="Question diagram" className="mt-4 max-h-64 rounded-xl border border-slate-200" />}

          {q?.type === 'nat' ? (
            <div className="mt-5">
              <label className="mb-1 block text-xs font-bold text-ink-muted">Enter Numerical Answer</label>
              <input
                type="number"
                step="any"
                value={userVal}
                onChange={(e) => handleNatChange(q.id, e.target.value)}
                placeholder="Type your numerical answer..."
                className="w-full max-w-xs rounded-xl border-2 border-slate-200 px-4 py-3 text-base font-bold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          ) : (
            <div className="mt-5 space-y-2.5">
              {(content.options || []).map((opt: string, oIdx: number) => {
                const letter = String.fromCharCode(65 + oIdx);
                const selected = q.type === 'msq' ? msqSelected.includes(letter) : userVal === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => (q.type === 'msq' ? handleToggleMsq(q.id, letter) : handleSelectMcq(q.id, letter))}
                    className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition ${
                      selected
                        ? 'border-primary bg-primary/10 text-primary dark:text-indigo-200'
                        : 'border-slate-200 hover:border-primary/40 dark:border-slate-700'
                    }`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${selected ? 'bg-primary text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
                      {letter}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex gap-2">
              <button type="button" onClick={() => handleToggleMark(q.id)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold ${marked[q?.id] ? 'bg-purple-600 text-white' : 'border border-purple-200 bg-purple-50 text-purple-700'}`}>
                <Flag className="h-3.5 w-3.5" /> {marked[q?.id] ? 'Marked' : 'Mark for Review'}
              </button>
              <button type="button" onClick={() => handleClear(q.id)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700">
                Clear Response
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={idx === 0} onClick={() => setIdx((p) => p - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-bold disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              {idx < questions.length - 1 ? (
                <button type="button" onClick={() => setIdx((p) => p + 1)} className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button type="button" disabled={busy} onClick={handleSubmit} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white">
                  {busy ? 'Submitting...' : 'Submit Practice'} <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Question Navigation Palette */}
      <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
        <h3 className="text-sm font-extrabold">Question Palette</h3>
        <div className="grid grid-cols-5 gap-2">
          {questions.map((item, qIdx) => {
            const isAns = Boolean(answers[item.id]);
            const isMark = Boolean(marked[item.id]);
            const cls = isAns && isMark
              ? 'bg-indigo-600 text-white'
              : isMark
              ? 'bg-purple-600 text-white'
              : isAns
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setIdx(qIdx)}
                className={`h-9 rounded-lg text-xs font-bold transition ${cls} ${idx === qIdx ? 'ring-2 ring-primary ring-offset-2' : ''}`}
              >
                {qIdx + 1}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2 text-[10px] font-semibold text-ink-muted">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-600" /> Answered</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-purple-600" /> Marked</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-indigo-600" /> Ans + Marked</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-200" /> Unanswered</span>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleSubmit}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {busy ? 'Submitting...' : 'Submit & View Analytics'}
        </button>
      </aside>
    </div>
  );
}
