'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, getAccessToken } from '@/services/api';

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function StudentCoursePlayerPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = params?.courseId || '';
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [curriculum, setCurriculum] = useState<any>(null);
  const [playback, setPlayback] = useState<any>(null);
  const [speed, setSpeed] = useState<number>(1);
  const [quality, setQuality] = useState<string>('auto');
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadCurriculum() {
    setLoading(true);
    try {
      const res = await api<any>(`/learn/courses/${courseId}/curriculum`, {
        token: getAccessToken(),
      });
      setCurriculum(res);
      const firstUnlocked = res.sections
        ?.flatMap((s: any) => s.lectures || [])
        .find((l: any) => !l.locked);
      if (firstUnlocked) {
        await openLecture(firstUnlocked.id);
      }
    } catch (e: any) {
      setPlayerError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function openLecture(lectureId: string) {
    setPlayerError(null);
    try {
      const pb = await api<any>(`/learn/lectures/${lectureId}/playback`, {
        token: getAccessToken(),
      });
      setPlayback(pb);
    } catch (e: any) {
      setPlayback(null);
      setPlayerError(e.message);
    }
  }

  useEffect(() => {
    if (courseId) loadCurriculum();
  }, [courseId]);

  // Apply playback speed & resume position
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = speed;
  }, [speed, playback?.lectureId]);

  // Auto-save watch progress every 10s
  useEffect(() => {
    if (!playback?.lectureId || !getAccessToken()) return;
    const t = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.paused || !v.duration) return;
      authed(`/learn/lectures/${playback.lectureId}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ positionSec: Math.floor(v.currentTime), durationSec: Math.floor(v.duration) }),
      }).catch(() => null);
    }, 10_000);
    return () => clearInterval(t);
  }, [playback?.lectureId]);

  async function saveNow() {
    const v = videoRef.current;
    if (!v || !playback?.lectureId || !getAccessToken() || !v.duration) return;
    await authed(`/learn/lectures/${playback.lectureId}/progress`, {
      method: 'PUT',
      body: JSON.stringify({ positionSec: Math.floor(v.currentTime), durationSec: Math.floor(v.duration) }),
    }).catch(() => null);
  }

  async function addBookmark() {
    if (!playback?.lectureId || !getAccessToken()) return;
    const ts = Math.floor(videoRef.current?.currentTime || 0);
    const bm = await authed<any>(`/learn/lectures/${playback.lectureId}/bookmarks`, {
      method: 'POST',
      body: JSON.stringify({ timestampSec: ts, label: bookmarkLabel.trim() || `Note at ${fmtTime(ts)}` }),
    });
    setPlayback((p: any) => ({ ...p, bookmarks: [...(p.bookmarks || []), bm] }));
    setBookmarkLabel('');
  }

  async function removeBookmark(id: string) {
    if (!playback?.lectureId) return;
    await authed(`/learn/lectures/${playback.lectureId}/bookmarks/${id}`, { method: 'DELETE' });
    setPlayback((p: any) => ({ ...p, bookmarks: (p.bookmarks || []).filter((b: any) => b.id !== id) }));
  }

  return (
    <AppShell>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Player Column */}
        <div className="space-y-4 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-black shadow-card dark:border-slate-800">
            {loading ? (
              <div className="flex aspect-video items-center justify-center text-sm text-slate-400">
                Loading course player...
              </div>
            ) : playerError ? (
              <div className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center text-white">
                <AlertTriangle className="h-10 w-10 text-amber-400" />
                <p className="text-sm font-semibold">{playerError}</p>
                <Link href="/pass" className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">
                  Unlock with PrepArena Pass
                </Link>
              </div>
            ) : !playback || !playback.playbackUrl ? (
              <div className="flex aspect-video items-center justify-center p-6 text-center text-sm text-slate-300">
                {playback ? 'Video is still processing or has no attached media yet.' : 'Select a lecture from the curriculum.'}
              </div>
            ) : playback.playbackType === 'youtube' || playback.playbackType === 'vimeo' ? (
              <iframe
                src={playback.playbackUrl}
                title={playback.title}
                className="aspect-video w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <div className="relative">
                <video
                  ref={videoRef}
                  key={playback.playbackUrl}
                  src={playback.playbackUrl}
                  controls
                  controlsList={playback.allowDownload ? undefined : 'nodownload'}
                  className="aspect-video w-full bg-black"
                  onLoadedMetadata={(e) => {
                    const el = e.currentTarget;
                    if (playback.resumePositionSec > 2 && playback.resumePositionSec < el.duration) {
                      el.currentTime = playback.resumePositionSec;
                    }
                    el.playbackRate = speed;
                  }}
                  onPause={saveNow}
                  onEnded={saveNow}
                  onError={() => setPlayerError('Video stream failed to load. Check URL or retry.')}
                />
                {playback.watermark && (
                  <span className="pointer-events-none absolute right-3 top-3 rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white/60">
                    {playback.watermark}
                  </span>
                )}
              </div>
            )}
          </div>

          {playback && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-lg font-extrabold">{playback.title}</h1>
                  <p className="text-xs text-ink-muted">{playback.teacherName || 'PrepArena Faculty'}</p>
                  {playback.description && <p className="mt-2 text-sm text-ink-muted dark:text-slate-300">{playback.description}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    aria-label="Playback speed"
                    className="rounded-lg border px-2 py-1 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                  >
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => <option key={s} value={s}>{s}x</option>)}
                  </select>
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value)}
                    aria-label="Quality"
                    className="rounded-lg border px-2 py-1 text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="auto">Auto Quality</option>
                    <option value="1080p">1080p</option>
                    <option value="720p">720p</option>
                    <option value="480p">480p</option>
                  </select>
                  {playback.allowDownload && playback.attachmentPdfUrl && (
                    <a href={playback.attachmentPdfUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1 text-xs font-bold text-white">
                      <Download className="h-3.5 w-3.5" /> Notes PDF
                    </a>
                  )}
                </div>
              </div>

              <div className="flex justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  disabled={!playback.prevLectureId}
                  onClick={() => playback.prevLectureId && openLecture(playback.prevLectureId)}
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-40 dark:border-slate-700"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  type="button"
                  disabled={!playback.nextLectureId}
                  onClick={() => playback.nextLectureId && openLecture(playback.nextLectureId)}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Timestamped Bookmarks */}
              {getAccessToken() && (
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="flex items-center gap-1.5 text-xs font-bold"><Bookmark className="h-3.5 w-3.5 text-primary" /> Timestamped Bookmarks</p>
                  <div className="flex gap-2">
                    <input value={bookmarkLabel} onChange={(e) => setBookmarkLabel(e.target.value)} placeholder="Bookmark label at current time" className="flex-1 rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
                    <button type="button" onClick={addBookmark} className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-bold text-white dark:bg-primary">Save</button>
                  </div>
                  <div className="space-y-1 text-xs">
                    {(playback.bookmarks || []).map((bm: any) => (
                      <div key={bm.id} className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => { if (videoRef.current) videoRef.current.currentTime = bm.timestampSec; }}
                          className="font-semibold text-primary hover:underline"
                        >
                          [{fmtTime(bm.timestampSec)}] {bm.label}
                        </button>
                        <button type="button" onClick={() => removeBookmark(bm.id)} className="text-danger">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Curriculum Sidebar */}
        <aside className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 h-fit">
          <h2 className="text-sm font-extrabold">{curriculum?.course?.title || 'Course Curriculum'}</h2>
          {(curriculum?.sections || []).length === 0 ? (
            <p className="text-xs text-ink-muted">No published lectures yet.</p>
          ) : (
            (curriculum?.sections || []).map((sec: any) => (
              <div key={sec.id} className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{sec.title}</p>
                {(sec.lectures || []).map((l: any) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => openLecture(l.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                      playback?.lectureId === l.id
                        ? 'border-primary bg-primary-light/60 font-bold dark:bg-primary/20'
                        : 'border-slate-100 hover:border-primary/40 dark:border-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {l.locked ? (
                        <Lock className="h-4 w-4 shrink-0 text-warning" />
                      ) : l.completed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <PlayCircle className="h-4 w-4 shrink-0 text-primary" />
                      )}
                      <span className="truncate">{l.title}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-ink-muted">
                      {l.durationSec ? fmtTime(l.durationSec) : ''}
                    </span>
                  </button>
                ))}
              </div>
            ))
          )}
        </aside>
      </div>
    </AppShell>
  );
}
