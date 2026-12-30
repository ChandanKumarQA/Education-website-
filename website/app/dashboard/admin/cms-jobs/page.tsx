'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Globe,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import { authed, formatDateIST } from '@/services/api';

const EMPTY_FORM = {
  title: '',
  organization: '',
  examId: '',
  vacancies: '',
  eligibility: '',
  state: 'All India',
  qualification: '',
  department: '',
  jobCategory: 'central',
  ageLimit: '',
  applicationFee: '',
  applyStart: '',
  applyEnd: '',
  admitCardDate: '',
  examDate: '',
  resultDate: '',
  officialUrl: '',
  notificationPdfUrl: '',
  status: 'open',
};

export default function AdminJobsStudioPage() {
  const [items, setItems] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [search, setSearch] = useState('');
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
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const [rows, examRows] = await Promise.all([
        authed<any[]>(`/admin/v2/jobs${qs.toString() ? `?${qs}` : ''}`),
        authed<any[]>('/admin/v2/exams').catch(() => []),
      ]);
      setItems(Array.isArray(rows) ? rows : []);
      setExams(Array.isArray(examRows) ? examRows : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load job updates');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter]);

  function startEdit(item: any) {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      organization: item.organization || '',
      examId: item.examId || '',
      vacancies: item.vacancies || '',
      eligibility: item.eligibility || '',
      state: item.state || 'All India',
      qualification: item.qualification || '',
      department: item.department || '',
      jobCategory: item.jobCategory || 'central',
      ageLimit: item.ageLimit || '',
      applicationFee: item.applicationFee || '',
      applyStart: item.applyStart ? String(item.applyStart).slice(0, 10) : '',
      applyEnd: item.applyEnd ? String(item.applyEnd).slice(0, 10) : '',
      admitCardDate: item.admitCardDate ? String(item.admitCardDate).slice(0, 10) : '',
      examDate: item.examDate ? String(item.examDate).slice(0, 10) : '',
      resultDate: item.resultDate ? String(item.resultDate).slice(0, 10) : '',
      officialUrl: item.officialUrl || '',
      notificationPdfUrl: item.notificationPdfUrl || '',
      status: item.status || 'open',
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
      if (editingId) {
        await authed(`/admin/v2/jobs/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        notify('Job notification updated.');
      } else {
        await authed('/admin/v2/jobs', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('Job notification posted.');
      }
      resetForm();
      load();
    } catch (e: any) {
      setErr(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!delTarget) return;
    try {
      await authed(`/admin/v2/jobs/${delTarget.id}`, { method: 'DELETE' });
      notify('Job notification deleted.');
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
            <Globe className="h-6 w-6 text-sky-600" /> Government Job Updates Studio
          </h2>
          <p className="text-xs text-ink-muted">
            Latest recruitment notifications, vacancies, eligibility aur official apply links post karein.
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
            {editingId ? 'Edit Job Update' : 'Post New Job Notification'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
              <X className="h-3.5 w-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold">Notification Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. SSC JE 2027 Recruitment Notification"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Organization *</label>
            <input
              required
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              placeholder="e.g. Staff Selection Commission"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Linked Exam</label>
            <select
              value={form.examId}
              onChange={(e) => setForm({ ...form, examId: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">None / General</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Vacancies</label>
            <input
              value={form.vacancies}
              onChange={(e) => setForm({ ...form, vacancies: e.target.value })}
              placeholder="e.g. 1,765 posts"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Apply Start Date</label>
            <input
              type="date"
              value={form.applyStart}
              onChange={(e) => setForm({ ...form, applyStart: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Apply End Date</label>
            <input
              type="date"
              value={form.applyEnd}
              onChange={(e) => setForm({ ...form, applyEnd: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Eligibility</label>
            <input
              value={form.eligibility}
              onChange={(e) => setForm({ ...form, eligibility: e.target.value })}
              placeholder="Diploma / B.E. / B.Tech in CE, ME, EE"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Official URL</label>
            <input
              type="url"
              value={form.officialUrl}
              onChange={(e) => setForm({ ...form, officialUrl: e.target.value })}
              placeholder="https://ssc.gov.in"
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
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Job Category</label>
            <select value={form.jobCategory} onChange={(e) => setForm({ ...form, jobCategory: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              {['central', 'ssc', 'railway', 'psu', 'state', 'banking', 'teaching', 'defence', 'engineering'].map((c) => (
                <option key={c} value={c}>{c.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">State / Region</label>
            <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="All India / UP / Bihar..." className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Qualification</label>
            <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder="Diploma / B.Tech / Graduate" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Department</label>
            <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="CPWD / Indian Railways..." className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold">Age Limit</label>
            <input value={form.ageLimit} onChange={(e) => setForm({ ...form, ageLimit: e.target.value })} placeholder="18 – 30 yrs" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Application Fee</label>
            <input value={form.applicationFee} onChange={(e) => setForm({ ...form, applicationFee: e.target.value })} placeholder="₹100 (SC/ST/Women Exempt)" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Exam Date</label>
            <input type="date" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold">Official Notification PDF URL</label>
            <input type="url" value={form.notificationPdfUrl} onChange={(e) => setForm({ ...form, notificationPdfUrl: e.target.value })} placeholder="https://.../notification.pdf" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          {editingId && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
          )}
          <button type="submit" disabled={saving} className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white disabled:opacity-60">
            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Post Job Update'}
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
              placeholder="Search title or organization..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Status</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="draft">Draft</option>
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
                <th className="px-3 py-2.5 font-bold">Organization</th>
                <th className="px-3 py-2.5 font-bold">Vacancies</th>
                <th className="px-3 py-2.5 font-bold">Last Date</th>
                <th className="px-3 py-2.5 font-bold">Status</th>
                <th className="px-3 py-2.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">Loading job updates...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-muted">No job notifications yet.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="max-w-[260px] px-3 py-3 font-semibold">{item.title}</td>
                    <td className="px-3 py-3">{item.organization}</td>
                    <td className="px-3 py-3">{item.vacancies || '—'}</td>
                    <td className="px-3 py-3">{item.applyEnd ? formatDateIST(item.applyEnd) : '—'}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${item.status === 'open' ? 'bg-emerald-100 text-success' : 'bg-slate-200 text-slate-600'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1.5">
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
      </div>

      <ConfirmationDialog
        open={Boolean(delTarget)}
        title="Delete Job Update"
        message={`Delete "${delTarget?.title}" permanently?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDelTarget(null)}
      />
    </div>
  );
}
