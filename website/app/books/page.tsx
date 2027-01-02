'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  BookOpen,
  Crown,
  DownloadCloud,
  Library,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import BookStoreCard, { BookStoreItem, classifyBookSection } from '@/components/BookStoreCard';
import InAppEbookReader from '@/components/InAppEbookReader';
import PaginationBar from '@/components/PaginationBar';
import {
  OfflineEbookMeta,
  listOfflineEbooks,
  removeEbookOffline,
} from '@/lib/ebookOfflineStore';
import {
  api,
  authed,
  computeDiscountPercent,
  formatINR,
  getAccessToken,
  resolveMediaUrl,
} from '@/services/api';

const FILTER_TABS = [
  { key: 'all', label: 'All E-Books' },
  { key: 'gate', label: 'GATE' },
  { key: 'railway', label: 'Railway' },
  { key: 'ssc', label: 'SSC' },
  { key: 'banking', label: 'Banking' },
  { key: 'combo', label: 'Combos' },
  { key: 'current_affairs', label: 'Current Affairs' },
  { key: 'free', label: 'Free E-Books' },
  { key: 'offline', label: 'My Saved E-Books' },
];

function SectionBanner({ title, tone }: { title: string; tone: 'indigo' | 'blue' | 'teal' }) {
  const grad =
    tone === 'indigo'
      ? 'from-indigo-50 via-indigo-600 to-indigo-50 dark:from-slate-900 dark:via-indigo-600 dark:to-slate-900'
      : tone === 'blue'
        ? 'from-sky-50 via-sky-500 to-sky-50 dark:from-slate-900 dark:via-sky-600 dark:to-slate-900'
        : 'from-teal-50 via-teal-600 to-teal-50 dark:from-slate-900 dark:via-teal-600 dark:to-slate-900';
  return (
    <div className={`w-full rounded-xl bg-gradient-to-r ${grad} px-4 py-2.5 text-center shadow-sm`}>
      <h2 className="text-base font-extrabold tracking-tight text-white sm:text-xl">{title}</h2>
    </div>
  );
}

function formatBytes(bytes: number) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export default function BooksPage() {
  const [books, setBooks] = useState<BookStoreItem[]>([]);
  const [offlineBooks, setOfflineBooks] = useState<OfflineEbookMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [selectedBook, setSelectedBook] = useState<BookStoreItem | null>(null);
  const [selectedLocked, setSelectedLocked] = useState<boolean | null>(null);
  const [selectedHasPdf, setSelectedHasPdf] = useState<boolean | null>(null);
  const [readerBook, setReaderBook] = useState<{
    id: string;
    title: string;
    author?: string | null;
    coverUrl?: string | null;
    bookCategory?: string | null;
    allowDownload?: boolean;
  } | null>(null);

  const refreshOffline = useCallback(() => {
    listOfflineEbooks()
      .then((rows) => setOfflineBooks(rows))
      .catch(() => setOfflineBooks([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    api<BookStoreItem[]>('/books')
      .then((rows) => setBooks(Array.isArray(rows) ? rows : []))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));
    refreshOffline();
  }, [refreshOffline]);

  // Verify real server-side entitlement when opening Quick-View modal
  useEffect(() => {
    if (!selectedBook) {
      setSelectedLocked(null);
      setSelectedHasPdf(null);
      return;
    }
    let active = true;
    setSelectedLocked(null);
    setSelectedHasPdf(Boolean(selectedBook.hasPdf));
    const loader = getAccessToken()
      ? authed<any>(`/books/${selectedBook.id}`)
      : api<any>(`/books/${selectedBook.id}`);
    loader
      .then((d) => {
        if (!active) return;
        setSelectedLocked(Boolean(d?.locked));
        setSelectedHasPdf(Boolean(d?.hasPdf ?? selectedBook.hasPdf));
      })
      .catch(() => {
        if (active) {
          setSelectedLocked(selectedBook.accessType !== 'free');
        }
      });
    return () => {
      active = false;
    };
  }, [selectedBook]);

  const searchedBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) =>
      `${b.title} ${b.author || ''} ${b.examName || ''} ${b.examShort || ''} ${b.bookCategory || ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [books, search]);

  const searchedOffline = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return offlineBooks;
    return offlineBooks.filter((b) =>
      `${b.title} ${b.author || ''} ${b.bookCategory || ''}`.toLowerCase().includes(q),
    );
  }, [offlineBooks, search]);

  const gateBooks = useMemo(
    () => searchedBooks.filter((b) => classifyBookSection(b) === 'gate'),
    [searchedBooks],
  );
  const railwayBooks = useMemo(
    () => searchedBooks.filter((b) => classifyBookSection(b) === 'railway'),
    [searchedBooks],
  );
  const otherBooks = useMemo(
    () => searchedBooks.filter((b) => classifyBookSection(b) === 'other'),
    [searchedBooks],
  );

  const filteredBooks = useMemo(() => {
    if (activeTab === 'all') return searchedBooks;
    if (activeTab === 'gate') return gateBooks;
    if (activeTab === 'railway') return railwayBooks;
    if (activeTab === 'free') {
      return searchedBooks.filter((b) => b.accessType === 'free');
    }
    return searchedBooks.filter(
      (b) => String(b.bookCategory || '').toLowerCase() === activeTab,
    );
  }, [activeTab, searchedBooks, gateBooks, railwayBooks]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, pageSize]);

  const paginatedBooks = useMemo(
    () => filteredBooks.slice((page - 1) * pageSize, page * pageSize),
    [filteredBooks, page, pageSize],
  );

  const paginatedOffline = useMemo(
    () => searchedOffline.slice((page - 1) * pageSize, page * pageSize),
    [searchedOffline, page, pageSize],
  );

  const renderGrid = (list: BookStoreItem[], limit?: number) => {
    const items = limit ? list.slice(0, limit) : list;
    return (
      <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {items.map((b) => (
          <BookStoreCard key={b.id} book={b} onClick={() => setSelectedBook(b)} />
        ))}
      </div>
    );
  };

  async function handleRemoveOffline(id: string) {
    await removeEbookOffline(id);
    refreshOffline();
  }

  return (
    <AppShell>
      <div className="space-y-8 pb-10">
        {/* Header & Search */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold text-secondary dark:text-white">
                <Library className="h-6 w-6 text-primary" /> Books &amp; E-Books Store
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <ShieldCheck className="h-3 w-3" /> In-App Reader &amp; Offline Only
                </span>
              </h1>
              <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
                Exam-wise E-Books, PYQs &amp; handbooks for GATE, Railway (RRB NTPC / JE / ALP), SSC &amp; more. PDFs open &amp; save offline strictly inside the app.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search GATE, RRB, e-book…"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {FILTER_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  activeTab === t.key
                    ? 'bg-primary text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-ink-muted hover:border-primary hover:text-primary dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                {t.key === 'offline' && <DownloadCloud className="h-3.5 w-3.5" />}
                {t.label}
                {t.key === 'offline' && offlineBooks.length > 0 && (
                  <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${activeTab === 'offline' ? 'bg-white/25 text-white' : 'bg-emerald-100 text-emerald-700'}`}>
                    {offlineBooks.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* My Saved E-Books (In-App Offline Tab) */}
        {activeTab === 'offline' ? (
          <section className="space-y-5">
            <SectionBanner title="My Saved E-Books (In-App Offline)" tone="teal" />
            {searchedOffline.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-muted dark:border-slate-700 dark:bg-slate-900">
                <DownloadCloud className="mx-auto mb-2 h-8 w-8 text-primary/60" />
                <p className="font-semibold text-ink dark:text-white">No saved offline E-Books yet.</p>
                <p className="mt-1 text-xs">
                  Open any E-Book inside the reader and click <strong>Save Offline in App</strong>. It stays stored inside the app — never in device Downloads.
                </p>
              </div>
            ) : (
              <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {paginatedOffline.map((item) => {
                  const coverSrc = resolveMediaUrl(item.coverUrl);
                  return (
                    <div
                      key={item.id}
                      className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                        {coverSrc ? (
                          <img src={coverSrc} alt={item.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-primary">
                            <BookOpen className="h-7 w-7" />
                          </div>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <ShieldCheck className="h-2.5 w-2.5" /> Offline in App
                          </span>
                          <h3 className="mt-1 line-clamp-2 text-xs font-extrabold text-ink dark:text-white">
                            {item.title}
                          </h3>
                          <p className="text-[10px] text-ink-muted">
                            {item.author || 'EngineersGuru'} · {formatBytes(item.sizeBytes)}
                          </p>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setReaderBook({
                                id: item.id,
                                title: item.title,
                                author: item.author,
                                coverUrl: item.coverUrl,
                                bookCategory: item.bookCategory,
                                allowDownload: true,
                              })
                            }
                            className="flex-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white hover:bg-primary-dark"
                          >
                            Read Offline
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveOffline(item.id)}
                            className="rounded-lg border border-red-200 p-1.5 text-danger hover:bg-red-50 dark:border-red-900"
                            title="Remove offline copy"
                            aria-label="Remove offline copy"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <PaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={searchedOffline.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                pageSizeOptions={[12, 24, 48]}
                scrollToTop
                label="saved e-books"
              />
              </>
            )}
          </section>
        ) : loading ? (
          <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-square animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : searchedBooks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-muted dark:border-slate-700 dark:bg-slate-900">
            No E-Books found. Admin can upload GATE, Railway &amp; other E-Books from Admin → Books / Library CMS.
          </div>
        ) : activeTab === 'all' ? (
          <div className="space-y-10">
            {/* GATE E-Books Section */}
            {gateBooks.length > 0 && (
              <section className="space-y-5">
                <SectionBanner title="Trending GATE E-Books" tone="indigo" />
                {renderGrid(gateBooks, 8)}
                {gateBooks.length > 8 && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setActiveTab('gate')}
                      className="rounded-lg bg-primary px-6 py-2 text-xs font-bold text-white shadow-sm hover:bg-primary-dark"
                    >
                      View all
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Railway E-Books Section */}
            {railwayBooks.length > 0 && (
              <section className="space-y-5">
                <SectionBanner title="Trending Railway E-Books (RRB NTPC / JE / ALP)" tone="blue" />
                {renderGrid(railwayBooks, 8)}
                {railwayBooks.length > 8 && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setActiveTab('railway')}
                      className="rounded-lg bg-sky-500 px-6 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-600"
                    >
                      View all
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Other Trending E-Books */}
            {otherBooks.length > 0 && (
              <section className="space-y-5">
                <SectionBanner title="Other Trending E-Books From EngineersGuru" tone="blue" />
                {renderGrid(otherBooks)}
              </section>
            )}
          </div>
        ) : (
          <section className="space-y-5">
            <SectionBanner
              title={FILTER_TABS.find((t) => t.key === activeTab)?.label || 'E-Books'}
              tone={activeTab === 'gate' ? 'indigo' : activeTab === 'free' ? 'teal' : 'blue'}
            />
            {filteredBooks.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-ink-muted">
                No E-Books in this category yet.
              </p>
            ) : (
              <>
                {renderGrid(paginatedBooks)}
                <PaginationBar
                  page={page}
                  pageSize={pageSize}
                  totalItems={filteredBooks.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                  pageSizeOptions={[12, 24, 48]}
                  scrollToTop
                  label="e-books"
                />
              </>
            )}
          </section>
        )}
      </div>

      {/* E-Book Quick-View Modal */}
      {selectedBook && (() => {
        const isFree = selectedBook.accessType === 'free';
        const unlocked = selectedLocked === false || (selectedLocked === null && isFree);
        const hasPdf = selectedHasPdf ?? Boolean(selectedBook.hasPdf);
        const origPaise = Number(selectedBook.originalPricePaise || 0);
        const pricePaise = isFree ? 0 : Number(selectedBook.pricePaise || 0);
        const pct = selectedBook.discountPercent || computeDiscountPercent(origPaise, pricePaise);
        const coverSrc = resolveMediaUrl(selectedBook.coverUrl);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                className="absolute right-3 top-3 z-10 rounded-full bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
                <div className="aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                  {coverSrc ? (
                    <img src={coverSrc} alt={selectedBook.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center text-primary">
                      <BookOpen className="h-12 w-12" />
                      <p className="mt-2 px-4 text-center text-xs font-bold">{selectedBook.title}</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                        {selectedBook.bookCategory || selectedBook.examName || 'E-Book'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Lock className="h-2.5 w-2.5" /> In-App PDF Only
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold text-ink dark:text-white">{selectedBook.title}</h2>
                    <p className="text-xs text-ink-muted">
                      {selectedBook.author || 'EngineersGuru Faculty'}
                      {selectedBook.pages ? ` · ${selectedBook.pages} pages` : ''}
                    </p>
                    {selectedBook.description && (
                      <p className="text-xs leading-relaxed text-ink-muted">{selectedBook.description}</p>
                    )}

                    <div className="flex flex-wrap items-baseline gap-2 pt-2">
                      {isFree ? (
                        <>
                          {origPaise > 0 && (
                            <>
                              <span className="inline-flex items-center text-sm font-extrabold text-emerald-600">
                                <ArrowDown className="h-3.5 w-3.5" />100%
                              </span>
                              <span className="text-sm text-slate-400 line-through">{formatINR(origPaise)}</span>
                            </>
                          )}
                          <span className="text-xl font-black text-emerald-600">FREE</span>
                        </>
                      ) : (
                        <>
                          {pct > 0 && (
                            <span className="inline-flex items-center text-sm font-extrabold text-emerald-600">
                              <ArrowDown className="h-3.5 w-3.5" />{pct}%
                            </span>
                          )}
                          {origPaise > pricePaise && (
                            <span className="text-sm text-slate-400 line-through">{formatINR(origPaise)}</span>
                          )}
                          <span className="text-xl font-black text-ink dark:text-white">{formatINR(pricePaise)}</span>
                        </>
                      )}
                    </div>
                    {selectedBook.validityLabel && (
                      <p className="text-[11px] text-ink-muted">Validity: {selectedBook.validityLabel}</p>
                    )}
                    <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-ink-muted dark:bg-slate-800/70">
                      Opens inside the EngineersGuru reader only. Offline save keeps the copy inside this app — never in device Downloads.
                    </p>
                  </div>

                  {unlocked ? (
                    hasPdf ? (
                      <button
                        type="button"
                        onClick={() => {
                          const b = selectedBook;
                          setSelectedBook(null);
                          setReaderBook({
                            id: b.id,
                            title: b.title,
                            author: b.author,
                            coverUrl: b.coverUrl,
                            bookCategory: b.bookCategory,
                            allowDownload: b.allowDownload,
                          });
                        }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <BookOpen className="h-4 w-4" /> Read E-Book (In-App)
                      </button>
                    ) : (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                        PDF upload pending — check back soon.
                      </div>
                    )
                  ) : (
                    <Link
                      href="/pass"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-bold text-white hover:bg-primary-dark"
                    >
                      <Crown className="h-4 w-4 text-amber-300" /> Unlock with EngineersGuru Pass
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Protected In-App PDF Reader */}
      <InAppEbookReader
        open={Boolean(readerBook)}
        book={readerBook}
        onClose={() => setReaderBook(null)}
        onOfflineChanged={refreshOffline}
      />
    </AppShell>
  );
}
