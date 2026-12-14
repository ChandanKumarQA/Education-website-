'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Sparkles, ArrowRight } from 'lucide-react';

const BANNERS = [
  {
    id: 1,
    tag: 'NEW BATCH STARTING',
    title: 'Full Stack Web Development 2026',
    subtitle: 'Live classes + recorded lectures + 100+ real-world coding assignments with mentor support.',
    cta: 'Explore Batch',
    href: '/courses',
    gradient: 'from-secondary via-secondary-light to-primary-dark',
  },
  {
    id: 2,
    tag: 'SCHOLARSHIP TEST',
    title: 'All-India Mega Mock Test Series',
    subtitle: 'Compete with 50,000+ aspirants and get detailed percentile & accuracy analytics.',
    cta: 'Attempt Free Test',
    href: '/test-series',
    gradient: 'from-primary-dark via-primary to-teal-500',
  },
  {
    id: 3,
    tag: 'FLAT 40% OFF',
    title: 'Python & Data Science Bootcamp',
    subtitle: 'Master Pandas, NumPy, Machine Learning & SQL with industry-grade capstone projects.',
    cta: 'View Course',
    href: '/courses',
    gradient: 'from-slate-900 via-secondary to-primary',
  },
];

export default function BannerCarousel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % BANNERS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = BANNERS[index];

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${current.gradient} p-6 text-white shadow-card sm:p-8`}>
      <div className="relative z-10 max-w-2xl space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          {current.tag}
        </span>
        <h2 className="text-2xl font-bold leading-tight sm:text-3xl">{current.title}</h2>
        <p className="text-sm text-slate-200 sm:text-base">{current.subtitle}</p>
        <div className="pt-2">
          <Link
            href={current.href}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-secondary shadow-sm transition hover:bg-primary-light hover:text-primary-dark"
          >
            {current.cta}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Decorative circles */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-16 right-20 h-44 w-44 rounded-full bg-primary/30 blur-xl" />

      {/* Controls */}
      <div className="mt-5 flex items-center justify-between sm:mt-0">
        <div className="flex items-center gap-1.5 sm:absolute sm:bottom-6 sm:right-24">
          {BANNERS.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Slide ${i + 1}`}
              className={`h-2 rounded-full transition-all ${
                i === index ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2 sm:absolute sm:bottom-5 sm:right-6">
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + BANNERS.length) % BANNERS.length)}
            aria-label="Previous banner"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % BANNERS.length)}
            aria-label="Next banner"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
