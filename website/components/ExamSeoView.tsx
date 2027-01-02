import Link from 'next/link';
import {
  BookOpen,
  ClipboardCheck,
  Clock,
  Crown,
  Flame,
  GraduationCap,
  HelpCircle,
  Library,
  PlayCircle,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import Breadcrumbs from '@/components/Breadcrumbs';
import { branchUrlSegment, SeoOverride } from '@/lib/seo';
import { computeDiscountPercent, formatDuration, formatINR, resolveMediaUrl } from '@/services/api';

export default function ExamSeoView({
  data,
  seoOverride,
}: {
  data: any;
  seoOverride?: SeoOverride | null;
}) {
  const { exam, branches = [], activeBranch, syllabus = [], courses = [], testSeries = [], freeMocks = [], pypPapers = [], notes = [], books = [] } = data;

  const branchLabel = activeBranch ? `${activeBranch.code} (${activeBranch.name})` : '';
  const defaultH1 = activeBranch
    ? `${exam.name} ${activeBranch.code} Preparation 2027 – Courses, Mock Tests & Study Material`
    : `${exam.name} Preparation 2027 – Online Courses, Mock Tests & Syllabus`;
  const h1 = seoOverride?.h1Override?.trim() || defaultH1;

  const techSubjects = syllabus.filter((s: any) => s.categoryType !== 'non_technical');
  const nonTechSubjects = syllabus.filter((s: any) => s.categoryType === 'non_technical');

  const crumbs = [
    { label: 'Home', href: '/' },
    { label: 'Exams', href: '/exams' },
    { label: exam.name, href: `/exams/${exam.slug}` },
    ...(activeBranch
      ? [{ label: `${exam.shortName || exam.name} ${activeBranch.code}` }]
      : []),
  ];

  const defaultFaqs = [
    {
      question: `How can I prepare for ${exam.name}${activeBranch ? ` ${activeBranch.code}` : ''} on EngineersGuru?`,
      answer: `Start by reviewing the syllabus below, watching free demo video lectures, and attempting free mock tests. Upgrade to EngineersGuru Pass or enroll in branch-wise courses for full access.`,
    },
    {
      question: `Are previous year papers and mock tests available for ${exam.name}${activeBranch ? ` ${activeBranch.code}` : ''}?`,
      answer: `Yes, published test series, topic tests, and previous year question papers configured for ${exam.name}${activeBranch ? ` (${activeBranch.name})` : ''} appear directly on this page.`,
    },
    {
      question: `Where should I verify official exam dates and eligibility?`,
      answer: `Always confirm final exam dates, vacancy counts, and eligibility rules from the official exam conducting authority notification.`,
    },
  ];
  const faqs =
    seoOverride?.faqJson && seoOverride.faqJson.length > 0
      ? seoOverride.faqJson
      : defaultFaqs;

  const patternText =
    typeof exam.pattern === 'string'
      ? exam.pattern
      : exam.pattern && typeof exam.pattern === 'object' && Object.keys(exam.pattern).length > 0
      ? Object.entries(exam.pattern)
          .map(([k, v]) => `${k}: ${String(v)}`)
          .join(' · ')
      : '';

  return (
    <AppShell>
      <div className="space-y-7 pb-10">
        <Breadcrumbs items={crumbs} />

        {/* H1 Hero */}
        <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-8">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-100">
            {exam.categoryName}{branchLabel ? ` · ${branchLabel}` : ''}
          </p>
          <h1 className="mt-1 text-2xl font-black leading-tight sm:text-3xl">{h1}</h1>
          <p className="mt-2 max-w-3xl text-sm text-indigo-100">
            {exam.description ||
              `Explore structured courses, latest syllabus, mock test series, free practice tests, previous year papers and study notes for ${exam.name}${activeBranch ? ` ${activeBranch.code}` : ''}.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/pass" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-primary hover:bg-indigo-50">
              <Crown className="h-4 w-4" /> Get EngineersGuru Pass
            </Link>
            <Link href="/test-series" className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25">
              Browse All Test Series
            </Link>
          </div>
        </section>

        {/* Clean SEO Branch Links (no query parameters!) */}
        {branches.length > 0 && (
          <nav aria-label="Engineering branches" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-ink-muted">Branches:</span>
            <Link
              href={`/exams/${exam.slug}`}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                !activeBranch
                  ? 'bg-primary text-white'
                  : 'border border-slate-200 bg-white text-ink-muted hover:border-primary dark:border-slate-700 dark:bg-slate-900'
              }`}
            >
              All Branches
            </Link>
            {branches.map((b: any) => (
              <Link
                key={b.id}
                href={`/exams/${exam.slug}/${branchUrlSegment(exam.slug, b.code)}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  activeBranch?.code === b.code
                    ? 'bg-primary text-white'
                    : 'border border-slate-200 bg-white text-ink-muted hover:border-primary dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                {exam.shortName || exam.name} {b.code}
              </Link>
            ))}
          </nav>
        )}

        {/* Overview, Eligibility & Pattern */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-extrabold text-ink dark:text-white">
              Exam Overview &amp; Eligibility
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {seoOverride?.seoContent ||
                `${exam.name}${activeBranch ? ` (${activeBranch.name})` : ''} is part of ${exam.categoryName}. Review the latest official recruitment notification for exact qualification requirements, age limits, and vacancy updates.`}
            </p>
            <p className="mt-2 text-[11px] font-semibold text-primary">
              Reference Year: 2027 · Always cross-check with the official notification.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-extrabold text-ink dark:text-white">
              Exam Pattern &amp; Languages
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {patternText ||
                'Objective / CBT examination pattern with subject-wise technical and/or non-technical sections and negative marking as per official guidelines.'}
            </p>
            {Array.isArray(exam.languages) && exam.languages.length > 0 && (
              <p className="mt-2 text-xs font-semibold">
                Languages: {exam.languages.map((l: string) => l.toUpperCase()).join(', ')}
              </p>
            )}
          </div>
        </section>

        {/* Technical & Non-Technical Syllabus */}
        {syllabus.length > 0 && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <BookOpen className="h-5 w-5 text-primary" /> Latest Syllabus &amp; Subjects
            </h2>
            {techSubjects.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-ink dark:text-white">Technical / Core Subjects</h3>
                <div className="flex flex-wrap gap-2">
                  {techSubjects.map((s: any, i: number) => (
                    <span key={`${s.id}-t-${i}`} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800">
                      {s.name}{s.stageLabel ? ` (${s.stageLabel})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {nonTechSubjects.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-ink dark:text-white">Non-Technical Subjects</h3>
                <div className="flex flex-wrap gap-2">
                  {nonTechSubjects.map((s: any, i: number) => (
                    <span key={`${s.id}-nt-${i}`} className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-primary-dark dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                      {s.name}{s.stageLabel ? ` (${s.stageLabel})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Courses */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <GraduationCap className="h-5 w-5 text-primary" /> {exam.name}{activeBranch ? ` ${activeBranch.code}` : ''} Online Courses ({courses.length})
          </h2>
          {courses.length === 0 ? (
            <p className="text-xs text-ink-muted">No published courses mapped yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((c: any) => (
                <Link
                  key={c.id}
                  href={`/courses/${c.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start gap-3">
                    {c.thumbnailUrl && (
                      <img src={resolveMediaUrl(c.thumbnailUrl)} alt={c.title} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        {c.branchCode && (
                          <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">{c.branchCode}</span>
                        )}
                        {c.demoLecturesCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <PlayCircle className="h-3 w-3" /> {c.demoLecturesCount} Free Demo
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-ink dark:text-white">{c.title}</h3>
                      <p className="text-[11px] text-ink-muted">
                        {c.teacherName || 'EngineersGuru Faculty'} · {c.totalLectures} lectures · {formatDuration(c.totalDurationSec)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                    <div>
                      {computeDiscountPercent(c.originalPricePaise, c.pricePaise) > 0 && (
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className="text-slate-400 line-through">{formatINR(c.originalPricePaise)}</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            ({c.discountPercent || computeDiscountPercent(c.originalPricePaise, c.pricePaise)}% OFF)
                          </span>
                        </div>
                      )}
                      <span className="font-black">
                        {c.pricePaise === 0 ? 'FREE' : formatINR(c.pricePaise)}
                        {c.validityLabel ? <span className="font-bold"> for {c.validityLabel}</span> : null}
                      </span>
                    </div>
                    <span className="shrink-0 font-bold text-primary">View Course →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Test Series */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <ClipboardCheck className="h-5 w-5 text-primary" /> {exam.name}{activeBranch ? ` ${activeBranch.code}` : ''} Test Series ({testSeries.length})
          </h2>
          {testSeries.length === 0 ? (
            <p className="text-xs text-ink-muted">No published test series mapped yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {testSeries.map((ts: any) => (
                <Link
                  key={ts.id}
                  href={`/test-series/${ts.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-2">
                    {ts.thumbnailUrl && (
                      <img src={resolveMediaUrl(ts.thumbnailUrl)} alt={ts.title} className="h-28 w-full rounded-xl object-cover" />
                    )}
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                        {ts.branchCode || 'All Branches'}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ts.accessType === 'FREE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {ts.accessType}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-ink dark:text-white">{ts.title}</h3>
                    <p className="text-[11px] text-ink-muted">
                      {ts.totalTests} tests · {ts.freeTests} free · {ts.paidTests} paid · {ts.validityDays || 365}d validity
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                    <div>
                      {computeDiscountPercent(ts.originalPricePaise, ts.discountPricePaise) > 0 && (
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className="text-slate-400 line-through">{formatINR(ts.originalPricePaise)}</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            ({ts.discountPercent || computeDiscountPercent(ts.originalPricePaise, ts.discountPricePaise)}% OFF)
                          </span>
                        </div>
                      )}
                      <span className="font-black">
                        {ts.accessType === 'FREE' || Number(ts.discountPricePaise || 0) === 0 ? 'FREE' : formatINR(ts.discountPricePaise)}
                        {ts.validityLabel ? <span className="font-bold"> for {ts.validityLabel}</span> : null}
                      </span>
                    </div>
                    <span className="shrink-0 font-bold text-primary">Open Series →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Free Practice Tests */}
        {freeMocks.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Flame className="h-5 w-5 text-accent" /> Free Practice &amp; Mock Tests
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {freeMocks.map((t: any) => (
                <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-ink-muted">{t.seriesTitle}</p>
                  <h3 className="mt-0.5 text-sm font-bold">{t.title}</h3>
                  <p className="mt-1 flex items-center gap-2 text-[11px] text-ink-muted">
                    <Clock className="h-3.5 w-3.5" /> {t.durationMin}m · {t.questionCount} Qs
                  </p>
                  <Link href={`/exam/${t.id}`} className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-accent py-2 text-xs font-bold text-white">
                    Start Free Test →
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PYPs & Study Materials */}
        {(pypPapers.length > 0 || notes.length > 0 || books.length > 0) && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pypPapers.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><BookOpen className="h-4 w-4 text-primary" /> Previous Year Papers</h2>
                <ul className="space-y-2 text-xs">
                  {pypPapers.map((p: any) => (
                    <li key={p.id} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2 dark:bg-slate-800">
                      <span className="font-semibold">{p.title} ({p.year})</span>
                      {p.testId ? (
                        <Link href={`/exam/${p.testId}`} className="font-bold text-primary hover:underline">Attempt</Link>
                      ) : (
                        <span className="text-ink-muted">{p.accessType}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(notes.length > 0 || books.length > 0) && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><Library className="h-4 w-4 text-primary" /> Study Material &amp; Books</h2>
                <ul className="space-y-2 text-xs">
                  {notes.slice(0, 5).map((n: any) => (
                    <li key={n.id} className="flex justify-between rounded bg-slate-50 px-3 py-2 dark:bg-slate-800">
                      <span className="font-semibold">{n.title}</span>
                      <span className="uppercase text-ink-muted">{n.accessType}</span>
                    </li>
                  ))}
                  {books.slice(0, 5).map((b: any) => (
                    <li key={b.id} className="flex justify-between rounded bg-slate-50 px-3 py-2 dark:bg-slate-800">
                      <span className="font-semibold">{b.title}</span>
                      <span className="font-bold text-primary">{b.accessType === 'free' ? 'FREE' : formatINR(b.pricePaise)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* FAQs */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <HelpCircle className="h-5 w-5 text-primary" /> Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {faqs.map((f, i) => (
              <div key={i} className="py-3 first:pt-0 last:pb-0">
                <h3 className="text-sm font-bold text-ink dark:text-white">{f.question}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Internal Links / Related Exams */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="mb-2 text-sm font-extrabold text-ink dark:text-white">Related Exams &amp; Resources</h2>
          <div className="flex flex-wrap gap-3 font-semibold text-primary">
            <Link href="/exams/ssc-je/civil" className="hover:underline">SSC JE Civil Online Preparation</Link>
            <Link href="/exams/rrb-je/mechanical" className="hover:underline">RRB JE Mechanical Courses</Link>
            <Link href="/exams/gate/ec" className="hover:underline">GATE EC Mock Test Series</Link>
            <Link href="/exams/gate/cs" className="hover:underline">GATE CS Practice Questions</Link>
            <Link href="/previous-papers" className="hover:underline">SSC JE Previous Year Papers</Link>
            <Link href="/exams" className="hover:underline">All Competitive Exams</Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
