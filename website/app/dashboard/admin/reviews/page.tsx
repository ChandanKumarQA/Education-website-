'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Star, Trash2 } from 'lucide-react';
import { authed, formatDateIST } from '@/services/api';

export default function AdminReviewsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function load() {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : '';
      const res = await authed<any[]>(`/ecosystem/admin/reviews${qs}`);
      setRows(Array.isArray(res) ? res : []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter]);

  async function moderate(id: string, status: 'approved' | 'rejected') {
    await authed(`/ecosystem/admin/reviews/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    notify(`Review ${status}.`);
    load();
  }

  async function remove(id: string) {
    await authed(`/ecosystem/admin/reviews/${id}`, { method: 'DELETE' });
    notify('Review deleted.');
    load();
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Star className="h-6 w-6 text-amber-500" /> Reviews &amp; Ratings Moderation</h2>
          <p className="text-xs text-ink-muted">Approve, reject, or remove student reviews for courses, test series, teachers &amp; materials.</p>
        </div>
        <div className="flex gap-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border bg-white px-3 py-2 text-xs dark:bg-slate-900">
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-2 text-xs font-semibold dark:bg-slate-900">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3 font-bold">Student</th>
              <th className="px-4 py-3 font-bold">Target</th>
              <th className="px-4 py-3 font-bold">Rating</th>
              <th className="px-4 py-3 font-bold">Comment</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-ink-muted">No reviews submitted yet.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3"><strong>{r.userName}</strong><p className="text-[10px] text-ink-muted">{formatDateIST(r.createdAt)}</p></td>
                <td className="px-4 py-3 uppercase">{r.targetType}<p className="text-[10px] normal-case text-ink-muted">{r.targetTitle || r.targetId}</p></td>
                <td className="px-4 py-3 font-bold text-amber-600">{r.rating} / 5</td>
                <td className="max-w-[240px] px-4 py-3">{r.comment || '—'}</td>
                <td className="px-4 py-3 uppercase font-bold">{r.status}</td>
                <td className="flex justify-end gap-1.5 px-4 py-3">
                  <button type="button" onClick={() => moderate(r.id, 'approved')} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">Approve</button>
                  <button type="button" onClick={() => moderate(r.id, 'rejected')} className="rounded bg-amber-600 px-2 py-1 text-[10px] font-bold text-white">Reject</button>
                  <button type="button" onClick={() => remove(r.id)} className="rounded bg-red-50 p-1 text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
