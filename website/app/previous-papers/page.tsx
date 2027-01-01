'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api } from '@/services/api';

export default function PreviousPapersPage() {
  const [papers, setPapers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    api<any[]>('/pyp').then(setPapers).catch(() => setPapers([])).finally(() => setLoading(false));
  }, []);

  const paginatedPapers = useMemo(
    () => papers.slice((page - 1) * pageSize, page * pageSize),
    [papers, page, pageSize],
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <BookOpen className="h-6 w-6 text-primary" /> Previous Year Papers
          </h1>
          <p className="text-sm text-ink-muted dark:text-slate-400">
            Filter shift-wise papers and simulate original exam timing.
          </p>
        </div>
        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        ) : papers.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No previous year papers uploaded yet.
          </div>
        ) : (
          <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {paginatedPapers.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-primary-light px-2 py-0.5 text-[10px] font-bold text-primary">
                      {p.examName} · {p.year}
                    </span>
                    {p.isMemoryBased && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-warning">
                        Memory-based
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-sm font-bold">{p.title} ({p.shift})</h2>
                  <p className="text-xs text-ink-muted">{p.source || 'Official Pattern'}</p>
                </div>
                {p.testId ? (
                  <Link href={`/exam/${p.testId}`} className="shrink-0 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">
                    Attempt
                  </Link>
                ) : (
                  <Link href="/pass" className="shrink-0 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">
                    Unlock
                  </Link>
                )}
              </div>
            ))}
          </div>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            totalItems={papers.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[12, 24, 48]}
            scrollToTop
            label="papers"
          />
          </div>
        )}
      </div>
    </AppShell>
  );
}
