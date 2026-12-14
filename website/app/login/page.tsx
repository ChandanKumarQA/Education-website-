'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { GraduationCap, BookOpenCheck, Video, Trophy } from 'lucide-react';
import LoginForm from '@/components/LoginForm';

const HIGHLIGHTS = [
  {
    icon: Video,
    title: 'Interactive Live Classes',
    desc: 'Learn directly from top educators with real-time doubt solving and recorded backups.',
  },
  {
    icon: BookOpenCheck,
    title: 'Structured Study Material',
    desc: 'Access chapter-wise PDFs, e-books, and curated practice sheets anytime.',
  },
  {
    icon: Trophy,
    title: 'All-India Test Series',
    desc: 'Benchmark your preparation with timed mock tests and detailed accuracy analytics.',
  },
];

export default function LoginPage() {
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % HIGHLIGHTS.length), 4000);
    return () => clearInterval(t);
  }, []);

  const current = HIGHLIGHTS[slide];
  const HighlightIcon = current.icon;

  return (
    <div className="grid min-h-[calc(100vh-4rem)] grid-cols-1 lg:grid-cols-2">
      {/* LEFT SECTION */}
      <div className="flex flex-col justify-between bg-surface px-6 py-10 sm:px-12 lg:px-16 lg:py-14">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-secondary">EduVantage</span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-primary">
                Coaching LMS
              </span>
            </div>
          </Link>
        </div>

        <div className="my-8 space-y-6 lg:my-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-light px-3.5 py-1 text-xs font-semibold text-primary-dark">
            Trusted by 50,000+ Students
          </div>
          <h1 className="text-3xl font-extrabold leading-tight text-secondary sm:text-4xl">
            Learn Today, <span className="text-primary">Lead Tomorrow</span>
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-ink-muted sm:text-base">
            Your complete digital coaching companion for live classes, structured courses, and competitive test series.
          </p>

          {/* Educational Highlights Carousel */}
          <div className="max-w-md rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                <HighlightIcon className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-ink">{current.title}</h3>
                <p className="text-xs leading-relaxed text-ink-muted">{current.desc}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-1.5">
              {HIGHLIGHTS.map((h, i) => (
                <button
                  key={h.title}
                  type="button"
                  onClick={() => setSlide(i)}
                  aria-label={`Highlight ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === slide ? 'w-6 bg-primary' : 'w-2 bg-slate-200 hover:bg-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <p className="text-xs text-ink-muted">
          © {new Date().getFullYear()} EduVantage Learning. All rights reserved.
        </p>
      </div>

      {/* RIGHT SECTION */}
      <div className="flex items-center justify-center bg-white px-6 py-12 sm:px-12">
        <LoginForm />
      </div>
    </div>
  );
}
