'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Library, Lock } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api } from '@/services/api';

export default function BooksPage() {
  const [books, setBooks] = useState<any[]>([]);
  useEffect(() => {
    api<any[]>('/books').then(setBooks).catch(() => setBooks([]));
  }, []);

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Library className="h-6 w-6 text-primary" /> Digital Books Library
          </h1>
          <p className="text-sm text-ink-muted">Free, Pass, and exam-wise digital handbooks.</p>
        </div>
        {books.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No digital books available yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {books.map((b) => (
              <div key={b.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase text-primary">{b.subjectName || b.examName || 'General'}</span>
                    {b.accessType !== 'free' && (
                      <span className="inline-flex items-center gap-1 font-bold text-accent"><Lock className="h-3 w-3" /> PASS</span>
                    )}
                  </div>
                  <h2 className="mt-2 text-base font-bold">{b.title}</h2>
                  <p className="mt-1 text-xs text-ink-muted">{b.author} · {b.pages} pages</p>
                  <p className="mt-2 text-xs text-ink-muted">{b.description}</p>
                </div>
                <Link
                  href={b.accessType === 'free' ? '/study-notes' : '/pass'}
                  className="mt-4 rounded-lg bg-primary py-2 text-center text-xs font-bold text-white hover:bg-primary-dark"
                >
                  {b.accessType === 'free' ? 'Open Book' : 'Unlock with Pass'}
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
