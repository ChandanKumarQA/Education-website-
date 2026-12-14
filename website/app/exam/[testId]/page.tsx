'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Clock,
  Flag,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Award,
} from 'lucide-react';
import { DUMMY_TESTS } from '@/services/testSeriesData';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';

export default function ExamPage() {
  const params = useParams<{ testId: string }>();
  const router = useRouter();
  const testId = params?.testId || '';
  const test = DUMMY_TESTS.find((t) => t.id === testId) || DUMMY_TESTS[0];

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [marked, setMarked] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(test.durationMin * 60);
  const [submitted, setSubmitted] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showSolutions, setShowSolutions] = useState(false);

  // Persist timer deadline in sessionStorage so refresh doesn't restart timer
  useEffect(() => {
    const key = `exam_deadline_${test.id}`;
    const existing = sessionStorage.getItem(key);
    const deadline = existing ? Number(existing) : Date.now() + test.durationMin * 60 * 1000;
    if (!existing) sessionStorage.setItem(key, String(deadline));

    const tick = () => {
      const rem = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && !submitted) {
        setSubmitted(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [test.id, test.durationMin, submitted]);

  const handleSubmit = useCallback(() => {
    setConfirmOpen(false);
    setSubmitted(true);
    sessionStorage.removeItem(`exam_deadline_${test.id}`);
  }, [test.id]);

  function retake() {
    sessionStorage.removeItem(`exam_deadline_${test.id}`);
    setAnswers({});
    setMarked({});
    setCurrentIdx(0);
    setSubmitted(false);
    setShowSolutions(false);
    setSecondsLeft(test.durationMin * 60);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  // Result calculation
  const totalQ = test.questions.length;
  let correct = 0;
  let wrong = 0;
  test.questions.forEach((q, idx) => {
    if (answers[idx] !== undefined) {
      if (answers[idx] === q.correctIndex) correct++;
      else wrong++;
    }
  });
  const unattempted = totalQ - correct - wrong;
  const score = correct * test.marksPerQuestion - wrong * test.negativeMarks;
  const maxMarks = totalQ * test.marksPerQuestion;
  const accuracy = correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : 0;
  const timeTakenSec = Math.max(0, test.durationMin * 60 - secondsLeft);

  if (submitted) {
    return (
      <div className="min-h-screen bg-surface py-8 px-4">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">{test.courseName}</span>
                <h1 className="text-2xl font-extrabold text-ink">{test.title} — Result</h1>
              </div>
              <div className="flex items-center gap-2 rounded-2xl bg-primary-light px-4 py-2.5 text-primary-dark">
                <Award className="h-6 w-6" />
                <div>
                  <p className="text-[11px] font-semibold">Total Score</p>
                  <p className="text-xl font-extrabold">{score} / {maxMarks}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl bg-emerald-50 p-4 text-center">
                <p className="text-xs text-emerald-700">Correct</p>
                <p className="text-2xl font-bold text-emerald-700">{correct}</p>
              </div>
              <div className="rounded-xl bg-red-50 p-4 text-center">
                <p className="text-xs text-accent">Incorrect</p>
                <p className="text-2xl font-bold text-accent">{wrong}</p>
              </div>
              <div className="rounded-xl bg-surface p-4 text-center">
                <p className="text-xs text-ink-muted">Unattempted</p>
                <p className="text-2xl font-bold text-ink">{unattempted}</p>
              </div>
              <div className="rounded-xl bg-primary-light p-4 text-center">
                <p className="text-xs text-primary-dark">Accuracy</p>
                <p className="text-2xl font-bold text-primary-dark">{accuracy}%</p>
              </div>
            </div>

            <p className="mt-4 text-xs text-ink-muted">
              Time Taken: <strong>{Math.floor(timeTakenSec / 60)}m {timeTakenSec % 60}s</strong>
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowSolutions((s) => !s)}
                className="rounded-xl bg-secondary px-5 py-2.5 text-xs font-semibold text-white hover:bg-secondary-light"
              >
                {showSolutions ? 'Hide Solutions' : 'View Solutions'}
              </button>
              <button
                type="button"
                onClick={retake}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white hover:bg-primary-dark"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retake Test
              </button>
              <Link
                href="/test-series"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-semibold text-ink hover:border-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Test Series
              </Link>
            </div>
          </div>

          {showSolutions && (
            <div className="space-y-4">
              {test.questions.map((q, idx) => {
                const chosen = answers[idx];
                const isCorrect = chosen === q.correctIndex;
                return (
                  <div key={q.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-ink">Q{idx + 1}. {q.question}</p>
                      {chosen === undefined ? (
                        <span className="text-xs font-semibold text-ink-muted">Skipped</span>
                      ) : isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-accent" />
                      )}
                    </div>
                    <p className="text-xs text-emerald-700">
                      <strong>Correct Answer:</strong> {q.options[q.correctIndex]}
                    </p>
                    <p className="text-xs text-ink-muted">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  const q = test.questions[currentIdx];

  return (
    <div className="min-h-screen bg-surface">
      {/* Exam Header */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold uppercase text-primary">{test.courseName}</p>
          <h1 className="text-sm font-bold text-ink sm:text-base">{test.title}</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden text-xs text-ink-muted sm:inline">
            {totalQ} Questions • {maxMarks} Marks
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-sm font-bold ${secondsLeft < 60 ? 'bg-red-50 text-accent' : 'bg-primary-light text-primary-dark'}`}>
            <Clock className="h-4 w-4" />
            {mm}:{ss}
          </span>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-3">
        {/* Main Question Area */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card lg:col-span-2 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-surface px-3 py-1 text-xs font-bold text-ink">
                Question {currentIdx + 1} of {totalQ}
              </span>
              <span className="text-xs text-ink-muted">
                +{test.marksPerQuestion} / -{test.negativeMarks}
              </span>
            </div>

            <h2 className="text-base font-bold text-ink sm:text-lg">{q.question}</h2>

            <div className="space-y-2.5">
              {q.options.map((opt, oIdx) => {
                const selected = answers[currentIdx] === oIdx;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [currentIdx]: oIdx }))}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                      selected
                        ? 'border-primary bg-primary-light/50 font-semibold text-ink'
                        : 'border-slate-200 hover:border-primary/40'
                    }`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${selected ? 'bg-primary text-white' : 'bg-surface text-ink-muted'}`}>
                      {String.fromCharCode(65 + oIdx)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMarked((m) => ({ ...m, [currentIdx]: !m[currentIdx] }))}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  marked[currentIdx] ? 'border-amber-400 bg-amber-50 text-amber-700' : 'border-slate-200 text-ink-muted'
                }`}
              >
                <Flag className="h-3.5 w-3.5" /> Mark for Review
              </button>
              <button
                type="button"
                onClick={() =>
                  setAnswers((prev) => {
                    const copy = { ...prev };
                    delete copy[currentIdx];
                    return copy;
                  })
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Clear
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => i - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                onClick={() =>
                  currentIdx < totalQ - 1 ? setCurrentIdx((i) => i + 1) : setConfirmOpen(true)
                }
                className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-dark"
              >
                {currentIdx < totalQ - 1 ? (
                  <>
                    Save & Next <ChevronRight className="h-4 w-4" />
                  </>
                ) : (
                  'Submit Test'
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Question Palette */}
        <aside className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card space-y-5 h-fit">
          <h3 className="text-sm font-bold text-ink">Question Palette</h3>
          <div className="grid grid-cols-5 gap-2">
            {test.questions.map((item, idx) => {
              const isAns = answers[idx] !== undefined;
              const isRev = marked[idx];
              const isCurr = idx === currentIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-9 rounded-xl text-xs font-bold transition ${
                    isCurr
                      ? 'ring-2 ring-secondary bg-primary text-white'
                      : isRev
                      ? 'bg-amber-400 text-white'
                      : isAns
                      ? 'bg-emerald-500 text-white'
                      : 'bg-surface text-ink-muted hover:bg-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="w-full rounded-xl bg-secondary py-3 text-xs font-semibold text-white hover:bg-secondary-light"
          >
            Submit Test
          </button>
        </aside>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        title="Submit Test"
        message={`You have answered ${Object.keys(answers).length} out of ${totalQ} questions. Submit now?`}
        confirmLabel="Submit Test"
        onConfirm={handleSubmit}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
