'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, FileText, ImagePlus, Loader2, Pencil, Trash2, Upload, X } from 'lucide-react';
import BatchPricingFields from '@/components/admin/BatchPricingFields';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import InlineEditCard from '@/components/admin/InlineEditCard';
import InAppEbookReader from '@/components/InAppEbookReader';
import PaginationBar from '@/components/PaginationBar';
import { API_BASE, authed, computeDiscountPercent, formatINR, resolveMediaUrl, uploadAdminImage } from '@/services/api';

const BOOK_CATEGORIES = [
  { value: 'gate', label: 'GATE' },
  { value: 'railway', label: 'Railway (RRB NTPC / JE / ALP)' },
  { value: 'ssc', label: 'SSC' },
  { value: 'banking', label: 'Banking' },
  { value: 'combo', label: 'Combo Pack' },
  { value: 'current_affairs', label: 'Current Affairs' },
  { value: 'other', label: 'Other' },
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

export default function LibraryCmsView({ mode = 'tabs' }: { mode?: 'notes' | 'ebooks' | 'tabs' }) {
  const [activeTab, setActiveTab] = useState<'notes' | 'ebooks'>(mode === 'ebooks' ? 'ebooks' : 'notes');
  const showNotes = mode === 'notes' || (mode === 'tabs' && activeTab === 'notes');
  const showBooks = mode === 'ebooks' || (mode === 'tabs' && activeTab === 'ebooks');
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
  const [previewBook, setPreviewBook] = useState<any | null>(null);
  const [notesPage, setNotesPage] = useState(1);
  const [booksPage, setBooksPage] = useState(1);
  const listPageSize = 8;

  const paginatedNotes = useMemo(
    () => notes.slice((notesPage - 1) * listPageSize, notesPage * listPageSize),
    [notes, notesPage],
  );
  const paginatedBooks = useMemo(
    () => books.slice((booksPage - 1) * listPageSize, booksPage * listPageSize),
    [books, booksPage],
  );

  const [noteForm, setNoteForm] = useState({ title: '', examId: '', noteType: 'notes', summary: '', body: '', pdfUrl: '', thumbnailUrl: '', accessType: 'free' });
  const [uploadingNoteImg, setUploadingNoteImg] = useState(false);
  const [editNoteId, setEditNoteId] = useState<string | null>(null);
  const [editNoteForm, setEditNoteForm] = useState({ ...noteForm });
  const [bookForm, setBookForm] = useState({
    title: '',
    examId: '',
    bookCategory: 'railway',
    badgeLabel: '',
    isFeatured: false,
    author: '',
    description: '',
    pages: '100',
    pdfUrl: '',
    coverUrl: '',
    originalPriceRupees: '',
    priceRupees: '0',
    validityLabel: '',
    accessType: 'free',
    allowDownload: true,
  });
  const [editBookId, setEditBookId] = useState<string | null>(null);
  const [editBookForm, setEditBookForm] = useState({ ...bookForm });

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

  async function handleNoteImageUpload(file: File | undefined, isEdit = false) {
    if (!file) return;
    setUploadingNoteImg(true);
    setErr(null);
    try {
      const res = await uploadAdminImage(file);
      const url = res.relativePath || res.url;
      if (isEdit) setEditNoteForm((p) => ({ ...p, thumbnailUrl: url }));
      else setNoteForm((p) => ({ ...p, thumbnailUrl: url }));
      notify('Study material image uploaded!');
    } catch (e: any) {
      setErr(e?.message || 'Image upload failed');
    } finally {
      setUploadingNoteImg(false);
    }
  }

  async function createNote(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/admin/v2/notes', {
        method: 'POST',
        body: JSON.stringify({
          ...noteForm,
          title: noteForm.title.trim(),
          pdfUrl: noteForm.pdfUrl.trim() || undefined,
          thumbnailUrl: noteForm.thumbnailUrl.trim() || undefined,
        }),
      });
      setNoteForm({ title: '', examId: '', noteType: 'notes', summary: '', body: '', pdfUrl: '', thumbnailUrl: '', accessType: 'free' });
      setNoteUploadedName('');
      notify('Study note / PDF / Word document published!');
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  function openEditNote(n: any) {
    setEditNoteId(n.id);
    setEditNoteForm({
      title: n.title || '',
      examId: n.examId || '',
      noteType: n.noteType || 'notes',
      summary: n.summary || '',
      body: n.body || '',
      pdfUrl: n.pdfUrl || '',
      thumbnailUrl: n.thumbnailUrl || '',
      accessType: n.accessType || 'free',
    });
  }

  async function saveEditNote(e: React.FormEvent) {
    e.preventDefault();
    if (!editNoteId) return;
    setErr(null);
    try {
      await authed(`/admin/cms/notes/${editNoteId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...editNoteForm,
          title: editNoteForm.title.trim(),
          pdfUrl: editNoteForm.pdfUrl.trim(),
          thumbnailUrl: editNoteForm.thumbnailUrl.trim(),
        }),
      });
      setEditNoteId(null);
      notify('Study material updated!');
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
        body: JSON.stringify({
          title: bookForm.title.trim(),
          examId: bookForm.examId || undefined,
          bookCategory: bookForm.bookCategory || undefined,
          badgeLabel: bookForm.badgeLabel.trim() || undefined,
          isFeatured: bookForm.isFeatured,
          author: bookForm.author.trim() || undefined,
          description: bookForm.description.trim() || undefined,
          pages: Number(bookForm.pages || 0),
          pdfUrl: bookForm.pdfUrl.trim() || undefined,
          coverUrl: bookForm.coverUrl.trim() || undefined,
          originalPricePaise: Math.max(0, Math.round(Number(bookForm.originalPriceRupees || 0) * 100)),
          pricePaise: bookForm.accessType === 'free' ? 0 : Math.max(0, Math.round(Number(bookForm.priceRupees || 0) * 100)),
          validityLabel: bookForm.validityLabel.trim() || undefined,
          accessType: bookForm.accessType,
          allowDownload: bookForm.allowDownload,
        }),
      });
      setBookForm({
        title: '',
        examId: '',
        bookCategory: bookForm.bookCategory,
        badgeLabel: '',
        isFeatured: false,
        author: '',
        description: '',
        pages: '100',
        pdfUrl: '',
        coverUrl: '',
        originalPriceRupees: '',
        priceRupees: '0',
        validityLabel: '',
        accessType: 'free',
        allowDownload: true,
      });
      setBookUploadedName('');
      notify('Digital book published!');
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  function openEditBook(b: any) {
    setEditBookId(b.id);
    setEditBookForm({
      title: b.title || '',
      examId: b.examId || '',
      bookCategory: b.bookCategory || 'railway',
      badgeLabel: b.badgeLabel || '',
      isFeatured: Boolean(b.isFeatured),
      author: b.author || '',
      description: b.description || '',
      pages: String(b.pages || 0),
      pdfUrl: b.pdfUrl || '',
      coverUrl: b.coverUrl || '',
      originalPriceRupees: b.originalPricePaise ? String(Math.round(Number(b.originalPricePaise) / 100)) : '',
      priceRupees: String(Math.round(Number(b.pricePaise || 0) / 100)),
      validityLabel: b.validityLabel || '',
      accessType: b.accessType || 'free',
      allowDownload: Boolean(b.allowDownload),
    });
  }

  async function saveEditBook(e: React.FormEvent) {
    e.preventDefault();
    if (!editBookId) return;
    setErr(null);
    try {
      await authed(`/admin/cms/books/${editBookId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editBookForm.title.trim(),
          examId: editBookForm.examId,
          bookCategory: editBookForm.bookCategory,
          badgeLabel: editBookForm.badgeLabel.trim(),
          isFeatured: editBookForm.isFeatured,
          author: editBookForm.author.trim(),
          description: editBookForm.description.trim(),
          pages: Number(editBookForm.pages || 0),
          pdfUrl: editBookForm.pdfUrl.trim(),
          coverUrl: editBookForm.coverUrl.trim(),
          originalPricePaise: Math.max(0, Math.round(Number(editBookForm.originalPriceRupees || 0) * 100)),
          pricePaise: editBookForm.accessType === 'free' ? 0 : Math.max(0, Math.round(Number(editBookForm.priceRupees || 0) * 100)),
          validityLabel: editBookForm.validityLabel.trim(),
          accessType: editBookForm.accessType,
          allowDownload: editBookForm.allowDownload,
        }),
      });
      setEditBookId(null);
      notify('Book updated!');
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
          {mode === 'notes' ? (
            <><FileText className="h-6 w-6 text-primary" /> Study Notes Upload (PDF / Word)</>
          ) : mode === 'ebooks' ? (
            <><BookOpen className="h-6 w-6 text-accent" /> E-Books &amp; Digital Books Upload (In-App PDF Only)</>
          ) : (
            <><BookOpen className="h-6 w-6 text-primary" /> Study Notes &amp; E-Books CMS</>
          )}
        </h2>
        <p className="text-xs text-ink-muted">
          {mode === 'notes'
            ? 'PDF (.pdf) ya Word (.doc / .docx) study notes, formula sheets, aur revision capsules upload karein (max 10 MB).'
            : mode === 'ebooks'
            ? 'E-Books PDF upload karein (max 10 MB) — website & app ke andar hi khulenge aur offline save honge, bahar download nahi hoga.'
            : 'Alag-alag tabs se Study Notes aur E-Books upload aur manage karein.'}
        </p>
      </div>
      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {mode === 'tabs' && (
        <div className="flex gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === 'notes'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-white text-ink-muted hover:bg-slate-50 dark:bg-slate-900'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> Study Notes ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ebooks')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === 'ebooks'
                ? 'bg-accent text-white shadow-sm'
                : 'bg-white text-ink-muted hover:bg-slate-50 dark:bg-slate-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> E-Books &amp; Books ({books.length})
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* Study Notes */}
        {showNotes && (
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
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-800/40">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                {noteForm.thumbnailUrl ? (
                  <>
                    <img src={resolveMediaUrl(noteForm.thumbnailUrl)} alt="Note cover" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => setNoteForm({ ...noteForm, thumbnailUrl: '' })} className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/75 p-0.5 text-white" aria-label="Remove image">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </>
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-primary/50 bg-white px-2.5 py-1 text-[11px] font-bold text-primary dark:bg-slate-900">
                  {uploadingNoteImg ? <><Loader2 className="h-3 w-3 animate-spin" /> Uploading…</> : <><ImagePlus className="h-3 w-3" /> Upload Cover Image</>}
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={uploadingNoteImg} onChange={(e) => { handleNoteImageUpload(e.target.files?.[0], false); e.currentTarget.value = ''; }} />
                </label>
                <input placeholder="Or paste image URL (optional)" value={noteForm.thumbnailUrl} onChange={(e) => setNoteForm({ ...noteForm, thumbnailUrl: e.target.value })} className="w-full rounded-lg border bg-white px-2.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900" />
              </div>
            </div>
            <button type="submit" disabled={uploadingNoteFile || uploadingNoteImg} className="w-full rounded-lg bg-primary py-2 text-xs font-bold text-white disabled:opacity-60">Publish Study Note</button>
          </form>

          <div className="space-y-2 pt-2">
            {paginatedNotes.map((n) => (
              <div key={n.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                <div className="flex min-w-0 items-center gap-2.5">
                  {n.thumbnailUrl ? (
                    <img src={resolveMediaUrl(n.thumbnailUrl)} alt={n.title} className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-primary dark:bg-slate-800">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-bold">{n.title}</p>
                    <p className="text-ink-muted">{n.examShort ? `${n.examShort} · ` : ''}{n.noteType} · {n.accessType} · {n.status}</p>
                  </div>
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
                  <button type="button" onClick={() => openEditNote(n)} className="rounded border border-primary/40 bg-primary/5 px-2 py-1 text-[10px] font-bold text-primary" title="Edit">
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button type="button" onClick={() => toggleNoteStatus(n)} className="rounded border px-2 py-1 text-[10px] font-bold">
                    {n.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => setDelTarget({ type: 'note', id: n.id, title: n.title })} className="rounded border border-red-200 px-2 py-1 text-danger">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            <PaginationBar
              page={notesPage}
              pageSize={listPageSize}
              totalItems={notes.length}
              onPageChange={setNotesPage}
              compact
              label="notes"
            />
          </div>
        </section>
        )}

        {/* E-Books & Digital Books (In-App PDF Only) */}
        {showBooks && (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-base font-bold"><BookOpen className="h-4 w-4 text-accent" /> E-Books &amp; Digital Books (In-App PDF Only)</h3>
          <form onSubmit={createBook} className="space-y-2.5">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-accent/40 bg-teal-50/40 px-4 py-4 text-center text-xs transition hover:border-accent dark:bg-slate-800/40">
              {uploadingBookFile ? (
                <span className="flex items-center gap-2 font-bold text-accent">
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading E-Book PDF...
                </span>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-accent" />
                  <span className="mt-1 font-bold text-accent">Upload E-Book PDF (.pdf recommended)</span>
                  <span className="text-[10px] text-ink-muted">Max 10 MB · Opens &amp; saves offline strictly inside Website/App</span>
                </>
              )}
              <input
                type="file"
                accept=".pdf,application/pdf"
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
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select value={bookForm.bookCategory} onChange={(e) => setBookForm({ ...bookForm, bookCategory: e.target.value })} className="rounded-lg border px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {BOOK_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <input placeholder="Badge (e.g. COMBO, NEW, FREE)" value={bookForm.badgeLabel} onChange={(e) => setBookForm({ ...bookForm, badgeLabel: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <select value={bookForm.accessType} onChange={(e) => setBookForm({ ...bookForm, accessType: e.target.value, ...(e.target.value === 'free' ? { priceRupees: '0' } : {}) })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <option value="free">Free</option>
                <option value="paid">Paid Book</option>
                <option value="pass">Pass / Premium</option>
              </select>
              <label className="flex items-center gap-1.5 font-semibold">
                <input type="checkbox" checked={bookForm.isFeatured} onChange={(e) => setBookForm({ ...bookForm, isFeatured: e.target.checked })} />
                Trending / Featured
              </label>
              <label className="flex items-center gap-1.5 font-semibold">
                <input type="checkbox" checked={bookForm.allowDownload} onChange={(e) => setBookForm({ ...bookForm, allowDownload: e.target.checked })} />
                Allow In-App Offline Save (no external download)
              </label>
            </div>
            <BatchPricingFields
              title={bookForm.title}
              thumbnailUrl={bookForm.coverUrl}
              originalPriceRupees={bookForm.originalPriceRupees}
              priceRupees={bookForm.priceRupees}
              validityLabel={bookForm.validityLabel}
              isFree={bookForm.accessType === 'free'}
              onFreeToggle={(nextIsFree) => setBookForm((p) => ({ ...p, accessType: nextIsFree ? 'free' : (p.accessType === 'pass' ? 'pass' : 'paid') }))}
              labelPrefix="Book Cover"
              onChange={(patch) =>
                setBookForm((p) => ({
                  ...p,
                  ...(patch.thumbnailUrl !== undefined ? { coverUrl: patch.thumbnailUrl } : {}),
                  ...(patch.originalPriceRupees !== undefined ? { originalPriceRupees: patch.originalPriceRupees } : {}),
                  ...(patch.priceRupees !== undefined ? { priceRupees: patch.priceRupees } : {}),
                  ...(patch.validityLabel !== undefined ? { validityLabel: patch.validityLabel } : {}),
                }))
              }
              onError={setErr}
            />
            <button type="submit" disabled={uploadingBookFile} className="w-full rounded-lg bg-accent py-2 text-xs font-bold text-white disabled:opacity-60">Publish Book</button>
          </form>

          <div className="space-y-2 pt-2">
            {paginatedBooks.map((b) => {
              const pct = computeDiscountPercent(b.originalPricePaise, b.pricePaise);
              const isFree = b.accessType === 'free' || Number(b.pricePaise || 0) === 0;
              return (
                <div key={b.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {b.coverUrl ? (
                      <img src={resolveMediaUrl(b.coverUrl)} alt={b.title} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[9px] font-bold uppercase text-slate-500 dark:bg-slate-800">
                        {b.bookCategory || 'BOOK'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold">{b.title}</p>
                      <p className="text-[11px] text-ink-muted">
                        {(b.bookCategory || b.examShort || 'General').toUpperCase()} · {b.author || 'Faculty'} ·{' '}
                        <span className={`font-bold ${isFree ? 'text-emerald-600' : 'text-ink dark:text-white'}`}>
                          {isFree ? 'FREE' : formatINR(b.pricePaise)}
                        </span>
                        {pct > 0 && <span className="ml-1 font-bold text-emerald-600">↓{pct}%</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {b.pdfUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewBook(b)}
                        className="rounded border px-2 py-1 text-[10px] font-bold text-accent hover:bg-teal-50 dark:hover:bg-slate-800"
                        title="Preview E-Book in app reader"
                      >
                        <BookOpen className="h-3 w-3" />
                      </button>
                    )}
                    <button type="button" onClick={() => openEditBook(b)} className="rounded border border-primary/40 bg-primary/5 px-2 py-1 text-[10px] font-bold text-primary" title="Edit">
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button type="button" onClick={() => toggleBookStatus(b)} className="rounded border px-2 py-1 text-[10px] font-bold">
                      {b.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button type="button" onClick={() => setDelTarget({ type: 'book', id: b.id, title: b.title })} className="rounded border border-red-200 px-2 py-1 text-danger">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
            <PaginationBar
              page={booksPage}
              pageSize={listPageSize}
              totalItems={books.length}
              onPageChange={setBooksPage}
              compact
              label="e-books"
            />
          </div>
        </section>
        )}
      </div>

      {showNotes && (
      <InlineEditCard open={Boolean(editNoteId)} title="Edit Study Material (Image / Name / PDF)" onClose={() => setEditNoteId(null)}>
        <form onSubmit={saveEditNote} className="space-y-3 text-xs">
          <input required placeholder="Study material title *" value={editNoteForm.title} onChange={(e) => setEditNoteForm({ ...editNoteForm, title: e.target.value })} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select value={editNoteForm.examId} onChange={(e) => setEditNoteForm({ ...editNoteForm, examId: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
              <option value="">All Exams</option>
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
            <select value={editNoteForm.noteType} onChange={(e) => setEditNoteForm({ ...editNoteForm, noteType: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
              <option value="notes">Notes</option>
              <option value="revision">Revision</option>
              <option value="formulas">Formula Sheet</option>
            </select>
            <select value={editNoteForm.accessType} onChange={(e) => setEditNoteForm({ ...editNoteForm, accessType: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
              <option value="free">Free</option>
              <option value="pass">Pass / Premium</option>
            </select>
          </div>
          <input placeholder="Summary" value={editNoteForm.summary} onChange={(e) => setEditNoteForm({ ...editNoteForm, summary: e.target.value })} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          <textarea rows={2} placeholder="Preview / key points" value={editNoteForm.body} onChange={(e) => setEditNoteForm({ ...editNoteForm, body: e.target.value })} className="w-full rounded-lg border p-2 dark:border-slate-700 dark:bg-slate-800" />
          <input placeholder="PDF / Word URL" value={editNoteForm.pdfUrl} onChange={(e) => setEditNoteForm({ ...editNoteForm, pdfUrl: e.target.value })} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-800/40">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              {editNoteForm.thumbnailUrl ? (
                <img src={resolveMediaUrl(editNoteForm.thumbnailUrl)} alt="Note cover" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-primary/50 bg-white px-2.5 py-1 text-[11px] font-bold text-primary dark:bg-slate-900">
                {uploadingNoteImg ? <><Loader2 className="h-3 w-3 animate-spin" /> Uploading…</> : <><ImagePlus className="h-3 w-3" /> Upload Cover Image</>}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={uploadingNoteImg} onChange={(e) => { handleNoteImageUpload(e.target.files?.[0], true); e.currentTarget.value = ''; }} />
              </label>
              <input placeholder="Or paste image URL" value={editNoteForm.thumbnailUrl} onChange={(e) => setEditNoteForm({ ...editNoteForm, thumbnailUrl: e.target.value })} className="w-full rounded-lg border bg-white px-2.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditNoteId(null)} className="rounded-lg border px-4 py-2 font-bold">Cancel</button>
            <button type="submit" className="rounded-lg bg-primary px-5 py-2 font-bold text-white">Save Changes</button>
          </div>
        </form>
      </InlineEditCard>
      )}

      {showBooks && (
      <InlineEditCard open={Boolean(editBookId)} title="Edit Book Cover / Category / Price / Offer" onClose={() => setEditBookId(null)}>
        <form onSubmit={saveEditBook} className="space-y-3 text-xs">
          <input required placeholder="Book title *" value={editBookForm.title} onChange={(e) => setEditBookForm({ ...editBookForm, title: e.target.value })} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select value={editBookForm.bookCategory} onChange={(e) => setEditBookForm({ ...editBookForm, bookCategory: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
              {BOOK_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <select value={editBookForm.examId} onChange={(e) => setEditBookForm({ ...editBookForm, examId: e.target.value })} className="rounded-lg border px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
              <option value="">All Exams</option>
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
            <input placeholder="Badge (COMBO / NEW)" value={editBookForm.badgeLabel} onChange={(e) => setEditBookForm({ ...editBookForm, badgeLabel: e.target.value })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Author" value={editBookForm.author} onChange={(e) => setEditBookForm({ ...editBookForm, author: e.target.value })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            <input type="number" placeholder="Pages" value={editBookForm.pages} onChange={(e) => setEditBookForm({ ...editBookForm, pages: e.target.value })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <textarea rows={2} placeholder="Description" value={editBookForm.description} onChange={(e) => setEditBookForm({ ...editBookForm, description: e.target.value })} className="w-full rounded-lg border p-2 dark:border-slate-700 dark:bg-slate-800" />
          <input placeholder="PDF / Word URL" value={editBookForm.pdfUrl} onChange={(e) => setEditBookForm({ ...editBookForm, pdfUrl: e.target.value })} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select value={editBookForm.accessType} onChange={(e) => setEditBookForm({ ...editBookForm, accessType: e.target.value, ...(e.target.value === 'free' ? { priceRupees: '0' } : {}) })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
              <option value="free">Free</option>
              <option value="paid">Paid Book</option>
              <option value="pass">Pass / Premium</option>
            </select>
            <label className="flex items-center gap-1.5 font-semibold">
              <input type="checkbox" checked={editBookForm.isFeatured} onChange={(e) => setEditBookForm({ ...editBookForm, isFeatured: e.target.checked })} />
              Trending / Featured
            </label>
            <label className="flex items-center gap-1.5 font-semibold">
              <input type="checkbox" checked={editBookForm.allowDownload} onChange={(e) => setEditBookForm({ ...editBookForm, allowDownload: e.target.checked })} />
              Allow In-App Offline Save (no external download)
            </label>
          </div>
          <BatchPricingFields
            title={editBookForm.title}
            thumbnailUrl={editBookForm.coverUrl}
            originalPriceRupees={editBookForm.originalPriceRupees}
            priceRupees={editBookForm.priceRupees}
            validityLabel={editBookForm.validityLabel}
            isFree={editBookForm.accessType === 'free'}
            onFreeToggle={(nextIsFree) => setEditBookForm((p) => ({ ...p, accessType: nextIsFree ? 'free' : (p.accessType === 'pass' ? 'pass' : 'paid') }))}
            labelPrefix="Book Cover"
            onChange={(patch) =>
              setEditBookForm((p) => ({
                ...p,
                ...(patch.thumbnailUrl !== undefined ? { coverUrl: patch.thumbnailUrl } : {}),
                ...(patch.originalPriceRupees !== undefined ? { originalPriceRupees: patch.originalPriceRupees } : {}),
                ...(patch.priceRupees !== undefined ? { priceRupees: patch.priceRupees } : {}),
                ...(patch.validityLabel !== undefined ? { validityLabel: patch.validityLabel } : {}),
              }))
            }
            onError={setErr}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditBookId(null)} className="rounded-lg border px-4 py-2 font-bold">Cancel</button>
            <button type="submit" className="rounded-lg bg-primary px-5 py-2 font-bold text-white">Save Changes</button>
          </div>
        </form>
      </InlineEditCard>
      )}

      <ConfirmationDialog
        open={Boolean(delTarget)}
        title={`Delete ${delTarget?.type === 'note' ? 'Study Note' : 'E-Book'}`}
        message={`Remove "${delTarget?.title}"? Students will no longer see it.`}
        onConfirm={confirmDelete}
        onCancel={() => setDelTarget(null)}
      />

      <InAppEbookReader
        open={Boolean(previewBook)}
        book={previewBook}
        onClose={() => setPreviewBook(null)}
      />
    </div>
  );
}
