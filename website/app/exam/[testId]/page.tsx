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
import AppShell from '@/components/AppShell';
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
  questionType?: 'single_mcq' | 'multiple_correct' | 'numerical';
  sectionName?: string | null;
  subjectName?: string | null;
  marks?: number;
  negativeMarks?: number;
  options: Option[];
}

interface AnswerState {
  optionId?: string;
  selectedOptionIds?: string[];
  numericalValue?: string;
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
  paperStage?: string;
  questionTypes?: string[];
  instructions?: string;
  canStart: boolean;
}

function hasAnswer(a?: AnswerState): boolean {
  if (!a) return false;
  if (a.optionId) return true;
  if (a.selectedOptionIds && a.selectedOptionIds.length > 0) return true;
  if (a.numericalValue !== undefined && a.numericalValue !== '') return true;
  return false;
}

function fmtDuration(sec?: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${String(r).padStart(2, '0')}s`;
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
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [busy, setBusy] = useState(false);
  const seqRef = useRef<Record<string, number>>({});

  const [result, setResult] = useState<any>(null);
  const [solutions, setSolutions] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [showSolutions, setShowSolutions] = useState(true);

  useEffect(() => {
    if (!testId) return;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(testId)) {
      setError(`This test link ("${testId}") is outdated or invalid. Please open a live test from Test Series.`);
      setPhase('error');
      return;
    }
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
      const payload = questions.map((q) => {
        const a = answers[q.id];
        return {
          questionId: q.id,
          optionId: a?.optionId || undefined,
          selectedOptionIds: a?.selectedOptionIds?.length ? a.selectedOptionIds : undefined,
          numericalValue: a?.numericalValue !== undefined && a.numericalValue !== '' ? a.numericalValue : undefined,
          markedForReview: !!marked[q.id],
          clientSeq: seqRef.current[q.id] || 0,
        };
      });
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
      const ansMap: Record<string, AnswerState> = {};
      const markMap: Record<string, boolean> = {};
      for (const s of res.savedAnswers || []) {
        ansMap[s.questionId] = {
          optionId: s.optionId || undefined,
          selectedOptionIds: s.selectedOptionIds || undefined,
          numericalValue: s.numericalValue ?? undefined,
        };
        if (s.markedForReview) markMap[s.questionId] = true;
        seqRef.current[s.questionId] = Number(s.clientSeq || 0);
      }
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

  async function persistAnswer(questionId: string, nextState: AnswerState | undefined, isMarked: boolean) {
    const nextSeq = (seqRef.current[questionId] || 0) + 1;
    seqRef.current[questionId] = nextSeq;
    const nextAnswers = { ...answers };
    if (nextState && hasAnswer(nextState)) nextAnswers[questionId] = nextState;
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
          optionId: nextState?.optionId || undefined,
          selectedOptionIds: nextState?.selectedOptionIds?.length ? nextState.selectedOptionIds : undefined,
          numericalValue: nextState?.numericalValue !== undefined && nextState.numericalValue !== '' ? nextState.numericalValue : undefined,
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
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center p-2">
          <div className="h-64 w-full max-w-2xl animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </AppShell>
    );
  }

  if (phase === 'error') {
    return (
      <AppShell>
        <div className="flex min-h-[60vh] items-center justify-center p-2">
          <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-card dark:border-red-900 dark:bg-slate-900">
            <AlertTriangle className="mx-auto h-10 w-10 text-danger" />
            <h1 className="mt-3 text-lg font-bold">Could not open test</h1>
            <p className="mt-1 text-sm text-ink-muted">{error}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href="/test-series" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">
                Browse Test Series
              </Link>
              <Link href="/engineering" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-ink dark:border-slate-700 dark:text-white">
                <ArrowLeft className="h-4 w-4" /> Engineering Hub
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (phase === 'instructions' && info) {
    return (
      <AppShell>
        <div className="py-2 sm:py-4">
          <div className="mx-auto max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">{info.seriesTitle}{info.paperStage ? ` · ${info.paperStage}` : ''}</p>
            <h1 className="mt-1 text-2xl font-extrabold">{info.title}</h1>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Duration', `${info.durationMin} min`],
              ['Questions', info.questionCount],
              ['Total Marks', info.totalMarks],
              ['Default Marking', `+${info.marksPerQuestion} / -${info.negativeMarks}`],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-lg bg-slate-50 p-3 text-center dark:bg-slate-800">
                <p className="text-[11px] text-ink-muted dark:text-slate-400">{k}</p>
                <p className="text-base font-extrabold">{v}</p>
              </div>
            ))}
          </div>
          {(info.questionTypes || []).length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              {(info.questionTypes || []).map((qt) => (
                <span key={qt} className="rounded-full bg-indigo-100 px-3 py-1 text-primary">
                  {qt === 'multiple_correct' ? 'MSQ (Multiple Select)' : qt === 'numerical' ? 'NAT (Numerical Answer)' : 'MCQ (Single Choice)'}
                </span>
              ))}
            </div>
          )}
          <div className="space-y-2 rounded-lg border border-slate-200 p-4 text-xs text-ink-muted dark:border-slate-700 dark:text-slate-300">
            <p className="font-bold text-ink dark:text-white">General Instructions</p>
            <p>{info.instructions || 'Timer runs server-side and auto-submits when time expires. Every answer auto-saves with offline retry.'}</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Answer keys & NAT numerical answers are never sent before submission.</li>
              <li>MSQ questions require selecting ALL correct options unless partial credit is enabled.</li>
              <li>NAT questions accept integer/decimal numeric values within the specified tolerance.</li>
            </ul>
          </div>
          {error && <p className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-danger">{error}</p>}
          {!info.canStart ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
              <p className="font-semibold text-warning">Active EngineersGuru Pass, package, or Test Series purchase required.</p>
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
                <Link href="/engineering" className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold">
                  Cancel
                </Link>
              </div>
            </>
          )}
          </div>
        </div>
      </AppShell>
    );
  }

  if (phase === 'result' && result) {
    const subj = result.subjectBreakdown || [];
    return (
      <AppShell>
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
                  <p className="text-[10px] font-bold uppercase">Marks Obtained</p>
                  <p className="text-xl font-extrabold">{result.score} / {result.totalMarks ?? info?.totalMarks ?? '—'}</p>
                </div>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-6">
              {[
                ['Attempted', (result.correct || 0) + (result.wrong || 0), 'text-ink dark:text-white'],
                ['Correct', result.correct, 'text-success'],
                ['Incorrect', result.wrong, 'text-danger'],
                ['Skipped', result.unattempted, 'text-ink-muted'],
                ['Accuracy', `${result.accuracy}%`, 'text-primary'],
                ['Time Taken', fmtDuration(result.timeSpentSec), 'text-accent'],
              ].map(([k, v, cls]) => (
                <div key={String(k)} className="rounded-lg bg-slate-50 p-3 text-center dark:bg-slate-800">
                  <p className="text-[11px] text-ink-muted dark:text-slate-400">{k}</p>
                  <p className={`text-base font-extrabold ${cls}`}>{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
              {result.rank != null && <span className="rounded-full bg-amber-100 px-3 py-1 text-warning">Rank #{result.rank}</span>}
              {result.percentile != null && <span className="rounded-full bg-indigo-100 px-3 py-1 text-primary">Percentile {result.percentile}%</span>}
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
              <Link href="/engineering" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold">
                <RotateCcw className="h-3.5 w-3.5" /> Engineering Hub
              </Link>
            </div>
          </div>

          {subj.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-extrabold">Subject-Wise Performance</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      <th className="px-3 py-2">Subject</th>
                      <th className="px-3 py-2">Attempted</th>
                      <th className="px-3 py-2">Correct</th>
                      <th className="px-3 py-2">Wrong</th>
                      <th className="px-3 py-2">Marks</th>
                      <th className="px-3 py-2">Accuracy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-800">
                    {subj.map((s: any, i: number) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-bold">{s.subjectName}</td>
                        <td className="px-3 py-2">{s.attempted}/{s.total}</td>
                        <td className="px-3 py-2 text-success font-semibold">{s.correct}</td>
                        <td className="px-3 py-2 text-danger font-semibold">{s.wrong}</td>
                        <td className="px-3 py-2 font-bold">{s.score}/{s.maxMarks}</td>
                        <td className="px-3 py-2">{s.accuracy}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {showSolutions && (
            <div className="space-y-3">
              {solutions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">
                        {q.questionType === 'multiple_correct' ? 'MSQ' : q.questionType === 'numerical' ? 'NAT' : 'MCQ'}
                      </span>
                      {q.subjectName && <span className="text-[10px] font-semibold text-primary">{q.subjectName}</span>}
                      <p className="mt-1 text-sm font-bold">Q{idx + 1}. {q.body}</p>
                    </div>
                    {q.isCorrect === null ? (
                      <span className="text-xs text-ink-muted">Skipped</span>
                    ) : q.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-danger" />
                    )}
                  </div>
                  {q.questionType === 'numerical' ? (
                    <p className="mt-2 text-xs">
                      Your answer: <strong>{q.numericalValue ?? '—'}</strong> · Correct: <strong className="text-success">{q.numericalAnswer} (±{q.numericalTolerance})</strong>
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1 text-xs">
                      {(q.options || []).map((o: any) => {
                        const picked = q.selectedOptionId === o.id || (q.selectedOptionIds || []).includes(o.id);
                        return (
                          <li key={o.id} className={o.isCorrect ? 'font-bold text-success' : picked ? 'font-bold text-danger' : 'text-ink-muted'}>
                            {o.isCorrect ? '✓ ' : picked ? '✗ ' : '• '} {o.body}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <p className="mt-2 rounded bg-slate-50 p-2.5 text-xs text-ink-muted dark:bg-slate-800 dark:text-slate-300">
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
      </AppShell>
    );
  }

  const q = questions[currentIdx];
  const qType = q?.questionType || 'single_mcq';
  const curAns = q ? answers[q.id] : undefined;
  const answeredCount = questions.filter((item) => hasAnswer(answers[item.id])).length;
  const markedCount = Object.values(marked).filter(Boolean).length;

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="sticky top-[72px] z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-card backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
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
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="flex flex-col justify-between space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          {q && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-bold dark:bg-slate-800">
                    Q{currentIdx + 1} / {questions.length}
                  </span>
                  <span className="rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-bold uppercase text-primary">
                    {qType === 'multiple_correct' ? 'MSQ · Multi Select' : qType === 'numerical' ? 'NAT · Numerical' : 'MCQ · Single'}
                  </span>
                  {q.sectionName && <span className="text-xs font-semibold text-accent">{q.sectionName}</span>}
                </div>
                <span className="text-xs font-semibold text-ink-muted">
                  +{q.marks ?? info?.marksPerQuestion} / -{q.negativeMarks ?? info?.negativeMarks}
                </span>
              </div>
              <h2 className="text-base font-bold sm:text-lg">{q.body}</h2>

              {qType === 'numerical' ? (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-ink-muted">Enter your numerical answer (integer or decimal):</label>
                  <input
                    type="number"
                    step="any"
                    value={curAns?.numericalValue ?? ''}
                    onChange={(e) => persistAnswer(q.id, { numericalValue: e.target.value }, !!marked[q.id])}
                    placeholder="e.g. 3.14"
                    className="w-full max-w-xs rounded-xl border-2 border-primary/40 bg-slate-50 px-4 py-3 font-mono text-lg font-bold focus:border-primary dark:bg-slate-800"
                  />
                </div>
              ) : qType === 'multiple_correct' ? (
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold text-ink-muted">Select one or more correct options:</p>
                  {q.options?.map((opt, oIdx) => {
                    const selectedList = curAns?.selectedOptionIds || [];
                    const checked = selectedList.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const nextList = checked
                            ? selectedList.filter((id) => id !== opt.id)
                            : [...selectedList, opt.id];
                          persistAnswer(q.id, { selectedOptionIds: nextList }, !!marked[q.id]);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                          checked
                            ? 'border-primary bg-primary-light/60 font-semibold dark:border-primary-soft dark:bg-primary/20'
                            : 'border-slate-200 hover:border-primary/40 dark:border-slate-700'
                        }`}
                      >
                        <input type="checkbox" readOnly checked={checked} className="h-4 w-4 accent-primary" />
                        <span className="font-bold text-primary">{String.fromCharCode(65 + oIdx)}.</span>
                        <span>{opt.body}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {q.options?.map((opt, oIdx) => {
                    const sel = curAns?.optionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => persistAnswer(q.id, { optionId: opt.id }, !!marked[q.id])}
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
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => q && persistAnswer(q.id, curAns, !marked[q.id])}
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
                Clear Response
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
                  <>Save & Next <ChevronRight className="h-4 w-4" /></>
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
              const isAns = hasAnswer(answers[item.id]);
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
    </AppShell>
  );
}
