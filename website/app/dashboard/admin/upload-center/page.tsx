'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FileSpreadsheet,
  Film,
  FolderTree,
  Globe,
  HelpCircle,
  Layers,
  Library,
  Newspaper,
  RefreshCw,
  Search,
  Settings,
  Upload,
  Users,
  Video,
} from 'lucide-react';
import { authed, getStoredUser } from '@/services/api';

interface UploadSummary {
  testSeries: number;
  tests: number;
  courses: number;
  recordedLectures: number;
  videoAssets: number;
  liveClasses: number;
  studyNotes: number;
  books: number;
  currentAffairs: number;
  jobs: number;
  questions: number;
}

export default function UploadCenterPage() {
  const [summary, setSummary] = useState<UploadSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [isTeacher, setIsTeacher] = useState(false);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const data = await authed<UploadSummary>('/admin/v2/upload-summary');
      setSummary(data);
    } catch (e: any) {
      setErr(e.message || 'Unable to load upload counts');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setIsTeacher(getStoredUser()?.role === 'teacher');
    load();
  }, []);

  const studios = [
    {
      title: 'Batches & Courses',
      desc: 'Create or edit courses/batches with cover image, price, % offer, free toggle, and validity.',
      href: '/dashboard/admin/courses',
      cta: 'Upload Batch / Course',
      icon: BookOpen,
      accent: 'bg-blue-50 text-blue-700 border-blue-200',
      stat: summary ? `${summary.courses} Courses` : '—',
    },
    {
      title: 'Test Series & Mock Tests',
      desc: 'Create test series, map to exams & branches, add MCQ / MSQ / NAT questions manually or bulk upload CSV / Excel.',
      href: '/dashboard/admin/cms-test-series',
      cta: 'Upload Test Series',
      icon: FileSpreadsheet,
      accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      stat: summary ? `${summary.testSeries} Series · ${summary.tests} Tests` : '—',
    },
    {
      title: 'Recorded Lectures & Videos',
      desc: 'Create courses, sections & lectures. Upload MP4 videos or link external streams with processing status & access control.',
      href: '/dashboard/admin/cms-videos',
      cta: 'Upload Video Lecture',
      icon: Film,
      accent: 'bg-purple-50 text-purple-700 border-purple-200',
      stat: summary ? `${summary.courses} Courses · ${summary.recordedLectures} Lectures` : '—',
    },
    {
      title: 'Live Classes & Replays',
      desc: 'Schedule live classes with course/teacher, set LiveKit/YouTube/Zoom links, go live, and attach replay recording URLs.',
      href: '/dashboard/admin/cms-live-classes',
      cta: 'Schedule Live Class',
      icon: Video,
      accent: 'bg-rose-50 text-rose-700 border-rose-200',
      stat: summary ? `${summary.liveClasses} Classes` : '—',
    },
    {
      title: 'Current Affairs',
      desc: 'Publish daily & monthly current affairs in English/Hindi by category (Economy, Science, Polity, Sports, Schemes) with tags & corrections.',
      href: '/dashboard/admin/cms-current-affairs',
      cta: 'Upload Current Affairs',
      icon: Newspaper,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      stat: summary ? `${summary.currentAffairs} Articles` : '—',
    },
    {
      title: 'Study Notes (PDF / Word)',
      desc: 'Upload PDF/Word study notes, formula sheets, and revision capsules with cover image and free/pass access.',
      href: '/dashboard/admin/study-notes',
      cta: 'Upload Study Notes',
      icon: BookOpen,
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
      stat: summary ? `${summary.studyNotes} Notes` : '—',
    },
    {
      title: 'E-Books & Digital Books',
      desc: 'Upload In-App PDF E-Books with cover image, GATE/Railway category, price/% offer, and offline app save.',
      href: '/dashboard/admin/books',
      cta: 'Upload E-Books',
      icon: Library,
      accent: 'bg-teal-50 text-teal-700 border-teal-200',
      stat: summary ? `${summary.books} Books` : '—',
    },
    ...(!isTeacher
      ? [
          {
            title: 'Government Job Updates',
            desc: 'Post latest vacancy notifications, eligibility, apply start/end dates, exam links, and official application URLs.',
            href: '/dashboard/admin/cms-jobs',
            cta: 'Post Job Update',
            icon: Globe,
            accent: 'bg-sky-50 text-sky-700 border-sky-200',
            stat: summary ? `${summary.jobs} Notifications` : '—',
          },
        ]
      : []),
    {
      title: 'Question Bank (Bulk CSV)',
      desc: 'Import reusable bilingual questions in bulk via CSV, approve/reject reviewer queue, and attach to any test.',
      href: '/dashboard/admin/cms-practice',
      cta: 'Open Practice CMS',
      icon: HelpCircle,
      accent: 'bg-cyan-50 text-cyan-700 border-cyan-200',
      stat: summary ? `${summary.questions} Questions` : '—',
    },
  ];

  const manageLinks = [
    { label: 'Exam Management', desc: 'Categories, exams & branches', href: '/dashboard/admin/exam-management', icon: FolderTree },
    { label: 'Engineering CMS', desc: 'Subjects, syllabus & bundles', href: '/dashboard/admin/cms-engineering', icon: Layers },
    { label: 'Course Access & Validity', desc: '365-day rolling access & extensions', href: '/dashboard/admin/course-access', icon: ClipboardList },
    { label: 'Students & Teachers', desc: 'Accounts & instructor roster', href: '/dashboard/admin/teachers', icon: Users },
    { label: 'Public Visibility', desc: 'Homepage sections & featured items', href: '/dashboard/admin/public-visibility', icon: BookOpen },
    { label: 'SEO Settings', desc: 'Meta titles, sitemap & analytics', href: '/dashboard/admin/seo', icon: Search },
    { label: 'Pass Management', desc: 'Plans, coupons & subscriptions', href: '/dashboard/admin/pass-management', icon: Settings },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
            <Upload className="h-3.5 w-3.5" /> Unified Content Upload Hub
          </div>
          <h2 className="mt-1.5 text-2xl font-extrabold">Upload Center</h2>
          <p className="text-xs text-ink-muted">
            Har content type ke liye alag dedicated upload studio — ek hi jagah se sab publish karein.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Counts
        </button>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {studios.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.href}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-primary/40 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${s.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {s.stat}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-extrabold">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{s.desc}</p>
              </div>

              <Link
                href={s.href}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary/90"
              >
                <Upload className="h-3.5 w-3.5" /> {s.cta} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          );
        })}
      </section>

      {!isTeacher && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-extrabold">Manage Structure, Access & Settings</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Upload se alag management tools — students, exams, validity rules, SEO aur homepage visibility.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {manageLinks.map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-primary/40 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{m.label}</p>
                    <p className="truncate text-[10px] text-ink-muted">{m.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
