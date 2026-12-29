'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Lock,
  Video,
  PlayCircle,
  FileText,
  ClipboardCheck,
  BookOpen,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { listCourses, authed, token, Course } from '@/services/api';

type Tab = 'overview' | 'live' | 'videos' | 'materials' | 'tests';

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const courseId = params?.id || '';

  const [course, setCourse] = useState<Course | null>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [liveClasses, setLiveClasses] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const all = await listCourses();
        const found = all.find((c) => c.id === courseId) || null;
        setCourse(found);

        if (token() && found) {
          const status = await authed<{ hasAccess: boolean }>(`/student/courses/${courseId}/access-status`).catch(() => ({ hasAccess: false }));
          setHasAccess(status.hasAccess);
          if (status.hasAccess) {
            const [lc, vids] = await Promise.all([
              authed<any[]>(`/student/courses/${courseId}/live-classes`).catch(() => []),
              authed<any[]>(`/student/courses/${courseId}/videos`).catch(() => []),
            ]);
            setLiveClasses(lc);
            setVideos(vids);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [courseId]);

  if (loading) {
    return <div className="p-12 text-center text-sm text-ink-muted">Loading course...</div>;
  }

  if (!course) {
    return (
      <div className="p-12 text-center">
        <p className="text-base font-bold text-ink">Course not found</p>
        <Link href="/courses" className="mt-3 inline-block text-sm font-semibold text-primary">
          Back to Courses
        </Link>
      </div>
    );
  }

  const priceRupees = Math.round(course.pricePaise / 100);

  const lockedNotice = (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <Lock className="h-6 w-6" />
      </div>
      <h3 className="text-base font-bold text-ink">Content Locked</h3>
      <p className="mx-auto max-w-md text-xs text-ink-muted">
        This content is available only to enrolled students. Please purchase the course to access it.
      </p>
      <Link
        href={`/checkout?courseId=${course.id}`}
        className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white hover:bg-primary-dark"
      >
        Buy Now {course.pricePaise > 0 ? `(₹${priceRupees.toLocaleString('en-IN')})` : '(Free)'}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface pb-16">
      {/* Course Banner */}
      <div className="bg-gradient-to-r from-secondary via-secondary-light to-primary-dark px-6 py-10 text-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
              {hasAccess ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> ENROLLED
                </>
              ) : (
                'COURSE DETAILS'
              )}
            </span>
            <h1 className="text-2xl font-extrabold sm:text-3xl">{course.title}</h1>
            {course.description && <p className="text-sm text-slate-200">{course.description}</p>}
          </div>

          <div className="shrink-0 rounded-2xl bg-white/10 p-5 backdrop-blur-sm">
            <p className="text-xs text-slate-200">Course Fee</p>
            <p className="text-2xl font-extrabold">
              {course.pricePaise === 0 ? 'Free' : `₹${priceRupees.toLocaleString('en-IN')}`}
            </p>
            <Link
              href={`/learn/${course.id}`}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-white hover:bg-accent-dark"
            >
              Open Video Player <PlayCircle className="h-4 w-4" />
            </Link>
            {!hasAccess && (
              <Link
                href={`/checkout?courseId=${course.id}`}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-secondary hover:bg-primary-light"
              >
                Buy Now <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'overview', label: 'Overview', icon: BookOpen },
            { id: 'live', label: 'Live Classes', icon: Video },
            { id: 'videos', label: 'Recorded Lectures', icon: PlayCircle },
            { id: 'materials', label: 'Study Materials', icon: FileText },
            { id: 'tests', label: 'Test Series', icon: ClipboardCheck },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as Tab)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {tab === 'overview' && (
            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card space-y-3">
              <h2 className="text-lg font-bold text-ink">About This Course</h2>
              <p className="text-sm leading-relaxed text-ink-muted">
                {course.description || 'Structured course with live classes, recorded lectures, study materials, and test series.'}
              </p>
            </div>
          )}

          {tab === 'live' &&
            (!hasAccess ? (
              lockedNotice
            ) : liveClasses.length === 0 ? (
              <div className="rounded-2xl bg-white p-8 text-center text-xs text-ink-muted shadow-card">
                No live classes scheduled for this course yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {liveClasses.map((lc) => (
                  <div key={lc.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
                    <span className="rounded-lg bg-primary-light px-2.5 py-0.5 text-[11px] font-semibold text-primary-dark">
                      {lc.batchName}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-ink">{lc.title}</h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      {lc.teacherName} • {new Date(lc.startsAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                ))}
              </div>
            ))}

          {tab === 'videos' &&
            (!hasAccess ? (
              lockedNotice
            ) : videos.length === 0 ? (
              <div className="rounded-2xl bg-white p-8 text-center text-xs text-ink-muted shadow-card">
                No recorded lectures uploaded for this course yet.
              </div>
            ) : (
              <div className="space-y-3">
                {videos.map((v) => (
                  <div key={v.id} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
                    <div className="flex items-center gap-3">
                      <PlayCircle className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm font-bold text-ink">{v.title}</p>
                        <p className="text-xs text-ink-muted">{v.subjectName || 'Course Lecture'} • {v.chapterTitle || 'Chapter'}</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-primary">Watch</span>
                  </div>
                ))}
              </div>
            ))}

          {(tab === 'materials' || tab === 'tests') && (!hasAccess ? lockedNotice : (
            <div className="rounded-2xl bg-white p-8 text-center text-xs text-ink-muted shadow-card">
              Course-specific {tab === 'materials' ? 'study materials' : 'test series'} will appear here.
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
