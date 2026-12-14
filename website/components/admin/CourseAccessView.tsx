'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, ShieldCheck, ShieldOff, CalendarPlus, RefreshCw } from 'lucide-react';
import { authed } from '@/services/api';
import Modal from './Modal';
import ConfirmationDialog from './ConfirmationDialog';

interface EnrollmentAccessRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentMobile?: string;
  courseId: string;
  courseName: string;
  enrollmentStatus: string;
  accessSource: string;
  accessStartDate: string;
  accessExpiryDate?: string | null;
  paymentStatus: string;
}

export default function CourseAccessView() {
  const [rows, setRows] = useState<EnrollmentAccessRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<EnrollmentAccessRow | null>(null);
  const [extendTarget, setExtendTarget] = useState<EnrollmentAccessRow | null>(null);
  const [expiryDate, setExpiryDate] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const data = await authed<EnrollmentAccessRow[]>(`/admin/access/enrollments${q}`);
      setRows(data);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleRevoke() {
    if (!revokeTarget) return;
    await authed('/admin/access/revoke', {
      method: 'POST',
      body: JSON.stringify({
        studentId: revokeTarget.studentId,
        courseId: revokeTarget.courseId,
        reason: 'Revoked by admin',
      }),
    });
    setRevokeTarget(null);
    notify('Course access revoked.');
    load();
  }

  async function handleExtend(e: React.FormEvent) {
    e.preventDefault();
    if (!extendTarget || !expiryDate) return;
    await authed('/admin/access/extend', {
      method: 'POST',
      body: JSON.stringify({
        studentId: extendTarget.studentId,
        courseId: extendTarget.courseId,
        expiryDate,
        reason: 'Validity extended by admin',
      }),
    });
    setExtendTarget(null);
    setExpiryDate('');
    notify('Course validity updated.');
    load();
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, email, mobile, course..."
              className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-xs outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Expiry</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">Loading enrollments...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-muted">No course enrollments found.</td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={`${r.studentId}-${r.courseId}`} className="hover:bg-surface/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink dark:text-white">{r.studentName}</p>
                      <p className="text-[11px] text-ink-muted">{r.studentEmail}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">{r.courseName}</td>
                    <td className="px-4 py-3 capitalize text-ink-muted">{r.accessSource}</td>
                    <td className="px-4 py-3 capitalize">{r.paymentStatus}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {r.accessExpiryDate ? new Date(r.accessExpiryDate).toLocaleDateString('en-IN') : 'Lifetime'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          r.enrollmentStatus === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-accent'
                        }`}
                      >
                        {r.enrollmentStatus === 'active' ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
                        {r.enrollmentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExtendTarget(r)}
                          className="inline-flex items-center gap-1 font-semibold text-primary hover:text-primary-dark"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" /> Extend
                        </button>
                        {r.enrollmentStatus === 'active' && (
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(r)}
                            className="font-semibold text-accent hover:underline"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={Boolean(extendTarget)} title="Extend Course Validity" onClose={() => setExtendTarget(null)}>
        <form onSubmit={handleExtend} className="space-y-4">
          <p className="text-xs text-ink-muted">
            Student: <strong>{extendTarget?.studentName}</strong> • Course: <strong>{extendTarget?.courseName}</strong>
          </p>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">New Expiry Date</label>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExtendTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-dark">
              Save Validity
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(revokeTarget)}
        title="Revoke Course Access"
        message={`Revoke ${revokeTarget?.studentName}'s access to "${revokeTarget?.courseName}"?`}
        confirmLabel="Revoke Access"
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
