'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Film, Layers, Pencil, Plus, RefreshCw } from 'lucide-react';
import BatchContentManager from '@/components/admin/BatchContentManager';
import BatchPricingFields, { BatchCardPreview } from '@/components/admin/BatchPricingFields';
import InlineEditCard from '@/components/admin/InlineEditCard';
import PaginationBar from '@/components/PaginationBar';
import { api, authed } from '@/services/api';

const EMPTY_FORM = {
  title: '',
  description: '',
  examId: '',
  subjectId: '',
  teacherId: '',
  accessType: 'paid',
  status: 'published',
  thumbnailUrl: '',
  originalPriceRupees: '',
  priceRupees: '0',
  validityLabel: 'Till Exam',
  validityDays: '365',
};

export default function AdminCoursesView() {
  const [courses, setCourses] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ ...EMPTY_FORM });
  const [contentTarget, setContentTarget] = useState<{ id: string; title: string; thumbnailUrl?: string } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const paginatedCourses = useMemo(
    () => courses.slice((page - 1) * pageSize, page * pageSize),
    [courses, page, pageSize],
  );

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function loadAll() {
    setLoading(true);
    setErr(null);
    try {
      const [cs, ex, sub, tch] = await Promise.all([
        authed<any[]>('/admin/cms/courses'),
        api<any[]>('/exams').catch(() => []),
        api<any[]>('/subjects').catch(() => []),
        authed<any[]>('/admin/users?role=teacher').catch(() => []),
      ]);
      setCourses(Array.isArray(cs) ? cs : []);
      setExams(Array.isArray(ex) ? ex : []);
      setSubjects(Array.isArray(sub) ? sub : []);
      setTeachers(Array.isArray(tch) ? tch : []);
    } catch (e: any) {
      setErr(e?.message || 'Failed to load courses');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const created = await authed<any>('/admin/cms/courses', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description,
          examId: form.examId || undefined,
          subjectId: form.subjectId || undefined,
          teacherId: form.teacherId || undefined,
          accessType: form.accessType,
          status: form.status,
          thumbnailUrl: form.thumbnailUrl.trim() || undefined,
          originalPricePaise: Math.max(0, Math.round(Number(form.originalPriceRupees || 0) * 100)),
          pricePaise: Math.max(0, Math.round(Number(form.priceRupees || 0) * 100)),
          validityLabel: form.validityLabel.trim() || undefined,
          validityDays: Number(form.validityDays || 365),
        }),
      });
      setForm({ ...EMPTY_FORM });
      notify('Course / batch created! Ab videos, live classes, tests & material add karein.');
      await loadAll();
      if (created?.id) {
        setContentTarget({ id: created.id, title: created.title, thumbnailUrl: created.thumbnailUrl });
      }
    } catch (e: any) {
      setErr(e?.message || 'Failed to create course');
    } finally {
      setSaving(false);
    }
  }

  function openEdit(c: any) {
    setEditId(c.id);
    setEditForm({
      title: c.title || '',
      description: c.description || '',
      examId: c.examId || '',
      subjectId: c.subjectId || '',
      teacherId: c.teacherId || '',
      accessType: c.accessType || 'paid',
      status: c.status || (c.isPublished ? 'published' : 'draft'),
      thumbnailUrl: c.thumbnailUrl || '',
      originalPriceRupees: c.originalPricePaise ? String(Math.round(Number(c.originalPricePaise) / 100)) : '',
      priceRupees: String(Math.round(Number(c.pricePaise || 0) / 100)),
      validityLabel: c.validityLabel || '',
      validityDays: String(c.validityDays || 365),
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editId) return;
    setSaving(true);
    setErr(null);
    try {
      await authed(`/admin/cms/courses/${editId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editForm.title.trim(),
          description: editForm.description,
          examId: editForm.examId,
          subjectId: editForm.subjectId,
          teacherId: editForm.teacherId,
          accessType: editForm.accessType,
          status: editForm.status,
          thumbnailUrl: editForm.thumbnailUrl.trim(),
          originalPricePaise: Math.max(0, Math.round(Number(editForm.originalPriceRupees || 0) * 100)),
          pricePaise: Math.max(0, Math.round(Number(editForm.priceRupees || 0) * 100)),
          validityLabel: editForm.validityLabel.trim(),
          validityDays: Number(editForm.validityDays || 365),
        }),
      });
      setEditId(null);
      notify('Course / batch updated!');
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Failed to update course');
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(c: any) {
    const next = c.isPublished ? 'unpublished' : 'published';
    try {
      await authed(`/admin/cms/courses/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      notify(`Course ${next}.`);
      await loadAll();
    } catch (e: any) {
      setErr(e?.message || 'Update failed');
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
            <BookOpen className="h-6 w-6 text-primary" /> Courses &amp; Batches Directory
          </h2>
          <p className="text-xs text-ink-muted">
            Har course / batch ke liye image, name, MRP, offer price, % OFF discount aur validity label upload &amp; edit karein.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/admin/cms-videos"
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/5 px-3.5 py-2 text-xs font-bold text-primary hover:bg-primary/10"
          >
            <Film className="h-3.5 w-3.5" /> Video Upload Studio
          </Link>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {/* Create Form */}
      <form onSubmit={handleCreate} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-extrabold">Create New Course / Batch</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            required
            placeholder="Course / Batch Name (e.g. RRB ALP 2026 (CBT 2 + CBAT))"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 md:col-span-2"
          />
          <select
            value={form.accessType}
            onChange={(e) => setForm({ ...form, accessType: e.target.value })}
            className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="paid">Paid Batch</option>
            <option value="free">Free Batch</option>
            <option value="pass">Included in Pass</option>
          </select>

          <select value={form.examId} onChange={(e) => setForm({ ...form, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
            <option value="">Exam (optional)</option>
            {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
          </select>
          <select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
            <option value="">Subject (optional)</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
            <option value="">Teacher (optional)</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
          </select>

          <input
            placeholder="Short description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 md:col-span-2"
          />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
            <option value="published">Published (Live)</option>
            <option value="draft">Draft</option>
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
          labelPrefix="Course / Batch"
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onError={setErr}
        />

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-60"
        >
          <Plus className="h-4 w-4" /> {saving ? 'Saving…' : 'Create Course / Batch'}
        </button>
      </form>

      {/* Course List */}
      <div className="space-y-3">
        <h3 className="text-sm font-extrabold">All Courses &amp; Batches ({courses.length})</h3>
        {loading ? (
          <div className="rounded-xl border bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            Loading courses...
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-xs text-ink-muted dark:border-slate-700">
            No courses uploaded yet.
          </div>
        ) : (
          <div className="space-y-3">
            {paginatedCourses.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <BatchCardPreview
                  title={c.title}
                  thumbnailUrl={c.thumbnailUrl}
                  originalPricePaise={c.originalPricePaise}
                  pricePaise={c.pricePaise}
                  validityLabel={c.validityLabel}
                  validityDays={c.validityDays}
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-1 pt-2.5 text-[11px] dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 text-ink-muted">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${c.isPublished ? 'bg-emerald-100 text-success' : 'bg-amber-100 text-warning'}`}>
                      {c.status || (c.isPublished ? 'published' : 'draft')}
                    </span>
                    <span className="uppercase">{c.accessType}</span>
                    {c.examName && <span>· {c.examName}</span>}
                    {c.teacherName && <span>· {c.teacherName}</span>}
                    <span>· {c.sectionsCount || 0} sections · {c.lecturesCount || 0} lectures</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setContentTarget({ id: c.id, title: c.title, thumbnailUrl: c.thumbnailUrl })}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <Layers className="h-3 w-3" /> Add Videos / Live / Tests / Material
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-[11px] font-bold text-white"
                    >
                      <Pencil className="h-3 w-3" /> Edit Image / Price / Offer
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePublish(c)}
                      className="rounded-lg border border-slate-200 px-3 py-1 text-[11px] font-bold dark:border-slate-700"
                    >
                      {c.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
            <PaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={courses.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[10, 20, 50]}
              compact
              label="courses"
            />
          </div>
        )}
      </div>

      {/* Inline Edit Panel */}
      <InlineEditCard open={Boolean(editId)} title="Edit Course / Batch" onClose={() => setEditId(null)}>
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              required
              placeholder="Course / Batch Name"
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:col-span-2 lg:col-span-4"
            />
            <select value={editForm.accessType} onChange={(e) => setEditForm({ ...editForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="paid">Paid Batch</option>
              <option value="free">Free Batch</option>
              <option value="pass">Included in Pass</option>
            </select>
            <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="unpublished">Unpublished</option>
            </select>
            <select value={editForm.examId} onChange={(e) => setEditForm({ ...editForm, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Exam (optional)</option>
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
            <select value={editForm.teacherId} onChange={(e) => setEditForm({ ...editForm, teacherId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Teacher (optional)</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
            <textarea
              rows={2}
              placeholder="Description"
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:col-span-2 lg:col-span-4"
            />
          </div>

          <BatchPricingFields
            title={editForm.title}
            thumbnailUrl={editForm.thumbnailUrl}
            originalPriceRupees={editForm.originalPriceRupees}
            priceRupees={editForm.priceRupees}
            validityLabel={editForm.validityLabel}
            validityDays={editForm.validityDays}
            showValidityDays
            isFree={editForm.accessType === 'free'}
            onFreeToggle={(nextIsFree) =>
              setEditForm((prev) => ({
                ...prev,
                accessType: nextIsFree ? 'free' : (prev.accessType === 'pass' ? 'pass' : 'paid'),
              }))
            }
            labelPrefix="Course / Batch"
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
        courseId={contentTarget?.id || ''}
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
