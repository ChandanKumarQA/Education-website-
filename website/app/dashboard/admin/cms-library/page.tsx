'use client';

import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, FileText, Loader2, Trash2, Upload, X } from 'lucide-react';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import { API_BASE, authed } from '@/services/api';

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

export default function AdminLibraryCmsPage() {
  const [notes, setNotes] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [uploadingNoteFile, setUploadingNoteFile] = useState(false);
  const [uploadingBookFile, setUploadingBookFile] = useState(false);
  const [noteUploadedName, setNoteUploadedName] = useState('');
  const [bookUploadedName, setBookUploadedName] = useState('');
  const [delTarget, setDelTarget] = useState<{ type: 'note' | 'book'; id: string; title: string } | null>(null);

  const [noteForm, setNoteForm] = useState({ title: '', examId: '', noteType: 'notes', summary: '', body: '', pdfUrl: '', accessType: 'free' });
  const [bookForm, setBookForm] = useState({ title: '', examId: '', author: '', description: '', pages: '100', pdfUrl: '', accessType: 'free', allowDownload: true });

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function load() {
    setErr(null);
    try {
      const [n, b, ex] = await Promise.all([
        authed<any[]>('/admin/v2/notes'),
        authed<any[]>('/admin/v2/books'),
        authed<any[]>('/admin/v2/exams').catch(() => []),
      ]);
      setNotes(Array.isArray(n) ? n : []);
      setBooks(Array.isArray(b) ? b : []);
      setExams(Array.isArray(ex) ? ex : []);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleFileUpload(file: File | undefined, target: 'note' | 'book') {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.doc') && !lower.endsWith('.docx')) {
      setErr('Only PDF (.pdf) and Word (.doc, .docx) files are allowed.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErr('File size must be 10 MB or smaller.');
      return;
    }
    setErr(null);
    if (target === 'note') setUploadingNoteFile(true);
    else setUploadingBookFile(true);

    try {
      const base64Data = await fileToBase64(file);
      const res = await authed<{ id: string; filename: string; sizeBytes: number; url: string; relativePath: string }>(
        '/admin/v2/documents/upload',
        {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            base64Data,
          }),
        },
      );
      if (target === 'note') {
        setNoteForm((prev) => ({
          ...prev,
          pdfUrl: res.relativePath || res.url,
          title: prev.title || file.name.replace(/\.(pdf|docx?)$/i, '').replace(/[_-]+/g, ' '),
        }));
        setNoteUploadedName(`${res.filename} (${Math.max(1, Math.round(res.sizeBytes / 1024))} KB)`);
      } else {
        setBookForm((prev) => ({
          ...prev,
          pdfUrl: res.relativePath || res.url,
          title: prev.title || file.name.replace(/\.(pdf|docx?)$/i, '').replace(/[_-]+/g, ' '),
        }));
        setBookUploadedName(`${res.filename} (${Math.max(1, Math.round(res.sizeBytes / 1024))} KB)`);
      }
      notify(`Uploaded ${res.filename}! Click Add to publish.`);
    } catch (e: any) {
      setErr(e.message || 'Upload failed');
    } finally {
      if (target === 'note') setUploadingNoteFile(false);
      else setUploadingBookFile(false);
    }
  }

  async function createNote(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/admin/v2/notes', { method: 'POST', body: JSON.stringify(noteForm) });
      setNoteForm({ title: '', examId: '', noteType: 'notes', summary: '', body: '', pdfUrl: '', accessType: 'free' });
      setNoteUploadedName('');
      notify('Study note / PDF / Word document published!');
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function createBook(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/admin/v2/books', {
        method: 'POST',
        body: JSON.stringify({ ...bookForm, pages: Number(bookForm.pages || 0) }),
      });
      setBookForm({ title: '', examId: '', author: '', description: '', pages: '100', pdfUrl: '', accessType: 'free', allowDownload: true });
      setBookUploadedName('');
      notify('Digital book / document added!');
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function toggleNoteStatus(n: any) {
    const next = n.status === 'published' ? 'unpublished' : 'published';
    await authed(`/admin/cms/notes/${n.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
    notify(`Note ${next}.`);
    load();
  }

  async function toggleBookStatus(b: any) {
    const next = b.status === 'published' ? 'unpublished' : 'published';
    await authed(`/admin/cms/books/${b.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
    notify(`Book ${next}.`);
    load();
  }

  async function confirmDelete() {
    if (!delTarget) return;
    const ep = delTarget.type === 'note' ? `/admin/cms/notes/${delTarget.id}` : `/admin/cms/books/${delTarget.id}`;
    await authed(ep, { method: 'DELETE' });
    setDelTarget(null);
    notify('Deleted.');
    load();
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
          <BookOpen className="h-6 w-6 text-primary" /> Study Notes, Books &amp; PDF/Word CMS
        </h2>
        <p className="text-xs text-ink-muted">
          Apne computer se seedha <strong>PDF (.pdf)</strong> ya <strong>Word (.doc / .docx)</strong> file upload karein (max 10 MB) — PostgreSQL me save hota hai aur Student Portal pe turant available hota hai.
        </p>
      </div>
      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Study Notes */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-base font-bold"><FileText className="h-4 w-4 text-primary" /> Study Notes (PDF / Word)</h3>
          <form onSubmit={createNote} className="space-y-2.5">
            {/* Direct File Upload Zone */}
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary/40 bg-indigo-50/40 px-4 py-4 text-center text-xs transition hover:border-primary dark:bg-slate-800/40">
              {uploadingNoteFile ? (
                <span className="flex items-center gap-2 font-bold text-primary">
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading file...
                </span>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-primary" />
                  <span className="mt-1 font-bold text-primary">Upload PDF or Word File (.pdf, .doc, .docx)</span>
                  <span className="text-[10px] text-ink-muted">Max 10 MB · stored persistently in DB</span>
                </>
              )}
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0], 'note')}
              />
            </label>

            {noteUploadedName && (
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
                <span className="truncate">Attached: {noteUploadedName}</span>
                <button type="button" onClick={() => { setNoteUploadedName(''); setNoteForm({ ...noteForm, pdfUrl: '' }); }}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <input required placeholder="Note title *" value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select value={noteForm.examId} onChange={(e) => setNoteForm({ ...noteForm, examId: e.target.value })} className="rounded-lg border px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="">All / General Exam</option>
                {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
              <select value={noteForm.noteType} onChange={(e) => setNoteForm({ ...noteForm, noteType: e.target.value })} className="rounded-lg border px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="notes">Notes</option>
                <option value="revision">Revision</option>
                <option value="formulas">Formula Sheet</option>
              </select>
              <select value={noteForm.accessType} onChange={(e) => setNoteForm({ ...noteForm, accessType: e.target.value })} className="rounded-lg border px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="free">Free</option>
                <option value="pass">Pass / Premium</option>
              </select>
            </div>
            <input placeholder="Summary" value={noteForm.summary} onChange={(e) => setNoteForm({ ...noteForm, summary: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <textarea rows={2} placeholder="Optional text preview / key revision points" value={noteForm.body} onChange={(e) => setNoteForm({ ...noteForm, body: e.target.value })} className="w-full rounded-lg border p-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="Or paste external PDF / Word HTTPS URL" value={noteForm.pdfUrl} onChange={(e) => setNoteForm({ ...noteForm, pdfUrl: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <button type="submit" disabled={uploadingNoteFile} className="w-full rounded-lg bg-primary py-2 text-xs font-bold text-white disabled:opacity-60">Publish Study Note</button>
          </form>

          <div className="max-h-96 space-y-2 overflow-y-auto pt-2">
            {notes.map((n) => (
              <div key={n.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                <div className="min-w-0">
                  <p className="truncate font-bold">{n.title}</p>
                  <p className="text-ink-muted">{n.examShort ? `${n.examShort} · ` : ''}{n.noteType} · {n.accessType} · {n.status}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <a
                    href={n.pdfUrl ? resolveDocHref(n.pdfUrl) : `${API_BASE}/notes/${n.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded border px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary/5"
                    title="Open PDF / Word file"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button type="button" onClick={() => toggleNoteStatus(n)} className="rounded border px-2 py-1 text-[10px] font-bold">
                    {n.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => setDelTarget({ type: 'note', id: n.id, title: n.title })} className="rounded border border-red-200 px-2 py-1 text-danger">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Digital Books & PDFs */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-base font-bold"><BookOpen className="h-4 w-4 text-accent" /> Digital Books (PDF / Word)</h3>
          <form onSubmit={createBook} className="space-y-2.5">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-accent/40 bg-teal-50/40 px-4 py-4 text-center text-xs transition hover:border-accent dark:bg-slate-800/40">
              {uploadingBookFile ? (
                <span className="flex items-center gap-2 font-bold text-accent">
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading file...
                </span>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-accent" />
                  <span className="mt-1 font-bold text-accent">Upload Book PDF or Word File (.pdf, .doc, .docx)</span>
                  <span className="text-[10px] text-ink-muted">Max 10 MB · stored persistently in DB</span>
                </>
              )}
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0], 'book')}
              />
            </label>

            {bookUploadedName && (
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
                <span className="truncate">Attached: {bookUploadedName}</span>
                <button type="button" onClick={() => { setBookUploadedName(''); setBookForm({ ...bookForm, pdfUrl: '' }); }}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <input required placeholder="Book title *" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select value={bookForm.examId} onChange={(e) => setBookForm({ ...bookForm, examId: e.target.value })} className="rounded-lg border px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="">All / General Exam</option>
                {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
              <input placeholder="Author" value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input type="number" placeholder="Pages" value={bookForm.pages} onChange={(e) => setBookForm({ ...bookForm, pages: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <textarea rows={2} placeholder="Description" value={bookForm.description} onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })} className="w-full rounded-lg border p-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="Or paste external PDF / Word HTTPS URL" value={bookForm.pdfUrl} onChange={(e) => setBookForm({ ...bookForm, pdfUrl: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <div className="flex items-center justify-between gap-2 text-xs">
              <select value={bookForm.accessType} onChange={(e) => setBookForm({ ...bookForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <option value="free">Free</option>
                <option value="pass">Pass / Premium</option>
              </select>
              <label className="flex items-center gap-1.5 font-semibold">
                <input type="checkbox" checked={bookForm.allowDownload} onChange={(e) => setBookForm({ ...bookForm, allowDownload: e.target.checked })} />
                Allow Download
              </label>
            </div>
            <button type="submit" disabled={uploadingBookFile} className="w-full rounded-lg bg-accent py-2 text-xs font-bold text-white disabled:opacity-60">Publish Book</button>
          </form>

          <div className="max-h-96 space-y-2 overflow-y-auto pt-2">
            {books.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                <div className="min-w-0">
                  <p className="truncate font-bold">{b.title}</p>
                  <p className="text-ink-muted">{b.author} · {b.pages}p · {b.accessType} · {b.status}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {b.pdfUrl && (
                    <a href={resolveDocHref(b.pdfUrl)} target="_blank" rel="noreferrer" className="rounded border px-2 py-1 text-[10px] font-bold text-accent" title="Open file">
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button type="button" onClick={() => toggleBookStatus(b)} className="rounded border px-2 py-1 text-[10px] font-bold">
                    {b.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => setDelTarget({ type: 'book', id: b.id, title: b.title })} className="rounded border border-red-200 px-2 py-1 text-danger">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ConfirmationDialog
        open={Boolean(delTarget)}
        title={`Delete ${delTarget?.type === 'note' ? 'Study Note' : 'Book'}`}
        message={`Remove "${delTarget?.title}"? Students will no longer see it.`}
        onConfirm={confirmDelete}
        onCancel={() => setDelTarget(null)}
      />
    </div>
  );
}
