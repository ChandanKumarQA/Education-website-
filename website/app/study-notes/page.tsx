'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, ExternalLink, FileText, Lock, Search } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { API_BASE, api, getAccessToken, resolveMediaUrl } from '@/services/api';

export default function StudyNotesPage() {
  const [notes, setNotes] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [examFilter, setExamFilter] = useState('');
  const [q, setQ] = useState('');
  const [viewMode, setViewMode] = useState<'pdf' | 'text'>('pdf');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (typeFilter) qs.set('type', typeFilter);
    api<any[]>(`/notes${qs.toString() ? `?${qs}` : ''}`)
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        setNotes(list);
      })
      .catch(() => setNotes([]))
      .finally(() => setLoading(false));
  }, [typeFilter]);

  const examOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of notes) {
      if (n.examId && n.examName) map.set(n.examId, n.examShort || n.examName);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const term = q.trim().toLowerCase();
    return notes.filter((n) => {
      if (examFilter && n.examId !== examFilter) return false;
      if (!term) return true;
      return (
        String(n.title || '').toLowerCase().includes(term) ||
        String(n.summary || '').toLowerCase().includes(term) ||
        String(n.examName || '').toLowerCase().includes(term) ||
        String(n.examShort || '').toLowerCase().includes(term)
      );
    });
  }, [notes, examFilter, q]);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, examFilter, q]);

  const paginatedNotes = useMemo(
    () => filteredNotes.slice((page - 1) * pageSize, page * pageSize),
    [filteredNotes, page],
  );

  async function openNote(id: string) {
    const detail = await api<any>(`/notes/${id}`, { token: getAccessToken() }).catch(() => null);
    if (detail) {
      setSelected(detail);
      setViewMode(detail.locked ? 'text' : 'pdf');
    }
  }

  const pdfViewUrl = selected ? `${API_BASE}/notes/${selected.id}/pdf` : '';
  const pdfDownloadUrl = selected ? `${API_BASE}/notes/${selected.id}/pdf?download=1` : '';

  return (
    <AppShell>
      <div className="space-y-5 pb-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold">
              <FileText className="h-6 w-6 text-primary" /> Study Notes &amp; Formula Sheet PDFs
            </h1>
            <p className="text-sm text-ink-muted">
              GATE (EC, CS, CE, ME, EE, IN), SSC JE, SSC CGL/CHSL, RRB JE, Banking, Teaching, UPSC, NEET &amp; sabhi exams ke printable PDF notes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search GATE EC, SSC JE, formulas..."
                className="w-56 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Exams ({examOptions.length})</option>
              {examOptions.map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Types</option>
              <option value="formulas">Formula Sheets</option>
              <option value="revision">Revision Notes</option>
              <option value="notes">Subject Notes</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}
              </div>
            ) : filteredNotes.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
                No study notes match your filter.
              </p>
            ) : (
              <>
              <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
              {paginatedNotes.map((n) => {
                const isSelected = selected?.id === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openNote(n.id)}
                    className={`w-full rounded-xl border p-4 text-left shadow-card transition ${
                      isSelected
                        ? 'border-primary bg-primary/5 dark:bg-primary/10'
                        : 'border-slate-200 bg-white hover:border-primary/50 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {n.thumbnailUrl && (
                        <img src={resolveMediaUrl(n.thumbnailUrl)} alt={n.title} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {n.examShort && (
                              <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-primary dark:bg-primary/20 dark:text-indigo-200">
                                {n.examShort}
                              </span>
                            )}
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">
                              {n.noteType}
                            </span>
                            <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                              PDF
                            </span>
                          </div>
                          {n.accessType !== 'free' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-accent">
                              <Lock className="h-3 w-3" /> PASS
                            </span>
                          )}
                        </div>
                        <h2 className="mt-2 text-sm font-bold">{n.title}</h2>
                        {n.summary && <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{n.summary}</p>}
                      </div>
                    </div>
                  </button>
                );
              })}
              </div>
              <PaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={filteredNotes.length}
                onPageChange={setPage}
                compact
                label="notes"
              />
              </>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            {!selected ? (
              <div className="flex h-96 flex-col items-center justify-center text-center text-ink-muted">
                <FileText className="h-12 w-12 text-slate-300" />
                <p className="mt-3 text-sm font-bold">Select any exam note on the left</p>
                <p className="mt-1 text-xs">Preview PDF inline or download straight to your device.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold">{selected.title}</h2>
                    {selected.examName && <p className="text-xs font-semibold text-primary">{selected.examName}</p>}
                  </div>
                  {!selected.locked && (
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={pdfViewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold hover:border-primary dark:border-slate-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Open PDF
                      </a>
                      <a
                        href={pdfDownloadUrl}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        <Download className="h-3.5 w-3.5" /> Download PDF
                      </a>
                    </div>
                  )}
                </div>

                {!selected.locked && (
                  <div className="flex gap-2 border-b border-slate-100 pb-2 text-xs dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setViewMode('pdf')}
                      className={`rounded-lg px-3 py-1 font-bold ${viewMode === 'pdf' ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                    >
                      PDF Viewer
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('text')}
                      className={`rounded-lg px-3 py-1 font-bold ${viewMode === 'text' ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                    >
                      Text View
                    </button>
                  </div>
                )}

                {selected.locked ? (
                  <div className="space-y-3">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink dark:text-slate-200">
                      {selected.body}
                    </pre>
                    <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-xs dark:border-teal-900 dark:bg-teal-950/30">
                      <p className="font-bold text-accent">This is a preview of a Pass PDF note.</p>
                      <Link href="/pass" className="mt-2 inline-block rounded-lg bg-accent px-4 py-2 font-bold text-white">
                        Unlock PDF with EngineersGuru Pass
                      </Link>
                    </div>
                  </div>
                ) : viewMode === 'pdf' ? (
                  <iframe
                    src={pdfViewUrl}
                    title={selected.title}
                    className="h-[620px] w-full rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700"
                  />
                ) : (
                  <pre className="max-h-[620px] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink dark:text-slate-200">
                    {selected.body}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
