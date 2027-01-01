'use client';

import { useEffect, useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api } from '@/services/api';

export default function SelectionsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  useEffect(() => {
    api<any[]>('/selections').then(setItems).catch(() => setItems([]));
  }, []);
  const paginatedItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Trophy className="h-6 w-6 text-warning" /> Our Selections
          </h1>
          <p className="text-sm text-ink-muted">Verified student success stories published with written consent.</p>
        </div>
        {items.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No verified selections published yet.
          </p>
        ) : (
          <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paginatedItems.map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-bold uppercase text-primary">{s.examName} · {s.year}</p>
                <h2 className="mt-1 text-base font-extrabold">{s.studentName}</h2>
                <p className="text-sm font-semibold text-accent">{s.rankLabel} · {s.postName}</p>
                <p className="mt-2 text-xs italic text-ink-muted dark:text-slate-300">“{s.testimonial}”</p>
              </div>
            ))}
          </div>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            totalItems={items.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[12, 24, 48]}
            scrollToTop
            label="selections"
          />
          </div>
        )}
      </div>
    </AppShell>
  );
}
