'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Target, XCircle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, getAccessToken } from '@/services/api';

export default function PracticePage() {
  const [questions, setQuestions] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [difficulty, setDifficulty] = useState('');
  const [feedback, setFeedback] = useState<Record<string, { isCorrect: boolean; correctAnswer: string; explanation: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const qs = await api<any[]>(
        `/practice/questions?lang=${lang}&limit=15${difficulty ? `&difficulty=${difficulty}` : ''}`,
      );
      setQuestions(qs);
      if (getAccessToken()) {
        const s = await authed<any>('/practice/stats').catch(() => null);
        setStats(s);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [lang, difficulty]);

  async function answer(qId: string, letter: string) {
    if (!getAccessToken()) {
      setError('Please sign in to submit answers and track weak topics.');
      return;
    }
    try {
      const res = await authed<any>('/practice/answer', {
        method: 'POST',
        body: JSON.stringify({ questionId: qId, answer: letter }),
      });
      setFeedback((prev) => ({ ...prev, [qId]: res }));
      const s = await authed<any>('/practice/stats').catch(() => null);
      if (s) setStats(s);
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold">
              <Target className="h-6 w-6 text-primary" /> Practice Question Bank
            </h1>
            <p className="text-sm text-ink-muted dark:text-slate-400">
              Topic-wise drills with instant solutions and weak-topic tracking.
            </p>
          </div>
          <div className="flex gap-2">
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Difficulty</option>
              <option value="1">Easy</option>
              <option value="2">Medium</option>
              <option value="3">Hard</option>
            </select>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as 'en' | 'hi')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-ink-muted">Today Practised</p>
              <p className="text-xl font-extrabold">
                {stats.todayAttempted}
                {stats.dailyLimit ? ` / ${stats.dailyLimit}` : ' (Unlimited)'}
              </p>
              {stats.dailyLimit && (
                <Link href="/pass" className="text-[11px] font-semibold text-accent hover:underline">
                  Upgrade for unlimited →
                </Link>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-ink-muted">Weak Topics (&lt;50% acc)</p>
              <p className="text-sm font-bold text-danger">
                {stats.weakTopics?.length ? stats.weakTopics.map((t: any) => t.topicName).join(', ') : 'None yet'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-ink-muted">Strong Topics (&ge;75% acc)</p>
              <p className="text-sm font-bold text-success">
                {stats.strongTopics?.length ? stats.strongTopics.map((t: any) => t.topicName).join(', ') : 'Keep practising'}
              </p>
            </div>
          </div>
        )}

        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{error}</div>}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
          </div>
        ) : questions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No published questions match your filter yet.
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q, idx) => {
              const fb = feedback[q.id];
              return (
                <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded bg-primary-light px-2 py-0.5 font-bold text-primary dark:bg-primary/20 dark:text-primary-soft">
                      {q.code}
                    </span>
                    <span className="text-ink-muted">{q.subjectName} · {q.topicName}</span>
                  </div>
                  <p className="text-sm font-bold">Q{idx + 1}. {q.stem}</p>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {q.options?.map((opt: string, oIdx: number) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      return (
                        <button
                          key={letter}
                          type="button"
                          disabled={!!fb}
                          onClick={() => answer(q.id, letter)}
                          className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium hover:border-primary disabled:opacity-80 dark:border-slate-700"
                        >
                          <span className="font-bold text-primary">{letter}.</span> {opt}
                        </button>
                      );
                    })}
                  </div>
                  {fb && (
                    <div className={`mt-3 rounded-lg p-3 text-xs ${fb.isCorrect ? 'bg-emerald-50 text-success dark:bg-emerald-950/40' : 'bg-red-50 text-danger dark:bg-red-950/40'}`}>
                      <p className="flex items-center gap-1.5 font-bold">
                        {fb.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                        {fb.isCorrect ? 'Correct!' : `Incorrect — Correct option: ${fb.correctAnswer}`}
                      </p>
                      <p className="mt-1 text-ink dark:text-slate-200">{fb.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
