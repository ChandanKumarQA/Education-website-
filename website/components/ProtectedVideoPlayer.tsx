'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  CheckCircle2,
  DownloadCloud,
  Loader2,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  getVideoOffline,
  removeVideoOffline,
  saveVideoOffline,
} from '@/lib/videoOfflineStore';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export interface QualityOption {
  index: number; // -1 = auto
  label: string;
  height: number;
}

export interface ProtectedVideoPlayerProps {
  lectureId: string;
  courseId?: string;
  title: string;
  teacherName?: string | null;
  playbackUrl: string;
  playbackType?: string | null;
  resumePositionSec?: number;
  durationSec?: number;
  watermark?: string | null;
  allowOfflineSave?: boolean;
  onVideoElement?: (el: HTMLVideoElement | null) => void;
  onPauseOrEnd?: () => void;
  onError?: (message: string) => void;
}

export default function ProtectedVideoPlayer({
  lectureId,
  courseId,
  title,
  teacherName,
  playbackUrl,
  playbackType,
  resumePositionSec = 0,
  durationSec,
  watermark,
  allowOfflineSave = true,
  onVideoElement,
  onPauseOrEnd,
  onError,
}: ProtectedVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const onVideoElementRef = useRef(onVideoElement);
  onVideoElementRef.current = onVideoElement;

  const [speed, setSpeed] = useState(1);
  const [selectedLevel, setSelectedLevel] = useState(-1); // -1 = Auto
  const [levels, setLevels] = useState<QualityOption[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [offlineBlobUrl, setOfflineBlobUrl] = useState<string | null>(null);
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  const [sourceMode, setSourceMode] = useState<'online' | 'offline'>('online');
  const [downloading, setDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  const isEmbed = playbackType === 'youtube' || playbackType === 'vimeo' || /youtube\.com|youtu\.be|vimeo\.com/i.test(playbackUrl);
  const isHls = useMemo(
    () => !isEmbed && (/\.m3u8(\?|$)/i.test(playbackUrl) || playbackType === 'hls'),
    [isEmbed, playbackUrl, playbackType],
  );

  // Forward video element ref for bookmarks & progress tracking
  useEffect(() => {
    onVideoElementRef.current?.(videoRef.current);
    return () => onVideoElementRef.current?.(null);
  }, [lectureId, playbackUrl, sourceMode]);

  // Check if video is already saved in app IndexedDB
  useEffect(() => {
    let active = true;
    let created: string | null = null;
    setDownloadMsg(null);
    setSourceMode('online');
    setOfflineBlobUrl(null);
    setIsSavedOffline(false);

    if (!isEmbed && !isHls && lectureId) {
      getVideoOffline(lectureId).then((rec) => {
        if (!active || !rec?.blob) return;
        setIsSavedOffline(true);
        created = URL.createObjectURL(rec.blob);
        setOfflineBlobUrl(created);
        // Play directly from offline copy if browser is offline
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setSourceMode('offline');
        }
      });
    }
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [lectureId, isEmbed, isHls]);

  // Attach hls.js or native video stream
  useEffect(() => {
    const el = videoRef.current;
    if (!el || isEmbed) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    setLevels([]);
    setSelectedLevel(-1);

    const activeSrc = sourceMode === 'offline' && offlineBlobUrl ? offlineBlobUrl : playbackUrl;

    if (isHls && sourceMode === 'online') {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
        });
        hlsRef.current = hls;
        hls.loadSource(activeSrc);
        hls.attachMedia(el);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          const seen = new Set<number>();
          const opts: QualityOption[] = [];
          hls.levels.forEach((lv, idx) => {
            const h = lv.height || 0;
            if (h > 0 && !seen.has(h)) {
              seen.add(h);
              opts.push({ index: idx, label: `${h}p`, height: h });
            }
          });
          opts.sort((a, b) => a.height - b.height);
          setLevels(opts);
          if (resumePositionSec > 2) {
            el.currentTime = resumePositionSec;
          }
          el.playbackRate = speed;
        });
        hls.on(Hls.Events.ERROR, (_ev, data) => {
          if (data.fatal) {
            onError?.('HLS stream error. Check stream URL or retry.');
          }
        });
      } else if (el.canPlayType('application/vnd.apple.mpegurl')) {
        el.src = activeSrc;
      } else {
        onError?.('HLS streaming is not supported in this browser.');
      }
    } else {
      el.src = activeSrc;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [playbackUrl, isEmbed, isHls, sourceMode, offlineBlobUrl, lectureId]);

  // Apply speed changes immediately
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed, lectureId, sourceMode]);

  function handleQualityChange(levelIndex: number) {
    setSelectedLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex; // -1 = Auto ABR
    }
    setSettingsOpen(false);
  }

  function showToast(msg: string) {
    setDownloadMsg(msg);
    setTimeout(() => setDownloadMsg(null), 3500);
  }

  async function handleSaveOffline() {
    if (!lectureId || isHls || isEmbed) return;
    setDownloading(true);
    setDownloadPct(0);
    setDownloadMsg(null);
    try {
      const res = await fetch(playbackUrl, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`Unable to cache video (${res.status}). External CDN may block CORS offline download.`);
      }
      const total = Number(res.headers.get('content-length') || 0);
      let blob: Blob;
      if (res.body && total > 0) {
        const reader = res.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.length;
            setDownloadPct(Math.min(99, Math.round((received / total) * 100)));
          }
        }
        blob = new Blob(chunks, { type: res.headers.get('content-type') || 'video/mp4' });
      } else {
        blob = await res.blob();
      }
      const saved = await saveVideoOffline(
        { lectureId, courseId, title, teacherName, durationSec },
        blob,
      );
      const url = URL.createObjectURL(blob);
      setOfflineBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setIsSavedOffline(true);
      setDownloadPct(100);
      showToast(`Saved offline in app (${Math.max(1, Math.round(saved.sizeBytes / (1024 * 1024)))} MB) — not in device Downloads.`);
    } catch (e: any) {
      showToast(e?.message || 'Offline save failed (CORS / network).');
    } finally {
      setDownloading(false);
    }
  }

  async function handleRemoveOffline() {
    await removeVideoOffline(lectureId);
    setSourceMode('online');
    setIsSavedOffline(false);
    setOfflineBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    showToast('Removed offline copy from app.');
  }

  if (isEmbed) {
    return (
      <div className="space-y-2">
        <iframe
          src={playbackUrl}
          title={title}
          className="aspect-video w-full bg-black"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
        <p className="bg-slate-900 px-3 py-1.5 text-[10.5px] text-slate-300">
          Speed (0.25x–2x) aur Quality (144p / 240p / 360p / 720p / 1080p) controls video player ke ⚙️ gear icon ke andar milenge.
        </p>
      </div>
    );
  }

  const currentQualityLabel =
    selectedLevel === -1
      ? (isHls ? 'Auto' : 'Original')
      : (levels.find((l) => l.index === selectedLevel)?.label || 'Auto');

  return (
    <div className="select-none" onContextMenu={(e) => e.preventDefault()}>
      <div className="relative bg-black">
        <video
          ref={videoRef}
          controls
          playsInline
          controlsList="nodownload"
          disablePictureInPicture={false}
          className="aspect-video w-full bg-black"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (!isHls && resumePositionSec > 2 && resumePositionSec < el.duration) {
              el.currentTime = resumePositionSec;
            }
            el.playbackRate = speed;
          }}
          onPause={onPauseOrEnd}
          onEnded={onPauseOrEnd}
          onError={() => {
            if (sourceMode === 'online' && offlineBlobUrl) {
              setSourceMode('offline');
            } else {
              onError?.('Video stream failed to load. Check URL or retry.');
            }
          }}
        />
        {watermark && (
          <span className="pointer-events-none absolute right-3 top-3 rounded bg-black/45 px-2 py-0.5 font-mono text-[10px] text-white/70">
            {watermark}
          </span>
        )}
        {sourceMode === 'offline' && (
          <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
            <ShieldCheck className="h-3 w-3" /> Playing Offline (In-App)
          </span>
        )}
      </div>

      {/* Custom Player Control Bar: Speed + Real HLS Quality Settings + In-App Offline Save */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white">
        <div className="flex flex-wrap items-center gap-2">
          {/* Speed Selector */}
          <div className="flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1">
            <span className="text-[10px] font-semibold text-slate-400">Speed</span>
            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              aria-label="Playback speed"
              className="bg-transparent text-xs font-bold text-white outline-none"
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s} className="bg-slate-900 text-white">
                  {s}x
                </option>
              ))}
            </select>
          </div>

          {/* Quality Settings Popup (Real HLS Levels or Honest MP4 label) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold hover:bg-slate-700"
            >
              <Settings className="h-3.5 w-3.5 text-cyan-300" /> {currentQualityLabel}
            </button>
            {settingsOpen && (
              <div className="absolute bottom-9 left-0 z-30 w-52 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-2xl">
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Video Quality
                </p>
                {isHls && levels.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleQualityChange(-1)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                        selectedLevel === -1 ? 'bg-primary font-bold text-white' : 'hover:bg-slate-800'
                      }`}
                    >
                      <span>Auto (Adaptive)</span>
                      {selectedLevel === -1 && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </button>
                    {levels.map((lv) => (
                      <button
                        key={lv.index}
                        type="button"
                        onClick={() => handleQualityChange(lv.index)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                          selectedLevel === lv.index ? 'bg-primary font-bold text-white' : 'hover:bg-slate-800'
                        }`}
                      >
                        <span>{lv.label}</span>
                        {selectedLevel === lv.index && <CheckCircle2 className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </>
                ) : (
                  <p className="px-2.5 py-1.5 text-[11px] leading-snug text-slate-300">
                    Single quality MP4 stream. Multi-resolution (180p / 240p / 360p / 720p / 1080p) ke liye HLS (`.m3u8`) URL upload karein.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* In-App Offline Save (IndexedDB — NOT OS Downloads folder) */}
        {allowOfflineSave && !isHls && (
          <div className="flex items-center gap-2">
            {isSavedOffline ? (
              <>
                <button
                  type="button"
                  onClick={() => setSourceMode((m) => (m === 'offline' ? 'online' : 'offline'))}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/25 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-600/35"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {sourceMode === 'offline' ? 'Offline Active' : 'Play Offline'}
                </button>
                <button
                  type="button"
                  onClick={handleRemoveOffline}
                  className="rounded-lg border border-slate-700 p-1 text-red-300 hover:bg-red-500/20"
                  title="Remove offline copy from app"
                  aria-label="Remove offline copy"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={downloading}
                onClick={handleSaveOffline}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white hover:bg-primary-dark disabled:opacity-60"
                title="Save strictly inside app storage (not device Downloads)"
              >
                {downloading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {downloadPct !== null ? `${downloadPct}%` : 'Saving…'}
                  </>
                ) : (
                  <>
                    <DownloadCloud className="h-3.5 w-3.5" /> Save Offline in App
                  </>
                )}
              </button>
            )}
          </div>
        )}
        {isHls && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
            <ShieldCheck className="h-3 w-3 text-emerald-400" /> Adaptive HLS Stream (In-App Only)
          </span>
        )}
      </div>

      {downloadMsg && (
        <div className="bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-emerald-300">
          {downloadMsg}
        </div>
      )}
    </div>
  );
}
