'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, CloudUpload, Film, Link2, Plus, Trash2 } from 'lucide-react';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import { api, authed } from '@/services/api';

const STATUS_OPTIONS = ['pending', 'uploading', 'processing', 'ready', 'failed', 'published', 'unpublished'];

export default function AdminVideosCmsPage() {
  const [providerStatus, setProviderStatus] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [tree, setTree] = useState<any[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [deleteLecture, setDeleteLecture] = useState<any>(null);

  const [courseForm, setCourseForm] = useState({ title: '', description: '', examId: '', subjectId: '', teacherId: '', accessType: 'free', priceRupees: '0', status: 'published' });
  const [sectionTitle, setSectionTitle] = useState('');
  const [lecForm, setLecForm] = useState({ sectionId: '', title: '', description: '', teacherId: '', sortOrder: '0', accessType: 'free', allowDownload: false, status: 'draft', externalUrl: '', thumbnailUrl: '' });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function loadAll() {
    setErr(null);
    try {
      const [ps, cs, ex, sub, tch] = await Promise.all([
        authed<any>('/admin/cms/video-provider/status'),
        authed<any[]>('/admin/cms/courses'),
        api<any[]>('/exams').catch(() => []),
        api<any[]>('/subjects').catch(() => []),
        authed<any[]>('/admin/users?role=teacher').catch(() => []),
      ]);
      setProviderStatus(ps);
      setCourses(cs);
      setExams(ex);
      setSubjects(sub);
      setTeachers(tch);
      if (!selectedCourseId && cs[0]) {
        setSelectedCourseId(cs[0].id);
        loadTree(cs[0].id);
      }
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function loadTree(courseId: string) {
    const t = await authed<any[]>(`/admin/cms/courses/${courseId}/tree`).catch(() => []);
    setTree(t);
    if (t[0] && !lecForm.sectionId) {
      setLecForm((f) => ({ ...f, sectionId: t[0].id }));
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    const created = await authed<any>('/admin/cms/courses', {
      method: 'POST',
      body: JSON.stringify({
        title: courseForm.title,
        description: courseForm.description,
        examId: courseForm.examId || undefined,
        subjectId: courseForm.subjectId || undefined,
        teacherId: courseForm.teacherId || undefined,
        accessType: courseForm.accessType,
        pricePaise: Math.round(Number(courseForm.priceRupees || 0) * 100),
        status: courseForm.status,
      }),
    });
    setCourseForm({ ...courseForm, title: '', description: '' });
    notify('Course created!');
    await loadAll();
    setSelectedCourseId(created.id);
    loadTree(created.id);
  }

  async function addSection(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId || !sectionTitle.trim()) return;
    await authed(`/admin/cms/courses/${selectedCourseId}/sections`, {
      method: 'POST',
      body: JSON.stringify({ title: sectionTitle.trim(), sortOrder: tree.length }),
    });
    setSectionTitle('');
    notify('Section created!');
    loadTree(selectedCourseId);
  }

  async function addLecture(e: React.FormEvent) {
    e.preventDefault();
    if (!lecForm.sectionId) {
      setErr('Create and select a section first.');
      return;
    }
    setErr(null);
    try {
      const lec = await authed<any>(`/admin/cms/sections/${lecForm.sectionId}/lectures`, {
        method: 'POST',
        body: JSON.stringify({
          title: lecForm.title,
          description: lecForm.description,
          teacherId: lecForm.teacherId || undefined,
          sortOrder: Number(lecForm.sortOrder || 0),
          accessType: lecForm.accessType,
          allowDownload: lecForm.allowDownload,
          status: lecForm.status,
          thumbnailUrl: lecForm.thumbnailUrl || undefined,
        }),
      });

      if (lecForm.externalUrl.trim()) {
        await authed('/admin/cms/videos/external', {
          method: 'POST',
          body: JSON.stringify({
            title: lecForm.title,
            url: lecForm.externalUrl.trim(),
            thumbnailUrl: lecForm.thumbnailUrl || undefined,
            lectureId: lec.id,
          }),
        });
        notify('Lecture created with external HTTPS video URL!');
      } else if (selectedFile) {
        await uploadFileDirectToCloud(selectedFile, lecForm.title, lec.id);
      } else {
        notify('Lecture saved (attach a video URL or MP4 anytime).');
      }

      setLecForm({ ...lecForm, title: '', description: '', externalUrl: '', thumbnailUrl: '' });
      setSelectedFile(null);
      loadTree(selectedCourseId);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function uploadFileDirectToCloud(file: File, title: string, lectureId: string) {
    setUploadPct(0);
    const init = await authed<any>('/admin/cms/videos/init-upload', {
      method: 'POST',
      body: JSON.stringify({
        title,
        filename: file.name,
        mimeType: file.type || 'video/mp4',
        fileSizeBytes: file.size,
        lectureId,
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
        if (evt.lengthComputable) {
          setUploadPct(Math.round((evt.loaded / evt.total) * 100));
        }
      };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
      xhr.onerror = () => reject(new Error('Network error during cloud upload'));
      xhr.send(init.method === 'POST' ? (() => { const fd = new FormData(); fd.append('file', file); return fd; })() : file);
    });

    await authed(`/admin/cms/videos/${init.assetId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'processing', uploadProgress: 100, processingProgress: 10 }),
    });
    setUploadPct(100);
    notify('Video uploaded directly to cloud! Status: Processing.');
  }

  async function toggleLecturePublish(l: any) {
    const next = l.status === 'published' ? 'unpublished' : 'published';
    await authed(`/admin/cms/lectures/${l.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
    notify(`Lecture ${next}.`);
    loadTree(selectedCourseId);
  }

  async function updateVideoStatus(assetId: string, status: string) {
    await authed(`/admin/cms/videos/${assetId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    notify(`Video asset status set to ${status}.`);
    loadTree(selectedCourseId);
  }

  async function confirmDeleteLecture() {
    if (!deleteLecture) return;
    await authed(`/admin/cms/lectures/${deleteLecture.id}`, { method: 'DELETE' });
    setDeleteLecture(null);
    notify('Lecture deleted.');
    loadTree(selectedCourseId);
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <div>
        <h2 className="flex items-center gap-2 text-2xl font-extrabold">
          <Film className="h-6 w-6 text-primary" /> Course & Video Upload Studio
        </h2>
        <p className="text-xs text-ink-muted">
          Hierarchy: Exam → Course → Subject → Section → Lecture → Video (Cloudflare Stream / Mux / S3 HLS — zero binaries stored in PostgreSQL).
        </p>
      </div>

      {providerStatus && providerStatus.activeProvider === 'unconfigured' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-warning dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          <strong>Direct Cloud MP4 Upload Notice:</strong> Configure <code>CLOUDFLARE_ACCOUNT_ID</code> + <code>CLOUDFLARE_STREAM_API_TOKEN</code>, <code>MUX_TOKEN_ID</code> + <code>MUX_TOKEN_SECRET</code>, or <code>S3_BUCKET</code> + keys in <code>backend/.env</code> for direct-to-cloud uploads. You can attach <strong>HTTPS MP4 / HLS .m3u8 / YouTube / Vimeo</strong> URLs immediately.
        </div>
      )}

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {/* Create Course */}
      <form onSubmit={createCourse} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-3">
        <h3 className="md:col-span-3 text-sm font-bold">1. Create Course</h3>
        <input required placeholder="Course Title" value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        <select value={courseForm.examId} onChange={(e) => setCourseForm({ ...courseForm, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="">Exam (optional)</option>
          {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
        </select>
        <select value={courseForm.subjectId} onChange={(e) => setCourseForm({ ...courseForm, subjectId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="">Subject (optional)</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={courseForm.accessType} onChange={(e) => setCourseForm({ ...courseForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="free">Free</option>
          <option value="pass">Included in Pass</option>
          <option value="paid">Paid Course</option>
        </select>
        <input type="number" placeholder="Price (₹)" value={courseForm.priceRupees} onChange={(e) => setCourseForm({ ...courseForm, priceRupees: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">
          <Plus className="h-4 w-4" /> Create Course
        </button>
      </form>

      {/* Select Course + Manage Sections/Lectures */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-bold">2. Select Course:</label>
          <select
            value={selectedCourseId}
            onChange={(e) => { setSelectedCourseId(e.target.value); loadTree(e.target.value); }}
            className="rounded-lg border px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          >
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.sectionsCount} sections, {c.lecturesCount} lectures)</option>)}
          </select>
        </div>

        <form onSubmit={addSection} className="flex gap-2">
          <input required placeholder="New Section Title (e.g. Module 1: Percentage & Profit)" value={sectionTitle} onChange={(e) => setSectionTitle(e.target.value)} className="flex-1 rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">+ Add Section</button>
        </form>

        {/* Add Lecture & Video */}
        <form onSubmit={addLecture} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50 md:grid-cols-3">
          <h4 className="md:col-span-3 text-xs font-bold">3. Add Lecture & Video</h4>
          <select required value={lecForm.sectionId} onChange={(e) => setLecForm({ ...lecForm, sectionId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">Choose Section</option>
            {tree.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          <input required placeholder="Lecture Title" value={lecForm.title} onChange={(e) => setLecForm({ ...lecForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <select value={lecForm.teacherId} onChange={(e) => setLecForm({ ...lecForm, teacherId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">Assign Teacher (optional)</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
          </select>
          <input placeholder="Lecture Description" value={lecForm.description} onChange={(e) => setLecForm({ ...lecForm, description: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-900" />
          <input type="number" placeholder="Sort Order" value={lecForm.sortOrder} onChange={(e) => setLecForm({ ...lecForm, sortOrder: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <select value={lecForm.accessType} onChange={(e) => setLecForm({ ...lecForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="free">Free Preview</option>
            <option value="premium">Premium (Pass / Enrolled)</option>
          </select>
          <select value={lecForm.status} onChange={(e) => setLecForm({ ...lecForm, status: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={lecForm.allowDownload} onChange={(e) => setLecForm({ ...lecForm, allowDownload: e.target.checked })} />
            Allow Download
          </label>
          <div className="md:col-span-2">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold"><Link2 className="h-3.5 w-3.5" /> External Video URL (HTTPS .mp4, .m3u8, YouTube, Vimeo)</label>
            <input placeholder="https://..." value={lecForm.externalUrl} onChange={(e) => setLecForm({ ...lecForm, externalUrl: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold"><CloudUpload className="h-3.5 w-3.5" /> Or Upload MP4 to Cloud</label>
            <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} className="w-full text-[11px]" />
          </div>
          {uploadPct > 0 && uploadPct < 100 && (
            <div className="md:col-span-3 h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-primary transition-all" style={{ width: `${uploadPct}%` }} />
            </div>
          )}
          <button type="submit" className="md:col-span-3 rounded-lg bg-primary py-2.5 text-xs font-bold text-white hover:bg-primary-dark">
            Save Lecture & Attach Video
          </button>
        </form>

        {/* Course Tree View */}
        <div className="space-y-3">
          {tree.map((sec) => (
            <div key={sec.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
              <h4 className="text-sm font-bold">{sec.title}</h4>
              {sec.lectures?.length === 0 ? (
                <p className="mt-1 text-xs text-ink-muted">No lectures yet.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {sec.lectures.map((l: any) => (
                    <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800">
                      <div>
                        <p className="font-bold">{l.title} <span className="ml-1 rounded bg-primary-light px-1.5 py-0.5 text-[10px] text-primary uppercase">{l.accessType}</span></p>
                        <p className="text-ink-muted">
                          {l.teacherName || 'Unassigned'} · Provider: {l.provider || 'none'} · Video: <strong>{l.videoStatus || 'no video'}</strong> ({l.processingProgress ?? 0}%)
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {l.videoAssetId && (
                          <select
                            value={l.videoStatus || 'pending'}
                            onChange={(e) => updateVideoStatus(l.videoAssetId, e.target.value)}
                            className="rounded border px-2 py-1 text-[10px] font-bold dark:border-slate-600 dark:bg-slate-900"
                          >
                            {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                        )}
                        <button type="button" onClick={() => toggleLecturePublish(l)} className={`rounded px-2 py-1 text-[10px] font-bold text-white ${l.status === 'published' ? 'bg-warning' : 'bg-success'}`}>
                          {l.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                        <a href={`/learn/${selectedCourseId}`} target="_blank" rel="noreferrer" className="rounded border px-2 py-1 text-[10px] font-bold">Open Player</a>
                        <button type="button" onClick={() => setDeleteLecture(l)} className="rounded border border-red-200 px-2 py-1 text-danger"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(deleteLecture)}
        title="Delete Lecture"
        message={`Soft-delete lecture "${deleteLecture?.title}"?`}
        onConfirm={confirmDeleteLecture}
        onCancel={() => setDeleteLecture(null)}
      />
    </div>
  );
}
