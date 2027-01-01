'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Clock, Flame } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api } from '@/services/api';

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    api<any[]>('/quizzes')
      .then(setQuizzes)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const paginatedQuizzes = useMemo(
    () => quizzes.slice((page - 1) * pageSize, page * pageSize),
    [quizzes, page, pageSize],
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Flame className="h-6 w-6 text-warning" /> Free & Daily Quizzes
          </h1>
          <p className="text-sm text-ink-muted dark:text-slate-400">
            Attempt daily GK, Current Affairs, and timed subject quizzes with instant scores and leaderboards.
          </p>
        </div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-xs text-danger">{error}</p>}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
          </div>
        ) : quizzes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No quizzes published yet.
          </div>
        ) : (
          <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paginatedQuizzes.map((q) => (
              <div key={q.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-warning">
                    {q.testType?.replace(/_/g, ' ') || 'Quiz'}
                  </span>
                  <h2 className="mt-2 text-base font-bold">{q.title}</h2>
                  <p className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
                    <Clock className="h-3.5 w-3.5" /> {q.durationMin} min · {q.questionCount} Qs
                  </p>
                </div>
                <Link
                  href={`/exam/${q.id}`}
                  className="mt-4 rounded-lg bg-primary py-2 text-center text-xs font-bold text-white hover:bg-primary-dark"
                >
                  Start Quiz
                </Link>
              </div>
            ))}
          </div>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            totalItems={quizzes.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[12, 24, 48]}
            scrollToTop
            label="quizzes"
          />
          </div>
        )}
      </div>
    </AppShell>
  );
}
