'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  BookOpen,
  ClipboardCheck,
  Compass,
  GraduationCap,
  Library,
  Newspaper,
  Search,
  UserCheck,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, formatINR } from '@/services/api';

function PublicSearchInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQ = searchParams?.get('q') || '';
  const [input, setInput] = useState(initialQ);
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setInput(initialQ);
    if (initialQ.trim().length < 2) {
      setResults(null);
      return;
    }
    setLoading(true);
    api<any>(`/public/search?q=${encodeURIComponent(initialQ.trim())}`)
      .then(setResults)
      .catch(() => setResults(null))
      .finally(() => setLoading(false));
  }, [initialQ]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    router.push(`/search?q=${encodeURIComponent(input.trim())}`);
  }

  const sections = results
    ? [
        { key: 'exams', title: 'Exams', icon: Compass, list: results.exams || [] },
        { key: 'courses', title: 'Courses', icon: GraduationCap, list: results.courses || [] },
        { key: 'testSeries', title: 'Test Series', icon: ClipboardCheck, list: results.testSeries || [] },
        { key: 'subjects', title: 'Subjects', icon: BookOpen, list: results.subjects || [] },
        { key: 'teachers', title: 'Teachers', icon: UserCheck, list: results.teachers || [] },
        { key: 'books', title: 'Books', icon: Library, list: results.books || [] },
        { key: 'notes', title: 'Study Notes', icon: BookOpen, list: results.notes || [] },
        { key: 'currentAffairs', title: 'Current Affairs', icon: Newspaper, list: results.currentAffairs || [] },
      ]
    : [];

  const total = sections.reduce((sum, s) => sum + s.list.length, 0);

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-black">Search EngineersGuru</h1>
          <p className="text-xs text-ink-muted">Search exams, courses, test series, subjects, teachers, books &amp; study notes without logging in.</p>
          <form onSubmit={onSubmit} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type e.g. GATE EC, SSC CGL, Digital Electronics, Ravi..."
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <button type="submit" className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-dark">
              Search
            </button>
          </form>
        </div>

        {loading && <p className="text-center text-xs text-ink-muted">Searching catalog…</p>}

        {!loading && initialQ.trim().length >= 2 && results && (
          <div className="space-y-5">
            <p className="text-xs font-semibold text-ink-muted">
              Found {total} result(s) for “{initialQ}”
            </p>
            {total === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-muted dark:border-slate-700 dark:bg-slate-900">
                No matching items found. Try another keyword like <strong>GATE</strong>, <strong>RRB</strong>, or <strong>SSC</strong>.
              </div>
            ) : (
              sections
                .filter((s) => s.list.length > 0)
                .map((s) => {
                  const Icon = s.icon;
                  return (
                    <section key={s.key} className="space-y-2.5">
                      <h2 className="flex items-center gap-2 text-base font-extrabold">
                        <Icon className="h-4 w-4 text-primary" /> {s.title} ({s.list.length})
                      </h2>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {s.list.map((item: any) => {
                          const href =
                            s.key === 'exams'
                              ? `/exams/${item.slug}`
                              : s.key === 'courses'
                              ? `/courses/${item.id}`
                              : s.key === 'testSeries'
                              ? `/test-series/${item.id}`
                              : s.key === 'books'
                              ? '/books'
                              : s.key === 'notes'
                              ? '/study-notes'
                              : s.key === 'currentAffairs'
                              ? '/current-affairs'
                              : '/exams';
                          return (
                            <Link
                              key={`${s.key}-${item.id}`}
                              href={href}
                              className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-card transition hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                            >
                              <p className="text-sm font-bold text-ink dark:text-white">
                                {item.name || item.title || item.fullName}
                              </p>
                              <p className="mt-1 text-ink-muted">
                                {s.key === 'exams' && item.categoryName}
                                {s.key === 'courses' && `${item.examName || 'General'} · ${item.pricePaise > 0 ? formatINR(item.pricePaise) : 'FREE'}`}
                                {s.key === 'testSeries' && `${item.totalTests} tests · ${item.examName || 'General'}`}
                                {s.key === 'teachers' && (item.qualification || item.bio || 'EngineersGuru Faculty')}
                                {s.key === 'books' && `${item.author || 'EngineersGuru'} · ${item.accessType?.toUpperCase()}`}
                                {s.key === 'notes' && `${item.noteType} · ${item.accessType?.toUpperCase()}`}
                                {s.key === 'subjects' && (item.code || item.subjectType)}
                                {s.key === 'currentAffairs' && item.category}
                              </p>
                            </Link>
                          );
                        })}
                      </div>
                    </section>
                  );
                })
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function PublicSearchPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs text-ink-muted">Loading search…</div>}>
      <PublicSearchInner />
    </Suspense>
  );
}
