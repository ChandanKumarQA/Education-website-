'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { History } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateIST, getAccessToken } from '@/services/api';

export default function AttemptedTestsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!getAccessToken()) return;
    setSignedIn(true);
    authed<any[]>('/tests/my/attempts').then(setItems).catch(() => setItems([]));
  }, []);

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <History className="h-6 w-6 text-primary" /> Attempted Tests
          </h1>
          <p className="text-sm text-ink-muted">Your complete mock test history, scores, accuracy, rank & percentile.</p>
        </div>
        {!signedIn ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm">Sign in to view your test attempts.</p>
            <Link href="/login" className="mt-3 inline-block rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Sign in</Link>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No tests attempted yet. <Link href="/test-series" className="font-bold text-primary underline">Start a test →</Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Test</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Accuracy</th>
                  <th className="px-4 py-3">Rank / %ile</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-semibold">{a.testTitle}</td>
                    <td className="px-4 py-3 capitalize">{a.status.replace('_', ' ')}</td>
                    <td className="px-4 py-3 font-bold">{a.score ?? '—'}</td>
                    <td className="px-4 py-3">{a.accuracy != null ? `${a.accuracy}%` : '—'}</td>
                    <td className="px-4 py-3">{a.rank ? `#${a.rank} (${a.percentile ?? 0}%)` : '—'}</td>
                    <td className="px-4 py-3">{formatDateIST(a.startedAt)}</td>
                    <td className="px-4 py-3">
                      <Link href={`/exam/${a.testId}`} className="font-bold text-primary hover:underline">
                        {a.status === 'in_progress' ? 'Resume' : 'Retake'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
