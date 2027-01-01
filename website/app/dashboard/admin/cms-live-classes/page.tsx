'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import PaginationBar from '@/components/PaginationBar';
import { authed, formatDateTimeUserTZ } from '@/services/api';

function toDatetimeLocal(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const EMPTY_FORM = {
  title: '',
  courseId: '',
  batchId: '',
  teacherId: '',
  provider: 'youtube',
  roomName: '',
  meetingReference: '',
  startsAt: '',
  endsAt: '',
  recordingUrlKey: '',
  recordingEnabled: true,
  status: 'scheduled',
  description: '',
};

export default function AdminLiveClassesStudioPage() {
  const [items, setItems] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [delTarget, setDelTarget] = useState<any | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function loadLists() {
    try {
      const [c, b, t] = await Promise.all([
        authed<any[]>('/admin/courses'),
        authed<any[]>('/admin/batches'),
        authed<any[]>('/admin/users?role=teacher'),
      ]);
      setCourses(Array.isArray(c) ? c : []);
      setBatches(Array.isArray(b) ? b : []);
      setTeachers(Array.isArray(t) ? t : []);
    } catch {
      // Non-blocking dropdown load
    }
  }

  async function loadClasses() {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const rows = await authed<any[]>(`/admin/v2/live-classes${qs.toString() ? `?${qs}` : ''}`);
      setItems(Array.isArray(rows) ? rows : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load live classes');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLists();
    loadClasses();
  }, []);

  useEffect(() => {
    setPage(1);
    loadClasses();
  }, [statusFilter]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = items.slice((safePage - 1) * pageSize, safePage * pageSize);

  function startEdit(item: any) {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      courseId: item.courseId || '',
      batchId: item.batchId || '',
      teacherId: item.teacherId || '',
      provider: item.provider || 'youtube',
      roomName: item.roomName || '',
      meetingReference: item.meetingReference || '',
      startsAt: toDatetimeLocal(item.startsAt),
      endsAt: toDatetimeLocal(item.endsAt),
      recordingUrlKey: item.recordingUrlKey || '',
      recordingEnabled: Boolean(item.recordingEnabled),
      status: item.status || 'scheduled',
      description: item.description || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const payload = {
        ...form,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : '',
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      };
      if (editingId) {
        await authed(`/admin/v2/live-classes/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notify('Live class updated.');
      } else {
        await authed('/admin/v2/live-classes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Live class scheduled.');
      }
      resetForm();
      loadClasses();
    } catch (e: any) {
      setErr(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(item: any, status: string) {
    try {
      await authed(`/admin/v2/live-classes/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Status updated to ${status}.`);
      loadClasses();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function confirmDelete() {
    if (!delTarget) return;
    try {
      await authed(`/admin/v2/live-classes/${delTarget.id}`, { method: 'DELETE' });
      notify('Live class deleted.');
      setDelTarget(null);
      if (editingId === delTarget.id) resetForm();
      loadClasses();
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
            <Video className="h-6 w-6 text-rose-600" /> Live Classes & Replay Studio
          </h2>
          <p className="text-xs text-ink-muted">
            Live class schedule karein, teacher assign karein, stream link ya class ke baad replay recording link add karein.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/admin/cms-videos" className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
            Recorded Lectures →
          </Link>
          <button
            type="button"
            onClick={loadClasses}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold">
            {editingId ? <Edit3 className="h-4 w-4 text-primary" /> : <Plus className="h-4 w-4 text-primary" />}
            {editingId ? 'Edit Live Class' : 'Schedule New Live Class'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
              <X className="h-3.5 w-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold">Class Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. SSC JE Civil — Soil Mechanics Live Doubt Session"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="scheduled">Scheduled</option>
              <option value="live">Live Now</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Course {!editingId && '*'}</label>
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Select Course (auto-creates batch if needed)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Or Existing Batch</label>
            <select
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Auto-select from course</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.course})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Teacher</label>
            <select
              value={form.teacherId}
              onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Assign Teacher (default: current admin)</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName || t.full_name || t.email}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Start Date & Time *</label>
            <input
              required
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">End Date & Time</label>
            <input
              type="datetime-local"
              value={form.endsAt}
              onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Stream Provider</label>
            <select
              value={form.provider}
              onChange={(e) => setForm({ ...form, provider: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="youtube">YouTube Live</option>
              <option value="livekit">LiveKit Classroom</option>
              <option value="zoom">Zoom</option>
              <option value="external">Other External Stream</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Stream / Meeting URL or Reference</label>
            <input
              value={form.meetingReference}
              onChange={(e) => setForm({ ...form, meetingReference: e.target.value })}
              placeholder="https://youtube.com/live/... or meeting link"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Replay / Recording Video URL (after class)</label>
            <input
              value={form.recordingUrlKey}
              onChange={(e) => setForm({ ...form, recordingUrlKey: e.target.value })}
              placeholder="https://... MP4 / HLS / YouTube replay URL"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold">Class Description / Agenda</label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Topics to be covered in this live class..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.recordingEnabled}
              onChange={(e) => setForm({ ...form, recordingEnabled: e.target.checked })}
            />
            Save recording for replay after live ends
          </label>
          <div className="flex gap-2">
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
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Schedule Live Class'}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadClasses()}
              placeholder="Search live class or course..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Status</option>
            <option value="scheduled">Scheduled</option>
            <option value="live">Live Now</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button type="button" onClick={loadClasses} className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white dark:bg-slate-700">
            Search
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr>
                <th className="px-3 py-2.5 font-bold">Class & Course</th>
                <th className="px-3 py-2.5 font-bold">Teacher</th>
                <th className="px-3 py-2.5 font-bold">Starts At</th>
                <th className="px-3 py-2.5 font-bold">Provider</th>
                <th className="px-3 py-2.5 font-bold">Status</th>
                <th className="px-3 py-2.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">Loading live classes...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">No live classes scheduled yet.</td></tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="max-w-[260px] px-3 py-3">
                      <p className="truncate font-semibold">{item.title}</p>
                      <p className="truncate text-[10px] text-ink-muted">{item.courseTitle || item.batchName}</p>
                    </td>
                    <td className="px-3 py-3">{item.teacherName || '—'}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{formatDateTimeUserTZ(item.startsAt)}</td>
                    <td className="px-3 py-3 uppercase">{item.provider}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        item.status === 'live' ? 'bg-rose-100 text-rose-700' :
                        item.status === 'completed' ? 'bg-emerald-100 text-success' :
                        item.status === 'cancelled' ? 'bg-slate-200 text-slate-600' :
                        'bg-blue-100 text-blue-700'
                      }`}>
                        {item.status === 'live' && <Radio className="h-3 w-3" />} {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Link
                          href={`/live/${item.id}`}
                          className="rounded border border-primary/40 bg-primary/5 px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary hover:text-white"
                        >
                          Live Chat
                        </Link>
                        {item.status === 'scheduled' && (
                          <button type="button" onClick={() => setStatus(item, 'live')} className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white">
                            Go Live
                          </button>
                        )}
                        {item.status === 'live' && (
                          <button type="button" onClick={() => setStatus(item, 'completed')} className="rounded bg-success px-2 py-1 text-[10px] font-bold text-white">
                            End Class
                          </button>
                        )}
                        <button type="button" onClick={() => startEdit(item)} className="rounded bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary">
                          Edit
                        </button>
                        <button type="button" onClick={() => setDelTarget(item)} className="rounded bg-red-50 p-1 text-danger" aria-label="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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
            label="live classes"
          />
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(delTarget)}
        title="Delete Live Class"
        message={`Delete "${delTarget?.title}" permanently?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDelTarget(null)}
      />
    </div>
  );
}
