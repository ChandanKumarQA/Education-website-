'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  PlayCircle,
  UserCheck,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, formatDuration, formatINR, getAccessToken } from '@/services/api';

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const courseId = params?.id || '';

  const [course, setCourse] = useState<any>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [demoModal, setDemoModal] = useState<{ title: string; playbackUrl: string } | null>(null);
  const [demoErr, setDemoErr] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const res = await api<any>(`/public/courses/${courseId}`);
        setCourse(res);
        if (getAccessToken()) {
          const st = await authed<{ hasAccess: boolean }>(`/student/courses/${courseId}/access-status`).catch(() => ({ hasAccess: false }));
          setHasAccess(st.hasAccess);
        }
      } catch (e: any) {
        setErr(e?.message || 'Course not found');
      } finally {
        setLoading(false);
      }
    })();
  }, [courseId]);

  async function watchDemo(lecture: any) {
    setDemoErr(null);
    if (!lecture.isFreePreview && !hasAccess) {
      if (!getAccessToken()) {
        router.push(`/login?next=${encodeURIComponent(`/courses/${courseId}`)}`);
        return;
      }
      router.push(`/checkout?courseId=${courseId}`);
      return;
    }
    if (hasAccess) {
      router.push(`/learn/${courseId}`);
      return;
    }
    try {
      const res = await api<{ title: string; playbackUrl: string }>(`/public/lectures/${lecture.id}/demo-playback`);
      setDemoModal(res);
    } catch (e: any) {
      setDemoErr(e?.message || 'Demo playback unavailable.');
    }
  }

  function handleEnroll() {
    if (!getAccessToken()) {
      router.push(`/login?next=${encodeURIComponent(`/checkout?courseId=${courseId}`)}`);
      return;
    }
    router.push(`/checkout?courseId=${courseId}`);
  }

  const isEmbedVideo = (url: string) => /youtube\.com|youtu\.be|vimeo\.com/i.test(url);

  return (
    <AppShell>
      <div className="space-y-6 pb-12">
        <Link href="/courses" className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Courses
        </Link>

        {loading && <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}

        {err && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-danger">
            {err}
          </div>
        )}

        {!loading && course && (
          <>
            {/* Hero Banner */}
            <div className="rounded-2xl bg-gradient-to-r from-secondary via-secondary-light to-primary-dark p-6 text-white shadow-card sm:p-8">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {course.examName && (
                      <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold">
                        {course.examName}{course.branchCode ? ` · ${course.branchCode}` : ''}
                      </span>
                    )}
                    {hasAccess && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-3 py-0.5 text-[11px] font-bold text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" /> ENROLLED
                      </span>
                    )}
                    {course.demoLecturesCount > 0 && (
                      <span className="rounded-full bg-amber-400/25 px-3 py-0.5 text-[11px] font-bold text-amber-200">
                        {course.demoLecturesCount} Free Demo Video(s)
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl font-extrabold sm:text-3xl">{course.title}</h1>
                  {course.description && <p className="text-sm text-slate-200">{course.description}</p>}
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-200">
                    <span className="flex items-center gap-1.5"><UserCheck className="h-4 w-4" /> {course.teacherName || 'PrepArena Faculty'}</span>
                    <span className="flex items-center gap-1.5"><PlayCircle className="h-4 w-4" /> {course.totalLecturesCount || course.totalLectures} Lectures</span>
                    <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" /> {formatDuration(course.totalDurationSec)}</span>
                    <span>Validity: {course.validityDays || 365} days</span>
                  </div>
                </div>

                <div className="shrink-0 space-y-2.5 rounded-2xl bg-white/10 p-5 backdrop-blur-sm lg:w-72">
                  {course.thumbnailUrl && (
                    <img src={course.thumbnailUrl} alt={course.title} className="h-32 w-full rounded-xl object-cover" />
                  )}
                  <div>
                    <p className="text-xs text-slate-200">Course Fee</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black">
                        {course.pricePaise === 0 ? 'FREE' : formatINR(course.pricePaise)}
                      </span>
                      {course.originalPricePaise > course.pricePaise && (
                        <span className="text-xs text-slate-300 line-through">{formatINR(course.originalPricePaise)}</span>
                      )}
                    </div>
                  </div>
                  {hasAccess ? (
                    <Link
                      href={`/learn/${course.id}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-xs font-bold text-white"
                    >
                      Continue Learning <PlayCircle className="h-4 w-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEnroll}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-xs font-extrabold text-secondary hover:bg-indigo-50"
                    >
                      {course.pricePaise === 0 ? 'Enroll Free' : 'Enroll / Buy Course'} <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {demoErr && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                {demoErr}
              </div>
            )}

            {/* Teacher Info */}
            {course.teacherName && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="flex items-center gap-2 text-sm font-extrabold">
                  <UserCheck className="h-4 w-4 text-primary" /> Instructor
                </h2>
                <p className="mt-1.5 text-base font-bold text-ink dark:text-white">{course.teacherName}</p>
                {course.teacherQualification && (
                  <p className="text-xs font-semibold text-primary">{course.teacherQualification}</p>
                )}
                {course.teacherBio && <p className="mt-1 text-xs text-ink-muted">{course.teacherBio}</p>}
              </section>
            )}

            {/* Public Syllabus & Demo Videos */}
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <BookOpen className="h-5 w-5 text-primary" /> Course Syllabus &amp; Chapters
              </h2>
              {!course.sections?.length ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
                  Syllabus chapters will be published shortly.
                </div>
              ) : (
                <div className="space-y-3">
                  {course.sections.map((sec: any) => (
                    <div key={sec.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
                      <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/60">
                        <h3 className="text-sm font-bold">{sec.title}</h3>
                        {sec.description && <p className="text-[11px] text-ink-muted">{sec.description}</p>}
                      </div>
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {sec.lectures.length === 0 ? (
                          <li className="px-5 py-3 text-xs text-ink-muted">No published lectures in this section yet.</li>
                        ) : (
                          sec.lectures.map((l: any) => (
                            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                              <div className="flex items-center gap-2.5">
                                {l.isFreePreview || hasAccess ? (
                                  <PlayCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                                ) : (
                                  <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                                )}
                                <div>
                                  <p className="font-semibold text-ink dark:text-white">{l.title}</p>
                                  <p className="text-[11px] text-ink-muted">
                                    {formatDuration(l.durationSec)}{l.hasNotes ? ' · PDF Notes' : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {l.isFreePreview && (
                                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                    FREE DEMO
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => watchDemo(l)}
                                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                                    l.isFreePreview || hasAccess
                                      ? 'bg-primary text-white hover:bg-primary-dark'
                                      : 'border border-slate-300 text-ink-muted hover:border-primary hover:text-primary'
                                  }`}
                                >
                                  {l.isFreePreview ? 'Watch Demo' : hasAccess ? 'Play' : 'Login to Unlock'}
                                </button>
                              </div>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* Public Free Demo Video Player Modal */}
        {demoModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-slate-900 text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <p className="truncate text-sm font-bold">Free Demo: {demoModal.title}</p>
                <button
                  type="button"
                  onClick={() => setDemoModal(null)}
                  className="rounded-lg p-1 hover:bg-white/10"
                  aria-label="Close demo video"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="aspect-video bg-black">
                {isEmbedVideo(demoModal.playbackUrl) ? (
                  <iframe
                    src={demoModal.playbackUrl}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    title={demoModal.title}
                  />
                ) : (
                  <video src={demoModal.playbackUrl} controls autoPlay className="h-full w-full" />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
