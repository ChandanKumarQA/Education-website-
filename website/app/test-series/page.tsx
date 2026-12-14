'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ClipboardCheck, Clock, HelpCircle, Award, MinusCircle, ArrowRight } from 'lucide-react';
import { DUMMY_TESTS } from '@/services/testSeriesData';

export default function TestSeriesPage() {
  const [courseFilter, setCourseFilter] = useState('All');
  const [accessFilter, setAccessFilter] = useState('All');

  const filtered = DUMMY_TESTS.filter((t) => {
    const matchCourse = courseFilter === 'All' || t.courseName === courseFilter;
    const matchAccess = accessFilter === 'All' || t.accessType === accessFilter;
    return matchCourse && matchAccess;
  });

  return (
    <div className="min-h-screen bg-surface pb-16">
      <div className="bg-gradient-to-r from-secondary via-secondary-light to-primary-dark px-6 py-10 text-white">
        <div className="mx-auto max-w-7xl space-y-2">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
            ONLINE EXAMINATION PORTAL
          </span>
          <h1 className="text-3xl font-extrabold">Test Series & Mock Tests</h1>
          <p className="max-w-2xl text-sm text-slate-200">
            Practice topic-wise tests and full-length mock exams with real-time countdown timer, negative marking, and instant solutions.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-8 sm:px-6">
        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
          <div className="flex flex-wrap gap-2">
            {['All', 'Digital Electronics', 'SystemVerilog'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCourseFilter(c)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  courseFilter === c ? 'bg-primary text-white' : 'bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            {['All', 'FREE', 'PAID'].map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAccessFilter(a)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  accessFilter === a ? 'bg-secondary text-white' : 'bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {a === 'All' ? 'All Tests' : a}
              </button>
            ))}
          </div>
        </div>

        {/* Test Cards */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => {
            const maxMarks = t.questions.length * t.marksPerQuestion;
            return (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-primary-light px-2.5 py-1 text-[11px] font-semibold text-primary-dark">
                      {t.courseName}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        t.accessType === 'FREE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {t.accessType}
                    </span>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-ink-muted">{t.seriesName}</p>
                    <h2 className="mt-0.5 text-base font-bold text-ink">{t.title}</h2>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-3 text-xs">
                    <span className="flex items-center gap-1.5 text-ink-muted">
                      <HelpCircle className="h-3.5 w-3.5 text-primary" /> {t.questions.length} Questions
                    </span>
                    <span className="flex items-center gap-1.5 text-ink-muted">
                      <Award className="h-3.5 w-3.5 text-primary" /> {maxMarks} Marks
                    </span>
                    <span className="flex items-center gap-1.5 text-ink-muted">
                      <Clock className="h-3.5 w-3.5 text-primary" /> {t.durationMin} Mins
                    </span>
                    <span className="flex items-center gap-1.5 text-ink-muted">
                      <MinusCircle className="h-3.5 w-3.5 text-accent" /> -{t.negativeMarks} Neg.
                    </span>
                  </div>
                </div>

                <Link
                  href={`/exam/${t.id}`}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white transition hover:bg-primary-dark"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  Start Test
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
