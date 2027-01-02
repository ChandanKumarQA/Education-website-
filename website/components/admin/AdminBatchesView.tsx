'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarRange, CheckCircle2, Layers, Pencil, Plus, RefreshCw } from 'lucide-react';
import BatchContentManager from '@/components/admin/BatchContentManager';
import BatchPricingFields, { BatchCardPreview } from '@/components/admin/BatchPricingFields';
import InlineEditCard from '@/components/admin/InlineEditCard';
import PaginationBar from '@/components/PaginationBar';
import { authed, formatDateIST } from '@/services/api';

const EMPTY_BATCH = {
  courseId: '',
  teacherId: '',
  name: '',
  startDate: '',
  endDate: '',
  thumbnailUrl: '',
  originalPriceRupees: '',
  priceRupees: '',
  validityLabel: 'Till Exam',
};

export default function AdminBatchesView() {
  const [batches, setBatches] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState({ ...EMPTY_BATCH });
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ ...EMPTY_BATCH });
  const [contentTarget, setContentTarget] = useState<{ courseId: string; batchId?: string; title: string; thumbnailUrl?: string } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const paginatedBatches = useMemo(
    () => batches.slice((page - 1) * pageSize, page * pageSize),
    [batches, page, pageSize],
  );

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function loadAll() {
    setLoading(true);
    setErr(null);
    try {
      const [bs, cs, tch] = await Promise.all([
        authed<any[]>('/admin/batches'),
        authed<any[]>('/admin/courses'),
        authed<any[]>('/admin/users?role=teacher').catch(() => []),
      ]);
      setBatches(Array.isArray(bs) ? bs : []);
      setCourses(Array.isArray(cs) ? cs : []);
      setTeachers(Array.isArray(tch) ? tch : []);
    } catch (e: any) {
      setErr(e?.message || 'Failed to load batches');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function onSelectCourse(courseId: string) {
    const course = courses.find((c) => c.id === courseId);
    setForm((prev) => ({
      ...prev,
      courseId,
      thumbnailUrl: prev.thumbnailUrl || course?.thumbnailUrl || '',
      originalPriceRupees:
        prev.originalPriceRupees || (course?.originalPricePaise ? String(Math.round(Number(course.originalPricePaise) / 100)) : ''),
      priceRupees:
        prev.priceRupees || (course?.pricePaise != null ? String(Math.round(Number(course.pricePaise) / 100)) : ''),
      validityLabel: prev.validityLabel || course?.validityLabel || 'Till Exam',
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.courseId) {
      setErr('Please select a parent course for this batch.');
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      const created = await authed<any>('/admin/batches', {
        method: 'POST',
        body: JSON.stringify({
          courseId: form.courseId,
          teacherId: form.teacherId || undefined,
          name: form.name.trim(),
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
          thumbnailUrl: form.thumbnailUrl.trim() || undefined,
          originalPricePaise: Math.max(0, Math.round(Number(form.originalPriceRupees || 0) * 100)),
          pricePaise: Math.max(0, Math.round(Number(form.priceRupees || 0) * 100)),
          validityLabel: form.validityLabel.trim() || undefined,
        }),
      });
      const openInfo = {
        courseId: form.courseId,
        batchId: created?.id,
        title: form.name.trim(),
        thumbnailUrl: form.thumbnailUrl.trim() || undefined,
      };
      setForm({ ...EMPTY_BATCH });
      notify('Batch created! Ab recorded/live video, tests & material add karein.');
      await loadAll();
      setContentTarget(openInfo);
    } catch (e: any) {
      setErr(e?.message || 'Failed to create batch');
    } finally {
      setSaving(false);
    }
  }

  function openEdit(b: any) {
    setEditId(b.id);
    setEditForm({
      courseId: b.courseId || '',
      teacherId: b.teacherId || '',
      name: b.name || '',
      startDate: b.startDate ? String(b.startDate).slice(0, 10) : '',
      endDate: b.endDate ? String(b.endDate).slice(0, 10) : '',
      thumbnailUrl: b.batchThumbnailUrl ?? b.thumbnailUrl ?? '',
      originalPriceRupees: b.originalPricePaise ? String(Math.round(Number(b.originalPricePaise) / 100)) : '',
      priceRupees: b.pricePaise != null ? String(Math.round(Number(b.pricePaise) / 100)) : '',
      validityLabel: b.validityLabel || '',
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editId) return;
    setSaving(true);
    setErr(null);
    try {
      await authed(`/admin/batches/${editId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          courseId: editForm.courseId || undefined,
          teacherId: editForm.teacherId || undefined,
          name: editForm.name.trim(),
          startDate: editForm.startDate || undefined,
          endDate: editForm.endDate || undefined,
          thumbnailUrl: editForm.thumbnailUrl.trim(),
          originalPricePaise: Math.max(0, Math.round(Number(editForm.originalPriceRupees || 0) * 100)),
          pricePaise: Math.max(0, Math.round(Number(editForm.priceRupees || 0) * 100)),
          validityLabel: editForm.validityLabel.trim(),
        }),
      });
      setEditId(null);
      notify('Batch updated!');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to update batch');
    } finally {
      setSaving(false);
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
          <h2 className="flex items-center gap-2 text-2xl font-extrabold">
            <CalendarRange className="h-6 w-6 text-primary" /> Batches Management
          </h2>
          <p className="text-xs text-ink-muted">
            Har batch upload karte waqt image, name, original price (MRP), offer price, % OFF aur validity label set karein.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {/* Create Batch Form */}
      <form onSubmit={handleCreate} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-extrabold">Upload / Create New Batch</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            required
            placeholder="Batch Name (e.g. RRB JE Electronics & CS 2026)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 md:col-span-2"
          />
          <select
            required
            value={form.courseId}
            onChange={(e) => onSelectCourse(e.target.value)}
            className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Select Linked Course *</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>

          <select
            value={form.teacherId}
            onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
            className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Assign Teacher (optional)</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
          </select>
          <label className="flex flex-col gap-1 text-[10px] font-bold uppercase text-ink-muted">
            Start Date (optional)
            <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="rounded-lg border px-3 py-1.5 text-xs font-normal dark:border-slate-700 dark:bg-slate-800" />
          </label>
          <label className="flex flex-col gap-1 text-[10px] font-bold uppercase text-ink-muted">
            End Date (optional)
            <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="rounded-lg border px-3 py-1.5 text-xs font-normal dark:border-slate-700 dark:bg-slate-800" />
          </label>
        </div>

        <BatchPricingFields
          title={form.name}
          thumbnailUrl={form.thumbnailUrl}
          originalPriceRupees={form.originalPriceRupees}
          priceRupees={form.priceRupees}
          validityLabel={form.validityLabel}
          labelPrefix="Batch"
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onError={setErr}
        />

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-60"
        >
          <Plus className="h-4 w-4" /> {saving ? 'Saving…' : 'Create Batch'}
        </button>
      </form>

      {/* Batches List */}
      <div className="space-y-3">
        <h3 className="text-sm font-extrabold">All Batches ({batches.length})</h3>
        {loading ? (
          <div className="rounded-xl border bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            Loading batches...
          </div>
        ) : batches.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-xs text-ink-muted dark:border-slate-700">
            No batches created yet.
          </div>
        ) : (
          <div className="space-y-3">
            {paginatedBatches.map((b) => {
              const displayPrice = Number(b.pricePaise) > 0 || Number(b.originalPricePaise) > 0 ? b.pricePaise : (b.coursePricePaise ?? 0);
              const displayMrp = Number(b.originalPricePaise) > 0 ? b.originalPricePaise : (b.courseOriginalPricePaise ?? 0);
              const displayValidity = b.validityLabel || b.courseValidityLabel || '';
              return (
                <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <BatchCardPreview
                    title={b.name}
                    thumbnailUrl={b.thumbnailUrl}
                    originalPricePaise={displayMrp}
                    pricePaise={displayPrice}
                    validityLabel={displayValidity}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-1 pt-2.5 text-[11px] dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2 text-ink-muted">
                      <span className="font-semibold text-ink dark:text-slate-200">Course: {b.course}</span>
                      <span>· {b.teacher || 'Unassigned Teacher'}</span>
                      <span>· {b.students || 0} students</span>
                      {b.startDate && <span>· Starts {formatDateIST(b.startDate)}</span>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setContentTarget({ courseId: b.courseId, batchId: b.id, title: b.name, thumbnailUrl: b.thumbnailUrl })}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                      >
                        <Layers className="h-3 w-3" /> Add Videos / Live / Tests / Material
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-[11px] font-bold text-white"
                      >
                        <Pencil className="h-3 w-3" /> Edit Image / Price / Offer
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            <PaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={batches.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[10, 20, 50]}
              compact
              label="batches"
            />
          </div>
        )}
      </div>

      {/* Inline Edit Panel */}
      <InlineEditCard open={Boolean(editId)} title="Edit Batch" onClose={() => setEditId(null)}>
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              required
              placeholder="Batch Name"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:col-span-2 lg:col-span-4"
            />
            <select required value={editForm.courseId} onChange={(e) => setEditForm({ ...editForm, courseId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Linked Course *</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
            <select value={editForm.teacherId} onChange={(e) => setEditForm({ ...editForm, teacherId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Teacher (optional)</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
            <input type="date" value={editForm.startDate} onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input type="date" value={editForm.endDate} onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>

          <BatchPricingFields
            title={editForm.name}
            thumbnailUrl={editForm.thumbnailUrl}
            originalPriceRupees={editForm.originalPriceRupees}
            priceRupees={editForm.priceRupees}
            validityLabel={editForm.validityLabel}
            labelPrefix="Batch"
            onChange={(patch) => setEditForm((prev) => ({ ...prev, ...patch }))}
            onError={setErr}
          />

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditId(null)} className="rounded-lg border px-4 py-2 text-xs font-bold dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white disabled:opacity-60">
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </InlineEditCard>

      <BatchContentManager
        open={Boolean(contentTarget)}
        courseId={contentTarget?.courseId || ''}
        batchId={contentTarget?.batchId}
        courseTitle={contentTarget?.title || ''}
        thumbnailUrl={contentTarget?.thumbnailUrl}
        teachers={teachers}
        onClose={() => {
          setContentTarget(null);
          loadAll();
        }}
      />
    </div>
  );
}
