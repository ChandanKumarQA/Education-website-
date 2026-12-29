'use client';

import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, FileText, Trash2 } from 'lucide-react';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import { authed } from '@/services/api';

export default function AdminLibraryCmsPage() {
  const [notes, setNotes] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [delTarget, setDelTarget] = useState<{ type: 'note' | 'book'; id: string; title: string } | null>(null);

  const [noteForm, setNoteForm] = useState({ title: '', noteType: 'notes', summary: '', body: '', pdfUrl: '', accessType: 'free' });
  const [bookForm, setBookForm] = useState({ title: '', author: '', description: '', pages: '100', pdfUrl: '', accessType: 'free', allowDownload: false });

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function load() {
    setErr(null);
    try {
      const [n, b] = await Promise.all([
        authed<any[]>('/admin/v2/notes'),
        authed<any[]>('/admin/v2/books'),
      ]);
      setNotes(n);
      setBooks(b);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createNote(e: React.FormEvent) {
    e.preventDefault();
    await authed('/admin/v2/notes', { method: 'POST', body: JSON.stringify(noteForm) });
    setNoteForm({ title: '', noteType: 'notes', summary: '', body: '', pdfUrl: '', accessType: 'free' });
    notify('Study note published!');
    load();
  }

  async function createBook(e: React.FormEvent) {
    e.preventDefault();
    await authed('/admin/v2/books', {
      method: 'POST',
      body: JSON.stringify({ ...bookForm, pages: Number(bookForm.pages || 0) }),
    });
    setBookForm({ title: '', author: '', description: '', pages: '100', pdfUrl: '', accessType: 'free', allowDownload: false });
    notify('Digital book added!');
    load();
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
          <BookOpen className="h-6 w-6 text-primary" /> Study Notes, Books & PDFs CMS
        </h2>
        <p className="text-xs text-ink-muted">Manage revision notes, formula sheets, digital books, and PDF access permissions.</p>
      </div>
      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Study Notes */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-base font-bold"><FileText className="h-4 w-4 text-primary" /> Study Notes</h3>
          <form onSubmit={createNote} className="space-y-2">
            <input required placeholder="Note title" value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <select value={noteForm.noteType} onChange={(e) => setNoteForm({ ...noteForm, noteType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="notes">Notes</option>
                <option value="revision">Revision</option>
                <option value="formulas">Formula Sheet</option>
              </select>
              <select value={noteForm.accessType} onChange={(e) => setNoteForm({ ...noteForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="free">Free</option>
                <option value="pass">Pass / Premium</option>
              </select>
            </div>
            <input placeholder="Summary" value={noteForm.summary} onChange={(e) => setNoteForm({ ...noteForm, summary: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <textarea rows={3} placeholder="Note body / revision points" value={noteForm.body} onChange={(e) => setNoteForm({ ...noteForm, body: e.target.value })} className="w-full rounded-lg border p-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="Optional PDF HTTPS URL" value={noteForm.pdfUrl} onChange={(e) => setNoteForm({ ...noteForm, pdfUrl: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <button type="submit" className="w-full rounded-lg bg-primary py-2 text-xs font-bold text-white">Add Study Note</button>
          </form>
          <div className="space-y-2 pt-2">
            {notes.map((n) => (
              <div key={n.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                <div className="min-w-0">
                  <p className="truncate font-bold">{n.title}</p>
                  <p className="text-ink-muted">{n.noteType} · {n.accessType} · {n.status}</p>
                </div>
                <div className="flex gap-1.5">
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
          <h3 className="flex items-center gap-2 text-base font-bold"><BookOpen className="h-4 w-4 text-accent" /> Digital Books & PDFs</h3>
          <form onSubmit={createBook} className="space-y-2">
            <input required placeholder="Book title" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Author" value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input type="number" placeholder="Pages" value={bookForm.pages} onChange={(e) => setBookForm({ ...bookForm, pages: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <textarea rows={2} placeholder="Description" value={bookForm.description} onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })} className="w-full rounded-lg border p-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="PDF HTTPS URL" value={bookForm.pdfUrl} onChange={(e) => setBookForm({ ...bookForm, pdfUrl: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <div className="flex items-center justify-between gap-2 text-xs">
              <select value={bookForm.accessType} onChange={(e) => setBookForm({ ...bookForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <option value="free">Free</option>
                <option value="pass">Pass / Premium</option>
              </select>
              <label className="flex items-center gap-1.5 font-semibold">
                <input type="checkbox" checked={bookForm.allowDownload} onChange={(e) => setBookForm({ ...bookForm, allowDownload: e.target.checked })} />
                Allow PDF Download
              </label>
            </div>
            <button type="submit" className="w-full rounded-lg bg-accent py-2 text-xs font-bold text-white">Add Book</button>
          </form>
          <div className="space-y-2 pt-2">
            {books.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                <div className="min-w-0">
                  <p className="truncate font-bold">{b.title}</p>
                  <p className="text-ink-muted">{b.author} · {b.pages}p · {b.accessType} · {b.status}</p>
                </div>
                <div className="flex gap-1.5">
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
        title={`Delete ${delTarget?.type}`}
        message={`Soft-delete "${delTarget?.title}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDelTarget(null)}
      />
    </div>
  );
}
