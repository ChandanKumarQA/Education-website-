'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { authed, formatDateIST } from '@/services/api';

interface TeacherRow {
  id: string;
  email: string;
  mobile?: string | null;
  fullName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export default function AdminTeachersPage() {
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    bio: '',
  });

  function notify(msg: string) {
    setErr(null);
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const list = await authed<TeacherRow[]>('/admin/users?role=teacher&page=1');
      setTeachers(Array.isArray(list) ? list : []);
    } catch (e: any) {
      setErr(e?.message || 'Failed to load teachers');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function addTeacher(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (form.password.length < 8) {
      setErr('Password must be at least 8 characters.');
      return;
    }
    setSaving(true);
    try {
      await authed('/admin/teachers', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          mobile: form.mobile.trim() || undefined,
          password: form.password,
          bio: form.bio.trim() || undefined,
        }),
      });
      setForm({ fullName: '', email: '', mobile: '', password: '', bio: '' });
      notify('Teacher account created successfully!');
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Could not create teacher');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(t: TeacherRow) {
    setTogglingId(t.id);
    setErr(null);
    try {
      await authed(`/admin/users/${t.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !t.isActive }),
      });
      notify(`${t.fullName} marked ${t.isActive ? 'inactive' : 'active'}.`);
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Could not update teacher status');
    } finally {
      setTogglingId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        String(t.fullName || '').toLowerCase().includes(q) ||
        String(t.email || '').toLowerCase().includes(q) ||
        String(t.mobile || '').toLowerCase().includes(q),
    );
  }, [teachers, search]);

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
            <UserCheck className="h-6 w-6 text-primary" /> Teachers
          </h2>
          <p className="text-xs text-ink-muted">
            Add new teachers, manage credentials and activate or deactivate faculty accounts.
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

      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">
          {err}
        </div>
      )}

      {/* Add Teacher Form */}
      <form
        onSubmit={addTeacher}
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-3"
      >
        <div className="flex items-center gap-2 md:col-span-3">
          <UserPlus className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-bold">Add New Teacher</h3>
        </div>

        <input
          required
          placeholder="Full Name (e.g. Amit Verma)"
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
        <input
          required
          type="email"
          placeholder="Email (e.g. amit@preparena.in)"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
        <input
          placeholder="Mobile (optional)"
          value={form.mobile}
          onChange={(e) => setForm({ ...form, mobile: e.target.value })}
          className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        />

        <div className="relative">
          <input
            required
            minLength={8}
            type={showPw ? 'text' : 'password'}
            placeholder="Temporary Password (min 8 chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-lg border py-2 pl-3 pr-9 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="absolute right-2.5 top-2 text-ink-muted hover:text-ink"
            aria-label={showPw ? 'Hide password' : 'Show password'}
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <input
          placeholder="Bio / Subject Expertise (optional, e.g. GATE EC — Analog)"
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
          className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        />

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50"
        >
          <UserPlus className="h-4 w-4" />
          {saving ? 'Adding Teacher…' : 'Add Teacher'}
        </button>
      </form>

      {/* Search */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
          <input
            placeholder="Search teachers by name, email or mobile…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <span className="text-[11px] font-semibold text-ink-muted">
          Showing {filtered.length} of {teachers.length} teachers
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-xs text-ink-muted">Loading teachers…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted">No teachers found. Add one above.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-3 font-bold">Full Name</th>
                <th className="px-4 py-3 font-bold">Email</th>
                <th className="px-4 py-3 font-bold">Mobile</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Created</th>
                <th className="px-4 py-3 font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-bold">{t.fullName}</td>
                  <td className="px-4 py-3">{t.email}</td>
                  <td className="px-4 py-3 text-ink-muted">{t.mobile || '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        t.isActive ? 'bg-emerald-100 text-success' : 'bg-red-100 text-danger'
                      }`}
                    >
                      {t.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{formatDateIST(t.createdAt)}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={togglingId === t.id}
                      onClick={() => toggleActive(t)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold disabled:opacity-50 ${
                        t.isActive
                          ? 'border-red-200 text-danger hover:bg-red-50'
                          : 'border-emerald-200 text-success hover:bg-emerald-50'
                      }`}
                    >
                      {t.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
