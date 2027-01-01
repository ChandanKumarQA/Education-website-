'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ClipboardCheck,
  CloudUpload,
  ExternalLink,
  FileText,
  Film,
  ImagePlus,
  Loader2,
  Newspaper,
  Plus,
  Radio,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import BatchPricingFields from '@/components/admin/BatchPricingFields';
import {
  API_BASE,
  authed,
  computeDiscountPercent,
  formatDateIST,
  formatDateTimeUserTZ,
  formatINR,
  resolveMediaUrl,
  uploadAdminImage,
} from '@/services/api';

export type BatchContentTab = 'videos' | 'live' | 'tests' | 'notes' | 'ca';

const CA_CATEGORIES = [
  'national',
  'international',
  'economy',
  'science',
  'polity',
  'schemes',
  'sports',
  'awards',
  'defence',
  'environment',
  'other',
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function resolveDocHref(url?: string | null) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/api/v1/')) return `${API_BASE.replace(/\/api\/v1$/, '')}${url}`;
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

export interface BatchContentManagerProps {
  open: boolean;
  courseId: string;
  courseTitle: string;
  batchId?: string;
  thumbnailUrl?: string;
  teachers?: any[];
  initialTab?: BatchContentTab;
  onClose: () => void;
}

export default function BatchContentManager({
  open,
  courseId,
  courseTitle,
  batchId,
  thumbnailUrl,
  teachers = [],
  initialTab = 'videos',
  onClose,
}: BatchContentManagerProps) {
  const [tab, setTab] = useState<BatchContentTab>(initialTab);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Videos
  const [tree, setTree] = useState<any[]>([]);
  const [sectionTitle, setSectionTitle] = useState('');
  const [lecForm, setLecForm] = useState({
    sectionId: '',
    title: '',
    description: '',
    teacherId: '',
    accessType: 'free',
    status: 'published',
    externalUrl: '',
  });
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState(0);

  // Live
  const [liveItems, setLiveItems] = useState<any[]>([]);
  const [liveForm, setLiveForm] = useState({
    title: '',
    provider: 'youtube',
    meetingReference: '',
    recordingUrlKey: '',
    startsAt: '',
    endsAt: '',
    teacherId: '',
    accessType: 'free',
    status: 'scheduled',
    description: '',
  });

  // Test Series & Tests
  const [seriesList, setSeriesList] = useState<any[]>([]);
  const [selectedSeriesId, setSelectedSeriesId] = useState('');
  const [seriesTests, setSeriesTests] = useState<any[]>([]);
  const [seriesForm, setSeriesForm] = useState({
    title: '',
    description: '',
    accessType: 'FREE',
    defaultTotalMarks: '100',
    defaultNegativeMarks: '0.25',
    originalPriceRupees: '',
    priceRupees: '0',
    validityLabel: 'Till Exam',
    validityDays: '365',
    thumbnailUrl: '',
    status: 'published',
  });
  const [testForm, setTestForm] = useState({
    title: '',
    durationMin: '60',
    totalMarks: '100',
    marksPerQuestion: '1',
    negativeMarks: '0.25',
    accessType: 'free',
    status: 'published',
  });

  // Study Notes
  const [notes, setNotes] = useState<any[]>([]);
  const [uploadingNote, setUploadingNote] = useState(false);
  const [uploadingNoteImg, setUploadingNoteImg] = useState(false);
  const [noteForm, setNoteForm] = useState({
    title: '',
    noteType: 'notes',
    summary: '',
    body: '',
    pdfUrl: '',
    thumbnailUrl: '',
    accessType: 'free',
  });

  // Current Affairs
  const [caItems, setCaItems] = useState<any[]>([]);
  const [caForm, setCaForm] = useState({
    title: '',
    category: 'national',
    language: 'en',
    publishedOn: new Date().toISOString().slice(0, 10),
    summary: '',
    body: '',
    accessType: 'free',
    thumbnailUrl: '',
    originalPriceRupees: '',
    priceRupees: '0',
    validityLabel: 'Till Exam',
    validityDays: '365',
    status: 'published',
  });

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  async function loadAll() {
    if (!courseId) return;
    setErr(null);
    try {
      const [t, lc, ts, sn, ca] = await Promise.all([
        authed<any[]>(`/admin/cms/courses/${courseId}/tree`).catch(() => []),
        authed<any[]>(`/admin/v2/live-classes?courseId=${encodeURIComponent(courseId)}`).catch(() => []),
        authed<any[]>(`/admin/cms/test-series?courseId=${encodeURIComponent(courseId)}`).catch(() => []),
        authed<any[]>(`/admin/v2/notes?courseId=${encodeURIComponent(courseId)}`).catch(() => []),
        authed<any[]>(`/admin/v2/current-affairs?courseId=${encodeURIComponent(courseId)}`).catch(() => []),
      ]);
      setTree(Array.isArray(t) ? t : []);
      if (Array.isArray(t) && t[0]) {
        setLecForm((prev) => (prev.sectionId ? prev : { ...prev, sectionId: t[0].id }));
      }
      setLiveItems(Array.isArray(lc) ? lc : []);
      setSeriesList(Array.isArray(ts) ? ts : []);
      if (Array.isArray(ts) && ts[0]) {
        const keep = ts.find((x) => x.id === selectedSeriesId)?.id || ts[0].id;
        setSelectedSeriesId(keep);
        const tests = await authed<any[]>(`/admin/cms/test-series/${keep}/tests`).catch(() => []);
        setSeriesTests(Array.isArray(tests) ? tests : []);
      } else {
        setSeriesTests([]);
      }
      setNotes(Array.isArray(sn) ? sn : []);
      setCaItems(Array.isArray(ca) ? ca : []);
    } catch (e: any) {
      setErr(e?.message || 'Failed to load batch content');
    }
  }

  async function loadSeriesTests(seriesId: string) {
    if (!seriesId) {
      setSeriesTests([]);
      return;
    }
    const rows = await authed<any[]>(`/admin/cms/test-series/${seriesId}/tests`).catch(() => []);
    setSeriesTests(Array.isArray(rows) ? rows : []);
    const s = seriesList.find((x) => x.id === seriesId);
    if (s) {
      setTestForm((prev) => ({
        ...prev,
        totalMarks: s.defaultTotalMarks != null ? String(s.defaultTotalMarks) : prev.totalMarks,
        negativeMarks: s.defaultNegativeMarks != null ? String(s.defaultNegativeMarks) : prev.negativeMarks,
      }));
    }
  }

  useEffect(() => {
    if (open && courseId) {
      setTab(initialTab);
      loadAll();
    }
  }, [open, courseId, initialTab]);

  if (!open) return null;

  // --- Videos handlers ---
  async function handleAddSection(e: React.FormEvent) {
    e.preventDefault();
    if (!sectionTitle.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const created = await authed<any>(`/admin/cms/courses/${courseId}/sections`, {
        method: 'POST',
        body: JSON.stringify({ title: sectionTitle.trim(), sortOrder: tree.length }),
      });
      setSectionTitle('');
      if (created?.id) setLecForm((p) => ({ ...p, sectionId: created.id }));
      notify('Section added!');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to add section');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddLecture(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      let targetSectionId = lecForm.sectionId;
      if (!targetSectionId) {
        const autoSec = await authed<any>(`/admin/cms/courses/${courseId}/sections`, {
          method: 'POST',
          body: JSON.stringify({ title: 'Module 1: Recorded & Demo Videos', sortOrder: 0 }),
        });
        targetSectionId = autoSec.id;
      }
      const lec = await authed<any>(`/admin/cms/sections/${targetSectionId}/lectures`, {
        method: 'POST',
        body: JSON.stringify({
          title: lecForm.title.trim(),
          description: lecForm.description.trim() || undefined,
          teacherId: lecForm.teacherId || undefined,
          accessType: lecForm.accessType,
          status: lecForm.status,
        }),
      });
      if (lecForm.externalUrl.trim()) {
        await authed('/admin/cms/videos/external', {
          method: 'POST',
          body: JSON.stringify({
            title: lecForm.title.trim(),
            url: lecForm.externalUrl.trim(),
            lectureId: lec.id,
          }),
        });
      } else if (videoFile) {
        setUploadPct(0);
        const init = await authed<any>('/admin/cms/videos/init-upload', {
          method: 'POST',
          body: JSON.stringify({
            title: lecForm.title.trim(),
            filename: videoFile.name,
            mimeType: videoFile.type || 'video/mp4',
            fileSizeBytes: videoFile.size,
            lectureId: lec.id,
          }),
        });
        await authed(`/admin/cms/videos/${init.assetId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'uploading', uploadProgress: 1 }),
        });
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open(init.method || 'PUT', init.uploadUrl);
          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable) setUploadPct(Math.round((evt.loaded / evt.total) * 100));
          };
          xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
          xhr.onerror = () => reject(new Error('Network error during video upload'));
          xhr.send(init.method === 'POST' ? (() => { const fd = new FormData(); fd.append('file', videoFile); return fd; })() : videoFile);
        });
        await authed(`/admin/cms/videos/${init.assetId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'processing', uploadProgress: 100, processingProgress: 10 }),
        });
        setUploadPct(100);
      }
      setLecForm((p) => ({ ...p, sectionId: targetSectionId, title: '', description: '', externalUrl: '' }));
      setVideoFile(null);
      notify(lecForm.accessType === 'free' ? 'Demo lecture added!' : 'Recorded video added!');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to add video lecture');
    } finally {
      setBusy(false);
    }
  }

  // --- Live handlers ---
  async function handleAddLive(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await authed('/admin/v2/live-classes', {
        method: 'POST',
        body: JSON.stringify({
          title: liveForm.title.trim(),
          courseId,
          batchId: batchId || undefined,
          teacherId: liveForm.teacherId || undefined,
          provider: liveForm.provider,
          meetingReference: liveForm.meetingReference.trim() || undefined,
          recordingUrlKey: liveForm.recordingUrlKey.trim() || undefined,
          startsAt: liveForm.startsAt,
          endsAt: liveForm.endsAt || undefined,
          accessType: liveForm.accessType,
          status: liveForm.status,
          description: liveForm.description.trim() || undefined,
        }),
      });
      setLiveForm({
        ...liveForm,
        title: '',
        meetingReference: '',
        recordingUrlKey: '',
        startsAt: '',
        endsAt: '',
        description: '',
      });
      notify('Live class scheduled!');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to schedule live class');
    } finally {
      setBusy(false);
    }
  }

  // --- Test Series & Tests handlers ---
  async function handleAddSeries(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const created = await authed<any>('/admin/cms/test-series', {
        method: 'POST',
        body: JSON.stringify({
          title: seriesForm.title.trim(),
          description: seriesForm.description.trim(),
          courseId,
          accessType: seriesForm.accessType,
          defaultTotalMarks: seriesForm.defaultTotalMarks !== '' ? Number(seriesForm.defaultTotalMarks) : undefined,
          defaultNegativeMarks: seriesForm.defaultNegativeMarks !== '' ? Number(seriesForm.defaultNegativeMarks) : undefined,
          originalPricePaise: Math.max(0, Math.round(Number(seriesForm.originalPriceRupees || 0) * 100)),
          discountPricePaise: seriesForm.accessType === 'FREE' ? 0 : Math.max(0, Math.round(Number(seriesForm.priceRupees || 0) * 100)),
          validityLabel: seriesForm.validityLabel.trim() || undefined,
          validityDays: Number(seriesForm.validityDays || 365),
          thumbnailUrl: seriesForm.thumbnailUrl.trim() || undefined,
          status: seriesForm.status,
        }),
      });
      setSeriesForm({
        ...seriesForm,
        title: '',
        description: '',
        originalPriceRupees: '',
        priceRupees: '0',
        thumbnailUrl: '',
      });
      notify('Test series created for this batch!');
      await loadAll();
      if (created?.id) {
        setSelectedSeriesId(created.id);
        setTestForm((prev) => ({
          ...prev,
          totalMarks: seriesForm.defaultTotalMarks || '100',
          negativeMarks: seriesForm.defaultNegativeMarks || '0.25',
        }));
        await loadSeriesTests(created.id);
      }
    } catch (e: any) {
      setErr(e?.message || 'Failed to create test series');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddTest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSeriesId) {
      setErr('Create or select a Test Series first.');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await authed(`/admin/cms/test-series/${selectedSeriesId}/tests`, {
        method: 'POST',
        body: JSON.stringify({
          title: testForm.title.trim(),
          courseId,
          durationMin: Number(testForm.durationMin || 60),
          totalMarks: testForm.totalMarks !== '' ? Number(testForm.totalMarks) : undefined,
          marksPerQuestion: Number(testForm.marksPerQuestion || 1),
          negativeMarks: testForm.negativeMarks !== '' ? Number(testForm.negativeMarks) : 0,
          accessType: testForm.accessType,
          status: testForm.status,
        }),
      });
      setTestForm((p) => ({ ...p, title: '' }));
      notify(testForm.accessType === 'free' ? 'Free test added!' : 'Test added!');
      await loadSeriesTests(selectedSeriesId);
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to create test');
    } finally {
      setBusy(false);
    }
  }

  // --- Notes handlers ---
  async function handleNoteUpload(file: File | undefined) {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.doc') && !lower.endsWith('.docx')) {
      setErr('Only PDF (.pdf) and Word (.doc, .docx) files are allowed.');
      return;
    }
    setUploadingNote(true);
    setErr(null);
    try {
      const base64Data = await fileToBase64(file);
      const res = await authed<any>('/admin/v2/documents/upload', {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, mimeType: file.type, base64Data }),
      });
      setNoteForm((p) => ({
        ...p,
        pdfUrl: res.relativePath || res.url,
        title: p.title || file.name.replace(/\.(pdf|docx?)$/i, '').replace(/[_-]+/g, ' '),
      }));
      notify(`Uploaded ${res.filename}!`);
    } catch (e: any) {
      setErr(e?.message || 'File upload failed');
    } finally {
      setUploadingNote(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await authed('/admin/v2/notes', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          title: noteForm.title.trim(),
          noteType: noteForm.noteType,
          summary: noteForm.summary.trim() || undefined,
          body: noteForm.body.trim(),
          pdfUrl: noteForm.pdfUrl.trim() || undefined,
          thumbnailUrl: noteForm.thumbnailUrl.trim() || undefined,
          accessType: noteForm.accessType,
        }),
      });
      setNoteForm({ title: '', noteType: 'notes', summary: '', body: '', pdfUrl: '', thumbnailUrl: '', accessType: 'free' });
      notify('Study material added!');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to add study material');
    } finally {
      setBusy(false);
    }
  }

  // --- Current Affairs handlers ---
  async function handleAddCA(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await authed('/admin/v2/current-affairs', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          title: caForm.title.trim(),
          category: caForm.category,
          language: caForm.language,
          publishedOn: caForm.publishedOn,
          summary: caForm.summary.trim() || undefined,
          body: caForm.body.trim(),
          accessType: caForm.accessType,
          thumbnailUrl: caForm.thumbnailUrl.trim() || undefined,
          originalPricePaise: Math.max(0, Math.round(Number(caForm.originalPriceRupees || 0) * 100)),
          pricePaise: caForm.accessType === 'free' ? 0 : Math.max(0, Math.round(Number(caForm.priceRupees || 0) * 100)),
          validityLabel: caForm.validityLabel.trim() || undefined,
          validityDays: caForm.validityDays ? Number(caForm.validityDays) : undefined,
          status: caForm.status,
        }),
      });
      setCaForm({
        ...caForm,
        title: '',
        summary: '',
        body: '',
        thumbnailUrl: '',
        originalPriceRupees: '',
        priceRupees: '0',
      });
      notify('Current affairs added!');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to add current affairs');
    } finally {
      setBusy(false);
    }
  }

  const tabs: Array<{ id: BatchContentTab; label: string; icon: any; count: number }> = [
    {
      id: 'videos',
      label: 'Recorded & Demo',
      icon: Film,
      count: tree.reduce((acc, s) => acc + (s.lectures?.length || 0), 0),
    },
    { id: 'live', label: 'Live Videos', icon: Video, count: liveItems.length },
    { id: 'tests', label: 'Test Series & Free Test', icon: ClipboardCheck, count: seriesList.length },
    { id: 'notes', label: 'Free Study Material', icon: FileText, count: notes.length },
    { id: 'ca', label: 'Current Affairs', icon: Newspaper, count: caItems.length },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            {thumbnailUrl ? (
              <img src={resolveMediaUrl(thumbnailUrl)} alt={courseTitle} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Film className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Manage Batch Content</p>
              <h3 className="truncate text-base font-extrabold text-ink dark:text-white">{courseTitle}</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { setTab(t.id); setErr(null); }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white text-ink-muted hover:text-ink dark:bg-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {toast && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white">
              <CheckCircle2 className="h-4 w-4" /> {toast}
            </div>
          )}
          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 font-semibold text-danger">
              {err}
            </div>
          )}

          {/* TAB 1: RECORDED & DEMO VIDEOS */}
          {tab === 'videos' && (
            <div className="space-y-4">
              <form onSubmit={handleAddSection} className="flex gap-2">
                <input
                  value={sectionTitle}
                  onChange={(e) => setSectionTitle(e.target.value)}
                  placeholder="New Section / Subject (e.g. Module 1: Physics)"
                  className="flex-1 rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
                <button type="submit" disabled={busy} className="rounded-lg bg-accent px-4 py-2 font-bold text-white">
                  + Add Section
                </button>
              </form>

              <form onSubmit={handleAddLecture} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40 md:grid-cols-3">
                <div className="flex items-center justify-between md:col-span-3">
                  <p className="font-extrabold">Add Recorded Video / Demo Lecture</p>
                  <button
                    type="button"
                    onClick={() => setLecForm((p) => ({ ...p, accessType: p.accessType === 'free' ? 'premium' : 'free' }))}
                    className={`rounded-full border px-3 py-0.5 text-[10px] font-extrabold ${
                      lecForm.accessType === 'free'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-ink-muted'
                    }`}
                  >
                    {lecForm.accessType === 'free' ? '✓ FREE DEMO LECTURE' : 'Mark as Free Demo'}
                  </button>
                </div>
                <select value={lecForm.sectionId} onChange={(e) => setLecForm({ ...lecForm, sectionId: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <option value="">Auto-create Module 1 (or choose)</option>
                  {tree.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
                <input required placeholder="Video / Demo Lecture Title *" value={lecForm.title} onChange={(e) => setLecForm({ ...lecForm, title: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 md:col-span-2" />
                <input placeholder="Video URL (YouTube / Vimeo / HTTPS .mp4 / .m3u8)" value={lecForm.externalUrl} onChange={(e) => setLecForm({ ...lecForm, externalUrl: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 md:col-span-2" />
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-primary/50 bg-white px-3 py-2 font-bold text-primary dark:bg-slate-900">
                  <CloudUpload className="h-3.5 w-3.5" /> {videoFile ? videoFile.name : 'Or Upload MP4'}
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => setVideoFile(e.target.files?.[0] || null)} />
                </label>
                <select value={lecForm.teacherId} onChange={(e) => setLecForm({ ...lecForm, teacherId: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <option value="">Teacher (optional)</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
                <select value={lecForm.accessType} onChange={(e) => setLecForm({ ...lecForm, accessType: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <option value="free">Free Demo Lecture</option>
                  <option value="premium">Paid / Enrolled Only</option>
                </select>
                <select value={lecForm.status} onChange={(e) => setLecForm({ ...lecForm, status: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <option value="published">Published (Live)</option>
                  <option value="draft">Draft</option>
                </select>
                {uploadPct > 0 && uploadPct < 100 && (
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200 md:col-span-3">
                    <div className="h-full bg-primary transition-all" style={{ width: `${uploadPct}%` }} />
                  </div>
                )}
                <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary py-2 font-bold text-white md:col-span-3">
                  <Plus className="h-4 w-4" /> Save {lecForm.accessType === 'free' ? 'Demo Lecture' : 'Recorded Video'}
                </button>
              </form>

              <div className="space-y-2.5">
                {tree.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-6 text-center text-ink-muted">No sections/videos yet. Add your first recorded or demo lecture above.</p>
                ) : (
                  tree.map((sec) => (
                    <div key={sec.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                      <p className="font-bold">{sec.title}</p>
                      <div className="mt-2 space-y-1.5">
                        {(sec.lectures || []).map((l: any) => (
                          <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                            <div>
                              <span className="font-semibold">{l.title}</span>
                              <span className={`ml-2 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${l.accessType === 'free' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                {l.accessType === 'free' ? 'FREE DEMO' : 'PAID'}
                              </span>
                            </div>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await authed(`/admin/cms/lectures/${l.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ accessType: l.accessType === 'free' ? 'premium' : 'free' }),
                                  });
                                  loadAll();
                                }}
                                className="rounded border px-2 py-1 text-[10px] font-bold"
                              >
                                {l.accessType === 'free' ? 'Make Paid' : 'Make Demo Free'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await authed(`/admin/cms/lectures/${l.id}`, { method: 'DELETE' });
                                  loadAll();
                                }}
                                className="rounded border border-red-200 px-2 py-1 text-danger"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 2: LIVE VIDEOS */}
          {tab === 'live' && (
            <div className="space-y-4">
              <form onSubmit={handleAddLive} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40 md:grid-cols-3">
                <div className="flex items-center justify-between md:col-span-3">
                  <p className="font-extrabold">Schedule Live Video / Demo Live Class</p>
                  <button
                    type="button"
                    onClick={() => setLiveForm((p) => ({ ...p, accessType: p.accessType === 'free' ? 'paid' : 'free' }))}
                    className={`rounded-full border px-3 py-0.5 text-[10px] font-extrabold ${
                      liveForm.accessType === 'free'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-ink-muted'
                    }`}
                  >
                    {liveForm.accessType === 'free' ? '✓ FREE LIVE DEMO' : 'Mark as Free Live'}
                  </button>
                </div>
                <input required placeholder="Live Class Title *" value={liveForm.title} onChange={(e) => setLiveForm({ ...liveForm, title: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 md:col-span-2" />
                <select value={liveForm.provider} onChange={(e) => setLiveForm({ ...liveForm, provider: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <option value="youtube">YouTube Live</option>
                  <option value="livekit">LiveKit Built-in</option>
                  <option value="zoom">Zoom</option>
                  <option value="external">External Stream URL</option>
                </select>
                <label className="flex flex-col gap-1 text-[10px] font-bold uppercase text-ink-muted">
                  Start Date &amp; Time *
                  <input required type="datetime-local" value={liveForm.startsAt} onChange={(e) => setLiveForm({ ...liveForm, startsAt: e.target.value })} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-normal dark:border-slate-700 dark:bg-slate-900" />
                </label>
                <label className="flex flex-col gap-1 text-[10px] font-bold uppercase text-ink-muted">
                  End Date &amp; Time
                  <input type="datetime-local" value={liveForm.endsAt} onChange={(e) => setLiveForm({ ...liveForm, endsAt: e.target.value })} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-normal dark:border-slate-700 dark:bg-slate-900" />
                </label>
                <select value={liveForm.teacherId} onChange={(e) => setLiveForm({ ...liveForm, teacherId: e.target.value })} className="self-end rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <option value="">Teacher (optional)</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
                <input placeholder="Live Stream / Meeting URL (https://...)" value={liveForm.meetingReference} onChange={(e) => setLiveForm({ ...liveForm, meetingReference: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 md:col-span-2" />
                <select value={liveForm.status} onChange={(e) => setLiveForm({ ...liveForm, status: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                  <option value="scheduled">Scheduled</option>
                  <option value="live">Live Now</option>
                  <option value="completed">Completed</option>
                </select>
                <input placeholder="Replay Recording URL (optional)" value={liveForm.recordingUrlKey} onChange={(e) => setLiveForm({ ...liveForm, recordingUrlKey: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 md:col-span-3" />
                <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary py-2 font-bold text-white md:col-span-3">
                  <Radio className="h-4 w-4" /> Schedule Live Video
                </button>
              </form>

              <div className="space-y-2">
                {liveItems.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-6 text-center text-ink-muted">No live classes linked to this batch yet.</p>
                ) : (
                  liveItems.map((lc) => (
                    <div key={lc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                      <div>
                        <p className="font-bold">
                          {lc.title}{' '}
                          <span className={`ml-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${lc.accessType === 'free' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {lc.accessType === 'free' ? 'FREE LIVE' : 'PAID'}
                          </span>
                          <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {lc.status}
                          </span>
                        </p>
                        <p className="text-[11px] text-ink-muted">{formatDateTimeUserTZ(lc.startsAt)} · {lc.provider} · {lc.teacherName || 'Faculty'}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <Link
                          href={`/live/${lc.id}`}
                          className="rounded border border-primary/40 bg-primary/5 px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary hover:text-white"
                        >
                          Live Chat
                        </Link>
                        <button
                          type="button"
                          onClick={async () => {
                            await authed(`/admin/v2/live-classes/${lc.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: lc.status === 'live' ? 'completed' : 'live' }),
                            });
                            loadAll();
                          }}
                          className="rounded border px-2 py-1 text-[10px] font-bold"
                        >
                          {lc.status === 'live' ? 'End Live' : 'Go Live'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await authed(`/admin/v2/live-classes/${lc.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ accessType: lc.accessType === 'free' ? 'paid' : 'free' }),
                            });
                            loadAll();
                          }}
                          className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700"
                        >
                          {lc.accessType === 'free' ? 'Make Paid' : 'Make Free'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await authed(`/admin/v2/live-classes/${lc.id}`, { method: 'DELETE' });
                            loadAll();
                          }}
                          className="rounded border border-red-200 px-2 py-1 text-danger"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: TEST SERIES & FREE TESTS */}
          {tab === 'tests' && (
            <div className="space-y-4">
              <form onSubmit={handleAddSeries} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                <p className="font-extrabold">1. Create Test Series for this Batch</p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <input required placeholder="Test Series Title *" value={seriesForm.title} onChange={(e) => setSeriesForm({ ...seriesForm, title: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 sm:col-span-2" />
                  <input type="number" min={0} step="0.5" placeholder="Total Marks (e.g. 100)" value={seriesForm.defaultTotalMarks} onChange={(e) => setSeriesForm({ ...seriesForm, defaultTotalMarks: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
                  <input type="number" min={0} step="0.05" placeholder="Neg. Marking (e.g. 0.25)" value={seriesForm.defaultNegativeMarks} onChange={(e) => setSeriesForm({ ...seriesForm, defaultNegativeMarks: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
                </div>
                <BatchPricingFields
                  title={seriesForm.title}
                  thumbnailUrl={seriesForm.thumbnailUrl}
                  originalPriceRupees={seriesForm.originalPriceRupees}
                  priceRupees={seriesForm.priceRupees}
                  validityLabel={seriesForm.validityLabel}
                  validityDays={seriesForm.validityDays}
                  showValidityDays
                  isFree={seriesForm.accessType === 'FREE'}
                  onFreeToggle={(nextIsFree) => setSeriesForm((p) => ({ ...p, accessType: nextIsFree ? 'FREE' : 'PAID' }))}
                  labelPrefix="Test Series"
                  onChange={(patch) => setSeriesForm((p) => ({ ...p, ...patch }))}
                  onError={setErr}
                />
                <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-bold text-white">
                  <Plus className="h-4 w-4" /> Create Test Series
                </button>
              </form>

              {seriesList.length > 0 && (
                <div className="space-y-3 rounded-xl border border-primary/40 bg-white p-4 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold">2. Add Test in Series:</span>
                      <select
                        value={selectedSeriesId}
                        onChange={(e) => { setSelectedSeriesId(e.target.value); loadSeriesTests(e.target.value); }}
                        className="rounded-lg border px-3 py-1.5 font-semibold dark:border-slate-700 dark:bg-slate-800"
                      >
                        {seriesList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title} ({s.defaultTotalMarks ?? '—'}M · −{s.defaultNegativeMarks ?? 0})
                          </option>
                        ))}
                      </select>
                    </div>
                    <Link href="/dashboard/admin/cms-test-series" className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                      Upload CSV/Excel Questions <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  <form onSubmit={handleAddTest} className="grid grid-cols-1 gap-2 sm:grid-cols-6">
                    <input required placeholder="Test Title (e.g. Free Mock 1)" value={testForm.title} onChange={(e) => setTestForm({ ...testForm, title: e.target.value })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800 sm:col-span-2" />
                    <input type="number" min={1} placeholder="Min" title="Duration (minutes)" value={testForm.durationMin} onChange={(e) => setTestForm({ ...testForm, durationMin: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800" />
                    <input type="number" min={0} step="0.5" placeholder="Total Marks" title="Total Marks" value={testForm.totalMarks} onChange={(e) => setTestForm({ ...testForm, totalMarks: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800" />
                    <input type="number" min={0} step="0.05" placeholder="Neg Marks" title="Negative Marking" value={testForm.negativeMarks} onChange={(e) => setTestForm({ ...testForm, negativeMarks: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800" />
                    <select value={testForm.accessType} onChange={(e) => setTestForm({ ...testForm, accessType: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
                      <option value="free">Free Test</option>
                      <option value="paid">Paid / Pass</option>
                    </select>
                    <input type="number" min={0} step="0.25" placeholder="Marks/Q" title="Marks per Question" value={testForm.marksPerQuestion} onChange={(e) => setTestForm({ ...testForm, marksPerQuestion: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800" />
                    <select value={testForm.status} onChange={(e) => setTestForm({ ...testForm, status: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                    <button type="submit" disabled={busy} className="rounded-lg bg-accent px-4 py-2 font-bold text-white sm:col-span-4">
                      + Add {testForm.accessType === 'free' ? 'Free Test' : 'Test'}
                    </button>
                  </form>

                  <div className="space-y-1.5">
                    {seriesTests.map((t) => (
                      <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                        <div>
                          <span className="font-bold">{t.title}</span>
                          <span className={`ml-2 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${t.accessType === 'free' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {t.accessType === 'free' ? 'FREE TEST' : 'PAID'}
                          </span>
                          <p className="text-[11px] text-ink-muted">
                            {t.durationMin}m · Total: <strong>{t.totalMarks ?? '—'}</strong> marks · +{t.marksPerQuestion} / −{t.negativeMarks} · {t.questionCount} Qs
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await authed(`/admin/cms/tests/${t.id}`, { method: 'DELETE' });
                            loadSeriesTests(selectedSeriesId);
                          }}
                          className="rounded border border-red-200 px-2 py-1 text-danger"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: FREE STUDY MATERIAL / NOTES */}
          {tab === 'notes' && (
            <div className="space-y-4">
              <form onSubmit={handleAddNote} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                <p className="font-extrabold">Upload Free Study Material / PDF / Word Notes</p>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary/40 bg-white px-4 py-3 text-center hover:border-primary dark:bg-slate-900">
                  {uploadingNote ? (
                    <span className="flex items-center gap-2 font-bold text-primary"><Loader2 className="h-4 w-4 animate-spin" /> Uploading…</span>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 text-primary" />
                      <span className="mt-1 font-bold text-primary">Upload PDF / Word (.pdf, .doc, .docx)</span>
                    </>
                  )}
                  <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => handleNoteUpload(e.target.files?.[0])} />
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input required placeholder="Study Material Title *" value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
                  <select value={noteForm.noteType} onChange={(e) => setNoteForm({ ...noteForm, noteType: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <option value="notes">Notes</option>
                    <option value="revision">Revision</option>
                    <option value="formulas">Formula Sheet</option>
                  </select>
                  <select value={noteForm.accessType} onChange={(e) => setNoteForm({ ...noteForm, accessType: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <option value="free">Free Study Material</option>
                    <option value="pass">Paid / Pass Only</option>
                  </select>
                </div>
                <input placeholder="Summary (optional)" value={noteForm.summary} onChange={(e) => setNoteForm({ ...noteForm, summary: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
                <input placeholder="Or paste PDF/Word HTTPS URL" value={noteForm.pdfUrl} onChange={(e) => setNoteForm({ ...noteForm, pdfUrl: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                    {noteForm.thumbnailUrl ? (
                      <img src={resolveMediaUrl(noteForm.thumbnailUrl)} alt="Material cover" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <ImagePlus className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-primary/50 px-2.5 py-1.5 text-[11px] font-bold text-primary">
                    {uploadingNoteImg ? <><Loader2 className="h-3 w-3 animate-spin" /> Uploading…</> : <><ImagePlus className="h-3 w-3" /> Upload Image</>}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      disabled={uploadingNoteImg}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.currentTarget.value = '';
                        if (!f) return;
                        setUploadingNoteImg(true);
                        try {
                          const res = await uploadAdminImage(f);
                          setNoteForm((p) => ({ ...p, thumbnailUrl: res.relativePath || res.url }));
                        } catch (ex: any) {
                          setErr(ex?.message || 'Image upload failed');
                        } finally {
                          setUploadingNoteImg(false);
                        }
                      }}
                    />
                  </label>
                  <input placeholder="Or paste image URL" value={noteForm.thumbnailUrl} onChange={(e) => setNoteForm({ ...noteForm, thumbnailUrl: e.target.value })} className="min-w-[180px] flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <button type="submit" disabled={busy || uploadingNote || uploadingNoteImg} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-bold text-white">
                  <Plus className="h-4 w-4" /> Save Study Material
                </button>
              </form>

              <div className="space-y-2">
                {notes.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-6 text-center text-ink-muted">No study materials linked yet.</p>
                ) : (
                  notes.map((n) => (
                    <div key={n.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {n.thumbnailUrl ? (
                          <img src={resolveMediaUrl(n.thumbnailUrl)} alt={n.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-primary dark:bg-slate-800">
                            <FileText className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-bold">
                            {n.title}{' '}
                            <span className={`ml-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${n.accessType === 'free' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                              {n.accessType === 'free' ? 'FREE' : 'PASS'}
                            </span>
                          </p>
                          <p className="text-[11px] text-ink-muted capitalize">{n.noteType}</p>
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <a href={n.pdfUrl ? resolveDocHref(n.pdfUrl) : `${API_BASE}/notes/${n.id}/pdf`} target="_blank" rel="noreferrer" className="rounded border px-2 py-1 text-primary">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={async () => {
                            await authed(`/admin/cms/notes/${n.id}`, { method: 'DELETE' });
                            loadAll();
                          }}
                          className="rounded border border-red-200 px-2 py-1 text-danger"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5: CURRENT AFFAIRS */}
          {tab === 'ca' && (
            <div className="space-y-4">
              <form onSubmit={handleAddCA} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                <p className="font-extrabold">Add Current Affairs for this Batch</p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <input required placeholder="Article Title *" value={caForm.title} onChange={(e) => setCaForm({ ...caForm, title: e.target.value })} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900 sm:col-span-2" />
                  <select value={caForm.category} onChange={(e) => setCaForm({ ...caForm, category: e.target.value })} className="rounded-lg border bg-white px-3 py-2 capitalize dark:border-slate-700 dark:bg-slate-900">
                    {CA_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={caForm.accessType} onChange={(e) => setCaForm((p) => ({ ...p, accessType: e.target.value, ...(e.target.value === 'free' ? { priceRupees: '0' } : {}) }))} className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <option value="free">Free</option>
                    <option value="paid">Paid</option>
                    <option value="pass">Pass</option>
                  </select>
                </div>
                <input placeholder="Short summary" value={caForm.summary} onChange={(e) => setCaForm({ ...caForm, summary: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
                <textarea required rows={3} placeholder="Key exam points / full article *" value={caForm.body} onChange={(e) => setCaForm({ ...caForm, body: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" />
                <BatchPricingFields
                  title={caForm.title}
                  thumbnailUrl={caForm.thumbnailUrl}
                  originalPriceRupees={caForm.originalPriceRupees}
                  priceRupees={caForm.priceRupees}
                  validityLabel={caForm.validityLabel}
                  validityDays={caForm.validityDays}
                  showValidityDays
                  isFree={caForm.accessType === 'free'}
                  onFreeToggle={(nextIsFree) => setCaForm((p) => ({ ...p, accessType: nextIsFree ? 'free' : 'paid' }))}
                  labelPrefix="Current Affairs"
                  onChange={(patch) => setCaForm((p) => ({ ...p, ...patch }))}
                  onError={setErr}
                />
                <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-bold text-white">
                  <Plus className="h-4 w-4" /> Publish Current Affairs
                </button>
              </form>

              <div className="space-y-2">
                {caItems.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-6 text-center text-ink-muted">No current affairs linked to this batch yet.</p>
                ) : (
                  caItems.map((ca) => {
                    const isFree = ca.accessType === 'free' || Number(ca.pricePaise || 0) === 0;
                    const pct = computeDiscountPercent(ca.originalPricePaise, ca.pricePaise);
                    return (
                      <div key={ca.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {ca.thumbnailUrl && (
                            <img src={resolveMediaUrl(ca.thumbnailUrl)} alt={ca.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-bold">{ca.title}</p>
                            <p className="text-[11px] text-ink-muted">
                              {ca.category} · {formatDateIST(ca.publishedOn)} ·{' '}
                              <span className={isFree ? 'font-bold text-emerald-600' : 'font-bold'}>
                                {isFree ? 'FREE' : formatINR(ca.pricePaise)}
                              </span>
                              {pct > 0 && <span className="ml-1 font-bold text-emerald-600">({pct}% OFF)</span>}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          {!isFree && (
                            <button
                              type="button"
                              onClick={async () => {
                                await authed(`/admin/v2/current-affairs/${ca.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ accessType: 'free', pricePaise: 0 }),
                                });
                                loadAll();
                              }}
                              className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700"
                            >
                              Make Free
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await authed(`/admin/v2/current-affairs/${ca.id}`, { method: 'DELETE' });
                              loadAll();
                            }}
                            className="rounded border border-red-200 px-2 py-1 text-danger"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
