'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  ShieldCheck,
  ShieldOff,
  CalendarPlus,
  RefreshCw,
  Clock,
  Settings,
} from 'lucide-react';
import { authed, formatDateTimeUserTZ } from '@/services/api';
import Modal from './Modal';
import ConfirmationDialog from './ConfirmationDialog';
import PaginationBar from '@/components/PaginationBar';

interface CourseEnrollmentRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentMobile?: string;
  courseId: string;
  courseName: string;
  enrollmentStatus: string;
  effectiveStatus?: 'active' | 'expired' | 'revoked';
  remainingDays?: number;
  accessSource: string;
  accessStartDate: string;
  accessExpiryDate?: string | null;
  paymentStatus: string;
}

interface SeriesEnrollmentRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  testSeriesId: string;
  testSeriesName: string;
  enrollmentStatus: string;
  effectiveStatus?: 'active' | 'expired' | 'revoked';
  remainingDays?: number;
  accessSource: string;
  accessStartDate: string;
  accessExpiryDate?: string | null;
}

export default function CourseAccessView() {
  const [tab, setTab] = useState<'courses' | 'test-series'>('courses');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [rows, setRows] = useState<CourseEnrollmentRow[]>([]);
  const [seriesRows, setSeriesRows] = useState<SeriesEnrollmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Global rolling validity settings
  const [defaultDays, setDefaultDays] = useState('365');
  const [renewalPolicy, setRenewalPolicy] = useState<'stack_after_expiry' | 'immediate'>('stack_after_expiry');
  const [savingSettings, setSavingSettings] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<CourseEnrollmentRow | null>(null);
  const [extendTarget, setExtendTarget] = useState<{ type: 'course' | 'series'; studentId: string; itemId: string; name: string } | null>(null);
  const [addDays, setAddDays] = useState('365');
  const [expiryDate, setExpiryDate] = useState('');
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const [cRows, tsRows, cfg] = await Promise.all([
        authed<CourseEnrollmentRow[]>(`/admin/access/enrollments${q}`),
        authed<SeriesEnrollmentRow[]>(`/admin/access/test-series-enrollments${q}`).catch(() => []),
        authed<{ defaultValidityDays: number; renewalPolicy: 'stack_after_expiry' | 'immediate' }>('/admin/access/settings').catch(() => null),
      ]);
      setRows(cRows);
      setSeriesRows(tsRows);
      if (cfg) {
        setDefaultDays(String(cfg.defaultValidityDays || 365));
        setRenewalPolicy(cfg.renewalPolicy || 'stack_after_expiry');
      }
    } catch (e: any) {
      setErr(e?.message || 'Failed to load access records');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  function notify(msg: string) {
    setErr(null);
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await authed('/admin/access/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          defaultValidityDays: Math.max(1, Number(defaultDays || 365)),
          renewalPolicy,
        }),
      });
      notify('Default rolling validity settings saved!');
    } catch (e: any) {
      setErr(e?.message || 'Could not save settings');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleRevoke() {
    if (!revokeTarget) return;
    try {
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
    } catch (e: any) {
      setErr(e?.message || 'Could not revoke access');
    }
  }

  async function handleExtend(e: React.FormEvent) {
    e.preventDefault();
    if (!extendTarget) return;
    try {
      const path = extendTarget.type === 'course' ? '/admin/access/extend' : '/admin/access/test-series/extend';
      const idKey = extendTarget.type === 'course' ? 'courseId' : 'testSeriesId';
      await authed(path, {
        method: 'POST',
        body: JSON.stringify({
          studentId: extendTarget.studentId,
          [idKey]: extendTarget.itemId,
          ...(expiryDate ? { expiryDate } : { addDays: Number(addDays || 365) }),
          reason: reason.trim() || 'Validity extended by admin',
        }),
      });
      setExtendTarget(null);
      setExpiryDate('');
      setReason('');
      notify('Validity extended and audited!');
      load();
    } catch (e: any) {
      setErr(e?.message || 'Could not extend validity');
    }
  }

  const filterFn = (status?: string) =>
    statusFilter === 'all' ? true : status === statusFilter;

  const visibleCourses = rows.filter((r) => filterFn(r.effectiveStatus || r.enrollmentStatus));
  const visibleSeries = seriesRows.filter((r) => filterFn(r.effectiveStatus || r.enrollmentStatus));
  const activeTotal = tab === 'courses' ? visibleCourses.length : visibleSeries.length;
  const paginatedCourses = visibleCourses.slice((page - 1) * pageSize, page * pageSize);
  const paginatedSeries = visibleSeries.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [tab, statusFilter, search, pageSize]);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {/* Global Default Rolling Validity Configuration */}
      <form
        onSubmit={saveSettings}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="w-full">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Settings className="h-4 w-4 text-primary" /> Global Rolling Content Validity (Exact Days × 24 Hours UTC)
          </p>
          <p className="text-[11px] text-ink-muted">
            Applies automatically when a course or test series has no custom validity override. Individual item validity can be edited in Courses / Test Series CMS.
          </p>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-ink-muted">Default Validity (Days)</label>
          <input
            type="number"
            min={1}
            max={3650}
            value={defaultDays}
            onChange={(e) => setDefaultDays(e.target.value)}
            className="w-36 rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold text-ink-muted">Renewal Policy</label>
          <select
            value={renewalPolicy}
            onChange={(e) => setRenewalPolicy(e.target.value as any)}
            className="rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="stack_after_expiry">Stack after current expiry</option>
            <option value="immediate">Start immediately from payment time</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={savingSettings}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50"
        >
          {savingSettings ? 'Saving…' : 'Save Policy'}
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setTab('courses')} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${tab === 'courses' ? 'bg-primary text-white' : 'bg-surface text-ink-muted'}`}>
              Courses ({rows.length})
            </button>
            <button type="button" onClick={() => setTab('test-series')} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${tab === 'test-series' ? 'bg-primary text-white' : 'bg-surface text-ink-muted'}`}>
              Test Series ({seriesRows.length})
            </button>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="expired">Expired Only</option>
            </select>
          </div>
          <div className="flex flex-1 items-center justify-end gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, email, item..."
                className="w-full rounded-xl border border-slate-200 bg-surface py-1.5 pl-9 pr-3 text-xs outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <button type="button" onClick={load} className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === 'courses' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Course</th>
                  <th className="px-4 py-3 font-semibold">Purchased</th>
                  <th className="px-4 py-3 font-semibold">Exact Expiry</th>
                  <th className="px-4 py-3 font-semibold">Remaining</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-ink-muted">Loading...</td></tr>
                ) : visibleCourses.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-ink-muted">No course enrollments found.</td></tr>
                ) : (
                  paginatedCourses.map((r) => {
                    const st = r.effectiveStatus || r.enrollmentStatus;
                    return (
                      <tr key={`${r.studentId}-${r.courseId}`}>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{r.studentName}</p>
                          <p className="text-[11px] text-ink-muted">{r.studentEmail}</p>
                        </td>
                        <td className="px-4 py-3 font-medium">{r.courseName}</td>
                        <td className="px-4 py-3 text-ink-muted">{formatDateTimeUserTZ(r.accessStartDate)}</td>
                        <td className="px-4 py-3 text-ink-muted">{r.accessExpiryDate ? formatDateTimeUserTZ(r.accessExpiryDate) : '—'}</td>
                        <td className="px-4 py-3 font-semibold"><Clock className="mr-1 inline h-3 w-3" />{r.remainingDays ?? 0}d</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${st === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-danger'}`}>
                            {st === 'active' ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
                            {st}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button type="button" onClick={() => setExtendTarget({ type: 'course', studentId: r.studentId, itemId: r.courseId, name: r.courseName })} className="inline-flex items-center gap-1 font-semibold text-primary">
                              <CalendarPlus className="h-3.5 w-3.5" /> Extend
                            </button>
                            {st === 'active' && (
                              <button type="button" onClick={() => setRevokeTarget(r)} className="font-semibold text-danger">
                                Revoke
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Test Series</th>
                  <th className="px-4 py-3 font-semibold">Purchased</th>
                  <th className="px-4 py-3 font-semibold">Exact Expiry</th>
                  <th className="px-4 py-3 font-semibold">Remaining</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleSeries.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-ink-muted">No test series purchases found.</td></tr>
                ) : (
                  paginatedSeries.map((r) => {
                    const st = r.effectiveStatus || r.enrollmentStatus;
                    return (
                      <tr key={`${r.studentId}-${r.testSeriesId}`}>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{r.studentName}</p>
                          <p className="text-[11px] text-ink-muted">{r.studentEmail}</p>
                        </td>
                        <td className="px-4 py-3 font-medium">{r.testSeriesName}</td>
                        <td className="px-4 py-3 text-ink-muted">{formatDateTimeUserTZ(r.accessStartDate)}</td>
                        <td className="px-4 py-3 text-ink-muted">{r.accessExpiryDate ? formatDateTimeUserTZ(r.accessExpiryDate) : '—'}</td>
                        <td className="px-4 py-3 font-semibold">{r.remainingDays ?? 0}d</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${st === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-danger'}`}>{st}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => setExtendTarget({ type: 'series', studentId: r.studentId, itemId: r.testSeriesId, name: r.testSeriesName })} className="inline-flex items-center gap-1 font-semibold text-primary">
                            <CalendarPlus className="h-3.5 w-3.5" /> Extend
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <PaginationBar
            page={page}
            pageSize={pageSize}
            totalItems={activeTotal}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[15, 30, 50]}
            compact
            label="enrollments"
          />
        </div>
      </div>

      <Modal open={Boolean(extendTarget)} title={`Extend Validity — ${extendTarget?.name || ''}`} onClose={() => setExtendTarget(null)}>
        <form onSubmit={handleExtend} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-bold">Add Rolling Days (× 24 hours, stacked after current expiry)</label>
            <input type="number" min={1} max={3650} value={addDays} onChange={(e) => { setAddDays(e.target.value); setExpiryDate(''); }} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block font-bold">OR Set Exact Expiry Date &amp; Time</label>
            <input type="datetime-local" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <input required placeholder="Audit Reason (e.g. Support compensation)" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          <button type="submit" className="w-full rounded-lg bg-primary py-2.5 font-bold text-white">Save Extension</button>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(revokeTarget)}
        title="Revoke Course Access"
        message={`Revoke access to "${revokeTarget?.courseName}" for ${revokeTarget?.studentName}?`}
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
