'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  RotateCcw,
  Trophy,
  WifiOff,
  XCircle,
} from 'lucide-react';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import { api, authed, getAccessToken } from '@/services/api';

interface Option {
  id: string;
  body: string;
  isCorrect?: boolean;
}

interface Question {
  id: string;
  body: string;
  options: Option[];
}

interface Instructions {
  id: string;
  title: string;
  seriesTitle: string;
  durationMin: number;
  marksPerQuestion: number;
  negativeMarks: number;
  questionCount: number;
  totalMarks: number;
  instructions?: string;
  canStart: boolean;
}

export default function ExamPage() {
  const params = useParams<{ testId: string }>();
  const testId = params?.testId || '';

  const [phase, setPhase] = useState<'loading' | 'instructions' | 'running' | 'result' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<Instructions | null>(null);
  const [declared, setDeclared] = useState(false);

  const [attemptId, setAttemptId] = useState<string>('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [deadlineMs, setDeadlineMs] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [visited, setVisited] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [busy, setBusy] = useState(false);
  const seqRef = useRef<Record<string, number>>({});

  const [result, setResult] = useState<any>(null);
  const [solutions, setSolutions] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [showSolutions, setShowSolutions] = useState(false);

  useEffect(() => {
    if (!testId) return;
    (async () => {
      try {
        const res = await api<Instructions>(`/tests/${testId}/instructions`, {
          token: getAccessToken(),
        });
        setInfo(res);
        setPhase('instructions');
      } catch (e: any) {
        setError(e.message || 'Could not load test instructions.');
        setPhase('error');
      }
    })();
  }, [testId]);

  const submitAttempt = useCallback(async () => {
    if (!attemptId || busy) return;
    setBusy(true);
    setConfirmOpen(false);
    try {
      const payload = questions.map((q) => ({
        questionId: q.id,
        optionId: answers[q.id] || undefined,
        markedForReview: !!marked[q.id],
        clientSeq: seqRef.current[q.id] || 0,
      }));
      const res = await authed<any>(`/tests/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: payload }),
      });
      setResult(res);
      localStorage.removeItem(`preparena_attempt_${attemptId}`);
      setPhase('result');
      const [rev, lb] = await Promise.all([
        authed<any>(`/tests/attempts/${attemptId}/review`).catch(() => ({ questions: [] })),
        api<any[]>(`/tests/${testId}/leaderboard`).catch(() => []),
      ]);
      setSolutions(rev.questions || []);
      setLeaderboard(lb || []);
    } catch (e: any) {
      setError(e.message || 'Submission failed. Your responses are saved locally — please retry.');
    } finally {
      setBusy(false);
    }
  }, [attemptId, answers, marked, questions, testId, busy]);

  // Countdown synced to server deadline
  useEffect(() => {
    if (phase !== 'running' || !deadlineMs) return;
    const tick = () => {
      const rem = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0) submitAttempt();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, deadlineMs, submitAttempt]);

  // Warn before accidentally leaving during active exam
  useEffect(() => {
    if (phase !== 'running') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [phase]);

  async function startExam() {
    if (!getAccessToken()) {
      window.location.href = '/login';
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await authed<any>(`/tests/${testId}/start`, {
        method: 'POST',
        body: JSON.stringify({ deviceKey: 'web-browser' }),
      });
      setAttemptId(res.attemptId);
      setQuestions(res.questions || []);
      const serverOffset = new Date(res.serverNow).getTime() - Date.now();
      setDeadlineMs(new Date(res.deadline).getTime() - serverOffset);
      const ansMap: Record<string, string> = {};
      const markMap: Record<string, boolean> = {};
      for (const s of res.savedAnswers || []) {
        if (s.optionId) ansMap[s.questionId] = s.optionId;
        if (s.markedForReview) markMap[s.questionId] = true;
        seqRef.current[s.questionId] = Number(s.clientSeq || 0);
      }
      // Recover any unsynced localStorage backup
      try {
        const local = JSON.parse(localStorage.getItem(`preparena_attempt_${res.attemptId}`) || '{}');
        if (local.answers) Object.assign(ansMap, local.answers);
        if (local.marked) Object.assign(markMap, local.marked);
      } catch {
        // ignore
      }
      setAnswers(ansMap);
      setMarked(markMap);
      if (res.questions?.[0]) setVisited({ [res.questions[0].id]: true });
      setPhase('running');
    } catch (e: any) {
      setError(e.message || 'Unable to start test');
    } finally {
      setBusy(false);
    }
  }

  async function persistAnswer(questionId: string, optionId: string | undefined, isMarked: boolean) {
    const nextSeq = (seqRef.current[questionId] || 0) + 1;
    seqRef.current[questionId] = nextSeq;
    const nextAnswers = { ...answers };
    if (optionId) nextAnswers[questionId] = optionId;
    else delete nextAnswers[questionId];
    const nextMarked = { ...marked, [questionId]: isMarked };

    setAnswers(nextAnswers);
    setMarked(nextMarked);
    localStorage.setItem(
      `preparena_attempt_${attemptId}`,
      JSON.stringify({ answers: nextAnswers, marked: nextMarked }),
    );

    try {
      await authed(`/tests/attempts/${attemptId}/answer`, {
        method: 'PUT',
        body: JSON.stringify({
          questionId,
          optionId: optionId || undefined,
          markedForReview: isMarked,
          clientSeq: nextSeq,
        }),
      });
      setOfflineWarn(false);
    } catch {
      setOfflineWarn(true);
    }
  }

  function goTo(idx: number) {
    setCurrentIdx(idx);
    const q = questions[idx];
    if (q) setVisited((v) => ({ ...v, [q.id]: true }));
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  if (phase === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6">
        <div className="h-64 w-full max-w-2xl animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-card dark:border-red-900 dark:bg-slate-900">
          <AlertTriangle className="mx-auto h-10 w-10 text-danger" />
          <h1 className="mt-3 text-lg font-bold">Could not open test</h1>
          <p className="mt-1 text-sm text-ink-muted">{error}</p>
          <Link href="/test-series" className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">
            <ArrowLeft className="h-4 w-4" /> Back to Test Series
          </Link>
        </div>
      </div>
    );
  }

  if (phase === 'instructions' && info) {
    return (
      <div className="min-h-screen bg-surface p-4 py-10 dark:bg-slate-950">
        <div className="mx-auto max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">{info.seriesTitle}</p>
            <h1 className="mt-1 text-2xl font-extrabold">{info.title}</h1>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Duration', `${info.durationMin} min`],
              ['Questions', info.questionCount],
              ['Total Marks', info.totalMarks],
              ['Marking', `+${info.marksPerQuestion} / -${info.negativeMarks}`],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-lg bg-slate-50 p-3 text-center dark:bg-slate-800">
                <p className="text-[11px] text-ink-muted dark:text-slate-400">{k}</p>
                <p className="text-base font-extrabold">{v}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2 rounded-lg border border-slate-200 p-4 text-xs text-ink-muted dark:border-slate-700 dark:text-slate-300">
            <p className="font-bold text-ink dark:text-white">General Instructions</p>
            <p>{info.instructions || 'Timer runs server-side and auto-submits when time expires. Every answer auto-saves with offline retry.'}</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Answer keys are never sent to your device before submission.</li>
              <li>Answered questions marked for review are evaluated unless configured otherwise.</li>
              <li>Only your first attempt counts toward the official leaderboard rank.</li>
            </ul>
          </div>
          {error && <p className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-danger">{error}</p>}
          {!info.canStart ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
              <p className="font-semibold text-warning">Active PrepArena Pass or Test Series purchase required.</p>
              <Link href="/pass" className="mt-2 inline-block rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">
                View Pass Plans
              </Link>
            </div>
          ) : (
            <>
              <label className="flex items-start gap-2.5 text-xs">
                <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
                <span>I have read and understood the instructions and agree to attempt this examination fairly.</span>
              </label>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={!declared || busy}
                  onClick={startExam}
                  className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-50"
                >
                  {busy ? 'Starting...' : 'Start / Resume Test'}
                </button>
                <Link href="/test-series" className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold">
                  Cancel
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'result' && result) {
    return (
      <div className="min-h-screen bg-surface p-4 py-8 dark:bg-slate-950">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-bold uppercase text-primary">{info?.seriesTitle}</p>
                <h1 className="text-2xl font-extrabold">{info?.title} — Result</h1>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-primary-light px-4 py-2 text-primary dark:bg-primary/20 dark:text-primary-soft">
                <Award className="h-6 w-6" />
                <div>
                  <p className="text-[10px] font-bold uppercase">Score</p>
                  <p className="text-xl font-extrabold">{result.score} / {info?.totalMarks ?? '—'}</p>
                </div>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                ['Correct', result.correct, 'text-success'],
                ['Incorrect', result.wrong, 'text-danger'],
                ['Skipped', result.unattempted, 'text-ink-muted'],
                ['Accuracy', `${result.accuracy}%`, 'text-primary'],
                ['Rank / %ile', result.rank ? `#${result.rank} (${result.percentile ?? 0}%)` : '—', 'text-accent'],
              ].map(([k, v, cls]) => (
                <div key={String(k)} className="rounded-lg bg-slate-50 p-3 text-center dark:bg-slate-800">
                  <p className="text-[11px] text-ink-muted dark:text-slate-400">{k}</p>
                  <p className={`text-lg font-extrabold ${cls}`}>{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowSolutions((s) => !s)}
                className="rounded-lg bg-secondary px-4 py-2 text-xs font-bold text-white dark:bg-primary"
              >
                {showSolutions ? 'Hide Solutions' : 'View Solutions'}
              </button>
              <Link href="/attempted-tests" className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold">
                Attempt History
              </Link>
              <Link href="/test-series" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold">
                <RotateCcw className="h-3.5 w-3.5" /> Test Series
              </Link>
            </div>
          </div>

          {showSolutions && (
            <div className="space-y-3">
              {solutions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold">Q{idx + 1}. {q.body}</p>
                    {!q.selectedOptionId ? (
                      <span className="text-xs text-ink-muted">Skipped</span>
                    ) : q.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-danger" />
                    )}
                  </div>
                  <p className="mt-2 text-xs text-ink-muted dark:text-slate-300">
                    <strong>Explanation:</strong> {q.explanation || 'No explanation provided.'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {leaderboard.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
                <Trophy className="h-5 w-5 text-warning" /> Leaderboard (First Attempts)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      <th className="px-3 py-2">Rank</th>
                      <th className="px-3 py-2">Candidate</th>
                      <th className="px-3 py-2">Score</th>
                      <th className="px-3 py-2">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {leaderboard.slice(0, 20).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-bold">#{idx + 1}</td>
                        <td className="px-3 py-2">{row.name}</td>
                        <td className="px-3 py-2 font-semibold">{row.score}</td>
                        <td className="px-3 py-2">{row.accuracy}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const q = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const markedCount = Object.values(marked).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-surface dark:bg-slate-950">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
        <div>
          <p className="text-[10px] font-bold uppercase text-primary">{info?.seriesTitle}</p>
          <h1 className="text-sm font-bold sm:text-base">{info?.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          {offlineWarn && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-warning">
              <WifiOff className="h-3.5 w-3.5" /> Saved locally — retrying
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${
              secondsLeft < 60 ? 'bg-red-100 text-danger' : 'bg-primary-light text-primary dark:bg-primary/20 dark:text-primary-soft'
            }`}
          >
            <Clock className="h-4 w-4" /> {mm}:{ss}
          </span>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-3">
        <section className="flex flex-col justify-between space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          {q && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-bold dark:bg-slate-800">
                  Question {currentIdx + 1} of {questions.length}
                </span>
                <span className="text-xs text-ink-muted">
                  +{info?.marksPerQuestion} / -{info?.negativeMarks}
                </span>
              </div>
              <h2 className="text-base font-bold sm:text-lg">{q.body}</h2>
              <div className="space-y-2.5">
                {q.options?.map((opt, oIdx) => {
                  const sel = answers[q.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => persistAnswer(q.id, opt.id, !!marked[q.id])}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                        sel
                          ? 'border-primary bg-primary-light/60 font-semibold dark:border-primary-soft dark:bg-primary/20'
                          : 'border-slate-200 hover:border-primary/40 dark:border-slate-700'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          sel ? 'bg-primary text-white' : 'bg-slate-100 text-ink-muted dark:bg-slate-800'
                        }`}
                      >
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span>{opt.body}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => q && persistAnswer(q.id, answers[q.id], !marked[q.id])}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  q && marked[q.id] ? 'border-amber-400 bg-amber-50 text-warning' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Flag className="h-3.5 w-3.5" /> Mark for Review
              </button>
              <button
                type="button"
                onClick={() => q && persistAnswer(q.id, undefined, !!marked[q.id])}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"
              >
                Clear
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => goTo(currentIdx - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <button
                type="button"
                onClick={() => (currentIdx < questions.length - 1 ? goTo(currentIdx + 1) : setConfirmOpen(true))}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark"
              >
                {currentIdx < questions.length - 1 ? (
                  <>
                    Save & Next <ChevronRight className="h-4 w-4" />
                  </>
                ) : (
                  'Submit Test'
                )}
              </button>
            </div>
          </div>
        </section>

        <aside className="h-fit space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">Question Palette</h3>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((item, idx) => {
              const isAns = !!answers[item.id];
              const isRev = !!marked[item.id];
              const isVis = !!visited[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  className={`h-9 text-xs font-bold transition ${
                    isAns && isRev
                      ? 'rounded-full bg-purple-600 text-white'
                      : isRev
                      ? 'rounded-lg bg-warning text-white'
                      : isAns
                      ? 'rounded-lg bg-success text-white'
                      : isVis
                      ? 'rounded-lg bg-red-100 text-danger dark:bg-red-900/40'
                      : 'rounded-lg bg-slate-100 text-ink-muted dark:bg-slate-800'
                  } ${idx === currentIdx ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="space-y-1 text-[11px] text-ink-muted dark:text-slate-400">
            <p>Answered: <strong className="text-success">{answeredCount}</strong> · Marked: <strong className="text-warning">{markedCount}</strong></p>
            <p>Unanswered: <strong>{questions.length - answeredCount}</strong></p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmOpen(true)}
            className="w-full rounded-xl bg-secondary py-3 text-xs font-bold text-white hover:bg-secondary-light dark:bg-primary"
          >
            {busy ? 'Submitting...' : 'Submit Test'}
          </button>
        </aside>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        title="Submit Test"
        message={`Answered: ${answeredCount} / ${questions.length}. Marked for review: ${markedCount}. Time left: ${mm}:${ss}. Submit now?`}
        confirmLabel="Submit"
        onConfirm={submitAttempt}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
