'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import BatchPricingFields from '@/components/admin/BatchPricingFields';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import PaginationBar from '@/components/PaginationBar';
import { authed, computeDiscountPercent, formatDateIST, formatINR, resolveMediaUrl } from '@/services/api';

const CATEGORIES = [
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

const EMPTY_FORM = {
  title: '',
  category: 'national',
  language: 'en',
  publishedOn: new Date().toISOString().slice(0, 10),
  status: 'published',
  summary: '',
  body: '',
  tags: '',
  sourceUrl: '',
  correctionNote: '',
  thumbnailUrl: '',
  accessType: 'free',
  originalPriceRupees: '',
  priceRupees: '0',
  validityLabel: 'Till Exam',
  validityDays: '365',
};

export default function AdminCurrentAffairsStudioPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = items.slice((safePage - 1) * pageSize, safePage * pageSize);
  const [statusFilter, setStatusFilter] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [delTarget, setDelTarget] = useState<any | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams();
      if (catFilter) qs.set('category', catFilter);
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const rows = await authed<any[]>(`/admin/v2/current-affairs${qs.toString() ? `?${qs}` : ''}`);
      setItems(Array.isArray(rows) ? rows : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load current affairs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [catFilter, statusFilter]);

  function startEdit(item: any) {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      category: item.category || 'national',
      language: item.language === 'hi' ? 'hi' : 'en',
      publishedOn: item.publishedOn ? String(item.publishedOn).slice(0, 10) : new Date().toISOString().slice(0, 10),
      status: item.status || 'published',
      summary: item.summary || '',
      body: item.body || '',
      tags: Array.isArray(item.tags) ? item.tags.join(', ') : '',
      sourceUrl: item.sourceUrl || '',
      correctionNote: item.correctionNote || '',
      thumbnailUrl: item.thumbnailUrl || '',
      accessType: item.accessType || 'free',
      originalPriceRupees: item.originalPricePaise ? String(Math.round(Number(item.originalPricePaise) / 100)) : '',
      priceRupees: String(Math.round(Number(item.pricePaise || 0) / 100)),
      validityLabel: item.validityLabel || '',
      validityDays: item.validityDays ? String(item.validityDays) : '365',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, publishedOn: new Date().toISOString().slice(0, 10) });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const payload = {
        ...form,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        thumbnailUrl: form.thumbnailUrl.trim(),
        originalPricePaise: Math.max(0, Math.round(Number(form.originalPriceRupees || 0) * 100)),
        pricePaise: form.accessType === 'free' ? 0 : Math.max(0, Math.round(Number(form.priceRupees || 0) * 100)),
        validityLabel: form.validityLabel.trim(),
        validityDays: form.validityDays ? Number(form.validityDays) : null,
      };
      if (editingId) {
        await authed(`/admin/v2/current-affairs/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notify('Current affairs article updated.');
      } else {
        await authed('/admin/v2/current-affairs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Current affairs article uploaded.');
      }
      resetForm();
      load();
    } catch (e: any) {
      setErr(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(item: any) {
    const next = item.status === 'published' ? 'draft' : 'published';
    try {
      await authed(`/admin/v2/current-affairs/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      notify(`Article marked ${next}.`);
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function makeFree(item: any) {
    try {
      await authed(`/admin/v2/current-affairs/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ accessType: 'free', pricePaise: 0 }),
      });
      notify(`"${item.title}" is now FREE.`);
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function confirmDelete() {
    if (!delTarget) return;
    try {
      await authed(`/admin/v2/current-affairs/${delTarget.id}`, { method: 'DELETE' });
      notify('Article deleted.');
      setDelTarget(null);
      if (editingId === delTarget.id) resetForm();
      load();
    } catch (e: any) {
      setErr(e.message);
      setDelTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/dashboard/admin/upload-center" className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Upload Center
          </Link>
          <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold">
            <Newspaper className="h-6 w-6 text-emerald-600" /> Current Affairs Upload Studio
          </h2>
          <p className="text-xs text-ink-muted">
            Daily & monthly current affairs create, edit, publish/draft toggle, aur delete karein.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold">
            {editingId ? <Edit3 className="h-4 w-4 text-primary" /> : <Plus className="h-4 w-4 text-primary" />}
            {editingId ? 'Edit Current Affairs Article' : 'Upload New Current Affairs Article'}
          </h3>
          <div>
          <label className="mb-1 block text-[11px] font-bold">Access Type</label>
          <select
            value={form.accessType}
            onChange={(e) => {
              const next = e.target.value;
              setForm((prev) => ({
                ...prev,
                accessType: next,
                ...(next === 'free' ? { priceRupees: '0' } : {}),
              }));
            }}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:max-w-xs"
          >
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="pass">Included in Pass</option>
          </select>
        </div>

        <BatchPricingFields
          title={form.title}
          thumbnailUrl={form.thumbnailUrl}
          originalPriceRupees={form.originalPriceRupees}
          priceRupees={form.priceRupees}
          validityLabel={form.validityLabel}
          validityDays={form.validityDays}
          showValidityDays
          isFree={form.accessType === 'free'}
          onFreeToggle={(nextIsFree) =>
            setForm((prev) => ({
              ...prev,
              accessType: nextIsFree ? 'free' : (prev.accessType === 'pass' ? 'pass' : 'paid'),
            }))
          }
          labelPrefix="Current Affairs"
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onError={setErr}
        />

        {editingId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink">
              <X className="h-3.5 w-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. RBI Monetary Policy Committee Repo Rate Update"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs capitalize dark:border-slate-700 dark:bg-slate-800"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Published Date</label>
            <input
              type="date"
              value={form.publishedOn}
              onChange={(e) => setForm({ ...form, publishedOn: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Language</label>
            <select
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Tags (comma separated)</label>
            <input
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="rbi, economy, banking"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Official Source URL</label>
            <input
              type="url"
              value={form.sourceUrl}
              onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
              placeholder="https://pib.gov.in/..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold">Short Summary</label>
          <input
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            placeholder="1–2 line quick summary shown on homepage & cards"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold">Full Article / Exam Key Points *</label>
          <textarea
            required
            rows={5}
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            placeholder="Write key exam takeaways, facts, figures, dates, and static GK links..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold">Access Type</label>
          <select
            value={form.accessType}
            onChange={(e) => {
              const next = e.target.value;
              setForm((prev) => ({
                ...prev,
                accessType: next,
                ...(next === 'free' ? { priceRupees: '0' } : {}),
              }));
            }}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:max-w-xs"
          >
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="pass">Included in Pass</option>
          </select>
        </div>

        <BatchPricingFields
          title={form.title}
          thumbnailUrl={form.thumbnailUrl}
          originalPriceRupees={form.originalPriceRupees}
          priceRupees={form.priceRupees}
          validityLabel={form.validityLabel}
          validityDays={form.validityDays}
          showValidityDays
          isFree={form.accessType === 'free'}
          onFreeToggle={(nextIsFree) =>
            setForm((prev) => ({
              ...prev,
              accessType: nextIsFree ? 'free' : (prev.accessType === 'pass' ? 'pass' : 'paid'),
            }))
          }
          labelPrefix="Current Affairs"
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onError={setErr}
        />

        {editingId && (
          <div>
            <label className="mb-1 block text-[11px] font-bold">Correction Note (Optional)</label>
            <input
              value={form.correctionNote}
              onChange={(e) => setForm({ ...form, correctionNote: e.target.value })}
              placeholder="Mention any factual update or correction"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}

        <div className="flex justify-end gap-2">
          <div>
          <label className="mb-1 block text-[11px] font-bold">Access Type</label>
          <select
            value={form.accessType}
            onChange={(e) => {
              const next = e.target.value;
              setForm((prev) => ({
                ...prev,
                accessType: next,
                ...(next === 'free' ? { priceRupees: '0' } : {}),
              }));
            }}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:max-w-xs"
          >
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="pass">Included in Pass</option>
          </select>
        </div>

        <BatchPricingFields
          title={form.title}
          thumbnailUrl={form.thumbnailUrl}
          originalPriceRupees={form.originalPriceRupees}
          priceRupees={form.priceRupees}
          validityLabel={form.validityLabel}
          validityDays={form.validityDays}
          showValidityDays
          isFree={form.accessType === 'free'}
          onFreeToggle={(nextIsFree) =>
            setForm((prev) => ({
              ...prev,
              accessType: nextIsFree ? 'free' : (prev.accessType === 'pass' ? 'pass' : 'paid'),
            }))
          }
          labelPrefix="Current Affairs"
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onError={setErr}
        />

        {editingId && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Upload & Publish'}
          </button>
        </div>
      </form>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search title or summary..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs capitalize dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
          <button type="button" onClick={load} className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white dark:bg-slate-700">
            Search
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr>
                <th className="px-3 py-2.5 font-bold">Title</th>
                <th className="px-3 py-2.5 font-bold">Category</th>
                <th className="px-3 py-2.5 font-bold">Price / Offer</th>
                <th className="px-3 py-2.5 font-bold">Published On</th>
                <th className="px-3 py-2.5 font-bold">Status</th>
                <th className="px-3 py-2.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">Loading current affairs...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">No current affairs articles found.</td></tr>
              ) : (
                paginatedItems.map((item) => {
                  const pct = computeDiscountPercent(item.originalPricePaise, item.pricePaise);
                  const isFree = item.accessType === 'free' || Number(item.pricePaise || 0) === 0;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="max-w-[280px] px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          {item.thumbnailUrl ? (
                            <img src={resolveMediaUrl(item.thumbnailUrl)} alt={item.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-400 dark:bg-slate-800">IMG</div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{item.title}</p>
                            {item.summary && <p className="truncate text-[10px] text-ink-muted">{item.summary}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 capitalize">{item.category} · <span className="uppercase text-ink-muted">{item.language}</span></td>
                      <td className="px-3 py-3">
                        <p className={`font-bold ${isFree ? 'text-emerald-600' : ''}`}>
                          {isFree ? 'FREE' : formatINR(item.pricePaise)}
                        </p>
                        {pct > 0 && (
                          <p className="text-[10px]">
                            <span className="text-slate-400 line-through">{formatINR(item.originalPricePaise)}</span>{' '}
                            <span className="font-bold text-emerald-600">({pct}% OFF)</span>
                          </p>
                        )}
                        {item.validityLabel && <p className="text-[10px] text-ink-muted">for {item.validityLabel}</p>}
                      </td>
                      <td className="px-3 py-3">{formatDateIST(item.publishedOn)}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${item.status === 'published' ? 'bg-emerald-100 text-success' : 'bg-amber-100 text-warning'}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1.5">
                          {!isFree && (
                            <button type="button" onClick={() => makeFree(item)} className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100">
                              Make Free
                            </button>
                          )}
                          <button type="button" onClick={() => togglePublish(item)} className="rounded border border-slate-200 px-2 py-1 text-[10px] font-bold hover:bg-slate-100 dark:border-slate-700">
                            {item.status === 'published' ? 'Unpublish' : 'Publish'}
                          </button>
                          <button type="button" onClick={() => startEdit(item)} className="rounded bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary/20">
                            Edit
                          </button>
                          <button type="button" onClick={() => setDelTarget(item)} className="rounded bg-red-50 p-1 text-danger hover:bg-red-100" aria-label="Delete">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <PaginationBar
            page={safePage}
            pageSize={pageSize}
            totalItems={items.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 20, 50]}
            compact
            label="articles"
          />
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(delTarget)}
        title="Delete Current Affairs Article"
        message={`Delete "${delTarget?.title}" permanently?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDelTarget(null)}
      />
    </div>
  );
}
