'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Lock } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, getAccessToken } from '@/services/api';

export default function StudyNotesPage() {
  const [notes, setNotes] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [typeFilter, setTypeFilter] = useState('');

  useEffect(() => {
    api<any[]>(`/notes${typeFilter ? `?type=${typeFilter}` : ''}`)
      .then(setNotes)
      .catch(() => setNotes([]));
  }, [typeFilter]);

  async function openNote(id: string) {
    const detail = await api<any>(`/notes/${id}`, { token: getAccessToken() }).catch(() => null);
    if (detail) setSelected(detail);
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold">
              <FileText className="h-6 w-6 text-primary" /> Study Notes & Formula Sheets
            </h1>
            <p className="text-sm text-ink-muted">Topic-wise revision notes with free previews.</p>
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Types</option>
            <option value="notes">Notes</option>
            <option value="revision">Revision</option>
            <option value="formulas">Formula Sheets</option>
          </select>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            {notes.length === 0 && (
              <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
                No study notes published yet.
              </p>
            )}
            {notes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => openNote(n.id)}
                className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-card hover:border-primary dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">
                    {n.noteType}
                  </span>
                  {n.accessType !== 'free' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent">
                      <Lock className="h-3 w-3" /> PASS
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-sm font-bold">{n.title}</h2>
                <p className="mt-1 text-xs text-ink-muted">{n.summary}</p>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
            {!selected ? (
              <p className="text-sm text-ink-muted">Select a note on the left to read its content.</p>
            ) : (
              <div className="space-y-3">
                <h2 className="text-lg font-extrabold">{selected.title}</h2>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink dark:text-slate-200">
                  {selected.body}
                </pre>
                {selected.locked && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-xs dark:border-teal-900 dark:bg-teal-950/30">
                    <p className="font-bold text-accent">This is a preview of a Pass note.</p>
                    <Link href="/pass" className="mt-2 inline-block rounded-lg bg-accent px-4 py-2 font-bold text-white">
                      Unlock with PrepArena Pass
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
