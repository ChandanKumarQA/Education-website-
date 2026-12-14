'use client';

import { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import CourseCard from '@/components/CourseCard';
import { listCourses, Course } from '@/services/api';

const SUBJECTS = ['All', 'Web Development', 'Data Science', 'Competitive Exams'];
const PRICE_FILTERS = ['All', 'Free', 'Paid'];

function inferSubject(title: string): string {
  const t = title.toLowerCase();
  if (t.includes('web') || t.includes('next') || t.includes('nest')) return 'Web Development';
  if (t.includes('python') || t.includes('data')) return 'Data Science';
  return 'Competitive Exams';
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('All');
  const [priceFilter, setPriceFilter] = useState('All');

  useEffect(() => {
    listCourses()
      .then((data) => setCourses(data))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = courses.filter((c) => {
    const matchesSearch =
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      (c.description || '').toLowerCase().includes(search.toLowerCase());
    const cSubject = inferSubject(c.title);
    const matchesSubject = subject === 'All' || cSubject === subject;
    const matchesPrice =
      priceFilter === 'All' ||
      (priceFilter === 'Free' && c.pricePaise === 0) ||
      (priceFilter === 'Paid' && c.pricePaise > 0);
    return matchesSearch && matchesSubject && matchesPrice;
  });

  return (
    <div className="min-h-screen bg-surface pb-16">
      {/* Promotional Banner */}
      <div className="bg-gradient-to-r from-secondary via-secondary-light to-primary-dark px-6 py-12 text-white">
        <div className="mx-auto max-w-7xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            STRUCTURED BATCHES & TOPIC-WISE COURSES
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Explore All Courses
          </h1>
          <p className="max-w-2xl text-sm text-slate-200 sm:text-base">
            Filter by subject, topic, or price to find the right batch with live classes, recorded lectures, and PDF notes.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-8 sm:px-6">
        {/* Search & Filters */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses by title or topic..."
              className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-10 pr-4 text-sm text-ink outline-none focus:border-primary focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 flex items-center gap-1 text-xs font-semibold text-ink-muted">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Subject:
            </span>
            {SUBJECTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubject(s)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  subject === s
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-surface text-ink-muted hover:bg-slate-200/70 hover:text-ink'
                }`}
              >
                {s}
              </button>
            ))}

            <div className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />

            {PRICE_FILTERS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriceFilter(p)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  priceFilter === p
                    ? 'bg-secondary text-white'
                    : 'bg-surface text-ink-muted hover:bg-slate-200/70 hover:text-ink'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Course Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-white p-5 shadow-card">
                <div className="h-36 rounded-xl bg-slate-200" />
                <div className="mt-4 h-4 w-3/4 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((course) => (
              <CourseCard
                key={course.id}
                id={course.id}
                title={course.title}
                description={course.description}
                pricePaise={course.pricePaise}
                category={inferSubject(course.title)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-medium text-ink-muted">No courses found matching your filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}
