'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, formatDateIST } from '@/services/api';

export default function ExamCalendarPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ exams: any[] }>('/public/exams')
      .then((res) => setExams(res.exams || []))
      .catch(() => setExams([]))
      .finally(() => setLoading(false));
  }, []);

  const upcoming = exams.filter((e) => e.isUpcoming || e.examDate);

  return (
    <AppShell>
      <div className="space-y-6 pb-8">
        <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-8">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-100">
            <CalendarDays className="h-4 w-4" /> Exam Calendar
          </p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Upcoming Exams &amp; Schedule</h1>
          <p className="mt-1 max-w-2xl text-sm text-indigo-100">
            Track active and upcoming competitive exams configured on EngineersGuru. Always verify dates with official exam notifications.
          </p>
        </section>

        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3 font-bold">Exam</th>
                  <th className="px-4 py-3 font-bold">Category</th>
                  <th className="px-4 py-3 font-bold">Date / Status</th>
                  <th className="px-4 py-3 font-bold">Overview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(upcoming.length > 0 ? upcoming : exams).map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-4 py-3 font-bold">{ex.name}</td>
                    <td className="px-4 py-3 text-ink-muted">{ex.categoryName}</td>
                    <td className="px-4 py-3">
                      {ex.examDate ? formatDateIST(ex.examDate) : ex.isUpcoming ? 'Upcoming (TBA)' : 'Active'}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/exams/${ex.slug}`} className="font-bold text-primary hover:underline">
                        View Overview →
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
