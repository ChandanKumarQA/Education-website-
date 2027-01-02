'use client';

import { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  DownloadCloud,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { API_BASE, authed, getAccessToken, getStoredUser } from '@/services/api';
import {
  getEbookOffline,
  removeEbookOffline,
  saveEbookOffline,
} from '@/lib/ebookOfflineStore';

export interface InAppEbookReaderProps {
  open: boolean;
  book: {
    id: string;
    title: string;
    author?: string | null;
    coverUrl?: string | null;
    bookCategory?: string | null;
    allowDownload?: boolean;
  } | null;
  onClose: () => void;
  onOfflineChanged?: () => void;
}

/**
 * Protected In-App E-Book PDF Reader.
 * - Fetches PDF via Authorization header and renders via blob URL with #toolbar=0&navpanes=0.
 * - Never opens an external browser tab or exposes raw downloadable file links.
 * - "Save Offline in App" stores the PDF strictly inside IndexedDB (never OS Downloads folder).
 */
export default function InAppEbookReader({
  open,
  book,
  onClose,
  onOfflineChanged,
}: InAppEbookReaderProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingOffline, setSavingOffline] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [sourceLabel, setSourceLabel] = useState<'online' | 'offline'>('online');
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bookmarkPage, setBookmarkPage] = useState('1');

  const user = typeof window !== 'undefined' ? getStoredUser() : null;
  const watermarkText = user
    ? `${user.fullName || 'EngineersGuru'} · ${user.email || user.mobile || ''}`
    : 'EngineersGuru E-Book · In-App Only';

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  useEffect(() => {
    if (!open || !book) return;
    let active = true;
    let createdUrl: string | null = null;

    setErr(null);
    setBlobUrl(null);
    setPdfBlob(null);
    setLoading(true);

    (async () => {
      try {
        // Check if already saved inside app offline store
        const offline = await getEbookOffline(book.id).catch(() => null);
        if (active) setSavedOffline(Boolean(offline));

        // Load reading progress when signed in
        const token = getAccessToken();
        if (token) {
          authed<any>(`/books/${book.id}`)
            .then((d) => {
              if (active && d?.lastPage) setBookmarkPage(String(d.lastPage));
            })
            .catch(() => {});
        }

        // Try streaming fresh PDF from protected server endpoint; fallback to offline copy if offline
        try {
          const res = await fetch(`${API_BASE}/books/${encodeURIComponent(book.id)}/pdf`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            cache: 'no-store',
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            const httpErr: any = new Error(body.message || `Unable to open E-Book (${res.status})`);
            httpErr.status = res.status;
            throw httpErr;
          }
          const fetchedBlob = await res.blob();
          if (!active) return;
          createdUrl = URL.createObjectURL(fetchedBlob);
          setPdfBlob(fetchedBlob);
          setBlobUrl(createdUrl);
          setSourceLabel('online');
        } catch (netErr: any) {
          // Do not bypass server access revocation (401/403) using a cached offline copy.
          if (offline?.blob && netErr?.status !== 401 && netErr?.status !== 403) {
            if (!active) return;
            createdUrl = URL.createObjectURL(offline.blob);
            setPdfBlob(offline.blob);
            setBlobUrl(createdUrl);
            setSourceLabel('offline');
          } else {
            throw netErr;
          }
        }
      } catch (e: any) {
        if (active) setErr(e?.message || 'Unable to load E-Book PDF.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [open, book?.id]);

  // Block Ctrl/Cmd+S and Ctrl/Cmd+P shortcuts while reader is open
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        notify('External download & print disabled — read inside app only.');
      }
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !book) return null;

  async function handleSaveOffline() {
    if (!book || !pdfBlob) return;
    setSavingOffline(true);
    try {
      await saveEbookOffline(
        {
          id: book.id,
          title: book.title,
          author: book.author,
          coverUrl: book.coverUrl,
          bookCategory: book.bookCategory,
        },
        pdfBlob,
      );
      setSavedOffline(true);
      onOfflineChanged?.();
      notify('Saved offline inside app (not in device Downloads).');
    } catch (e: any) {
      setErr(e?.message || 'Could not save E-Book offline.');
    } finally {
      setSavingOffline(false);
    }
  }

  async function handleRemoveOffline() {
    if (!book) return;
    await removeEbookOffline(book.id);
    setSavedOffline(false);
    onOfflineChanged?.();
    notify('Removed offline copy from app.');
  }

  async function saveBookmark() {
    if (!book || !getAccessToken()) {
      notify('Login to save reading bookmark.');
      return;
    }
    const page = Math.max(1, parseInt(bookmarkPage, 10) || 1);
    try {
      await authed(`/books/${book.id}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ lastPage: page }),
      });
      notify(`Saved bookmark at page ${page}.`);
    } catch (e: any) {
      notify(e?.message || 'Could not save bookmark.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950/95 text-white select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              <ShieldCheck className="h-3 w-3" /> IN-APP E-BOOK READER
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
              <Lock className="h-2.5 w-2.5" /> External Download Disabled
            </span>
            {sourceLabel === 'offline' && (
              <span className="rounded-full bg-indigo-500/30 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                Reading Offline Copy
              </span>
            )}
          </div>
          <h2 className="mt-1 truncate text-sm font-extrabold">{book.title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Page Bookmark */}
          <div className="hidden items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] sm:flex">
            <Bookmark className="h-3.5 w-3.5 text-amber-400" />
            <input
              type="number"
              min={1}
              value={bookmarkPage}
              onChange={(e) => setBookmarkPage(e.target.value)}
              className="w-12 bg-transparent text-center text-xs text-white outline-none"
              aria-label="Bookmark page"
            />
            <button type="button" onClick={saveBookmark} className="rounded bg-slate-700 px-2 py-0.5 text-[10px] font-bold hover:bg-primary">
              Save
            </button>
          </div>

          {/* Save Offline in App (IndexedDB — NOT OS Downloads!) */}
          {book.allowDownload !== false && pdfBlob && (
            savedOffline ? (
              <button
                type="button"
                onClick={handleRemoveOffline}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-red-500/20 hover:text-red-200"
                title="Remove offline copy stored inside app"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Saved in App <Trash2 className="h-3 w-3 opacity-80" />
              </button>
            ) : (
              <button
                type="button"
                disabled={savingOffline}
                onClick={handleSaveOffline}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-60"
              >
                {savingOffline ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DownloadCloud className="h-3.5 w-3.5" />}
                Save Offline in App
              </button>
            )
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700"
            aria-label="Close E-Book Reader"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Reader Body */}
      <div className="relative flex-1 overflow-hidden bg-slate-900">
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-slate-300">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <span>Loading E-Book securely inside app…</span>
          </div>
        ) : err ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <Lock className="h-10 w-10 text-amber-400" />
            <p className="max-w-md text-sm font-bold text-white">{err}</p>
            <button type="button" onClick={onClose} className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white">
              Close Reader
            </button>
          </div>
        ) : blobUrl ? (
          <>
            <iframe
              src={`${blobUrl}#toolbar=0&navpanes=0&scrollbar=1`}
              title={book.title}
              className="h-full w-full bg-white"
            />
            {/* Subtle non-blocking watermark overlay */}
            <div className="pointer-events-none fixed inset-0 top-16 flex items-center justify-center overflow-hidden opacity-[0.07]">
              <p
                style={{ transform: 'rotate(-24deg)' }}
                className="whitespace-nowrap text-2xl font-black tracking-widest text-slate-900 sm:text-4xl"
              >
                {watermarkText}
              </p>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
