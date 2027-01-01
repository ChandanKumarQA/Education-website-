'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, RefreshCw, Upload } from 'lucide-react';
import FinanceOrdersView from '@/components/admin/FinanceOrdersView';
import CourseAccessView from '@/components/admin/CourseAccessView';
import AdminCoursesView from '@/components/admin/AdminCoursesView';
import AdminBatchesView from '@/components/admin/AdminBatchesView';
import AdminLibraryCmsPage from '@/app/dashboard/admin/cms-library/page';
import { api, authed, formatDateIST, formatINR } from '@/services/api';

const ENDPOINT_MAP: Record<string, string> = {
  students: '/admin/users?role=student',
  teachers: '/admin/users?role=teacher',
  roles: '/admin/v2/roles',
  exams: '/admin/v2/exams',
  subjects: '/subjects',
  topics: '/topics',
  'question-bank': '/admin/v2/questions',
  'test-series': '/admin/v2/test-series',
  tests: '/admin/v2/tests',
  courses: '/admin/courses',
  batches: '/admin/batches',
  'live-classes': '/admin/v2/live-classes',
  'recorded-lectures': '/admin/lectures/pending',
  'study-notes': '/admin/v2/notes',
  books: '/admin/v2/books',
  'current-affairs': '/admin/v2/current-affairs',
  jobs: '/admin/v2/jobs',
  plans: '/admin/v2/plans',
  coupons: '/admin/coupons',
  'pass-orders': '/admin/v2/pass-orders',
  'pass-refunds': '/admin/v2/pass-refunds',
  doubts: '/admin/v2/doubts',
  referrals: '/admin/v2/referrals',
  selections: '/admin/v2/selections',
  banners: '/admin/v2/banners',
  'support-tickets': '/admin/v2/support-tickets',
  inquiries: '/admin/v2/inquiries',
  'career-applications': '/admin/v2/career-applications',
  cms: '/admin/v2/cms',
  seo: '/admin/v2/seo',
  'audit-logs': '/admin/v2/audit-logs',
  'general-settings': '/admin/settings',
};

const SECTION_UPLOAD_CTA: Record<string, { label: string; href: string }> = {
  'current-affairs': { label: 'Upload / Edit Current Affairs', href: '/dashboard/admin/cms-current-affairs' },
  jobs: { label: 'Post / Edit Job Updates', href: '/dashboard/admin/cms-jobs' },
  'live-classes': { label: 'Schedule / Edit Live Classes', href: '/dashboard/admin/cms-live-classes' },
  'recorded-lectures': { label: 'Upload Recorded Videos', href: '/dashboard/admin/cms-videos' },
  courses: { label: 'Create Course & Videos', href: '/dashboard/admin/cms-videos' },
  'study-notes': { label: 'Upload Study Notes', href: '/dashboard/admin/cms-library' },
  books: { label: 'Upload Books & PDFs', href: '/dashboard/admin/cms-library' },
  'test-series': { label: 'Upload Test Series & CSV', href: '/dashboard/admin/cms-test-series' },
  tests: { label: 'Manage Tests & Questions', href: '/dashboard/admin/cms-test-series' },
};

export default function AdminSectionPage() {
  const params = useParams<{ section: string }>();
  const section = params?.section || 'students';
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [csvText, setCsvText] = useState('');

  async function load() {
    if (section === 'courses' || section === 'batches' || section === 'books' || section === 'study-notes' || section === 'course-access' || ['course-orders', 'payments', 'successful-payments', 'pending-payments', 'failed-payments', 'refunds', 'revenue-reports'].includes(section)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (section === 'integrations') {
        const res = await api<any>('/system/integrations');
        setData(res);
      } else if (ENDPOINT_MAP[section]) {
        const res = await authed<any>(ENDPOINT_MAP[section]);
        setData(res);
      } else {
        setData([]);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [section]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  if (section === 'courses') return <AdminCoursesView />;
  if (section === 'batches') return <AdminBatchesView />;
  if (section === 'books' || section === 'study-notes') return <AdminLibraryCmsPage />;
  if (section === 'course-access') return <CourseAccessView />;
  const financeStatusMap: Record<string, string> = {
    'course-orders': 'all',
    payments: 'all',
    'successful-payments': 'paid',
    'pending-payments': 'created',
    'failed-payments': 'failed',
    refunds: 'refunded',
    'revenue-reports': 'paid',
  };
  if (section in financeStatusMap) return <FinanceOrdersView defaultStatus={financeStatusMap[section]} />;

  async function decideRefund(id: string, decision: 'approved' | 'rejected') {
    await authed(`/admin/v2/pass-refunds/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision, note: `Admin ${decision}` }),
    });
    notify(`Refund ${decision}.`);
    load();
  }

  async function reviewQuestion(id: string, decision: 'approved' | 'rejected') {
    try {
      await authed(`/admin/v2/questions/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, comment: decision === 'rejected' ? 'Needs revision' : 'Verified' }),
      });
      notify(`Question ${decision}.`);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function importCsv() {
    if (!csvText.trim()) return;
    try {
      const r = await authed<any>('/admin/v2/questions/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csvText }),
      });
      notify(`Imported ${r.importedRows} / ${r.totalRows} rows (${r.failedRows} failed).`);
      setCsvText('');
      load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  const rows: any[] = Array.isArray(data) ? data : data?.roles || [];

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold capitalize sm:text-2xl">
            {section.replace(/-/g, ' ')}
          </h2>
          <p className="text-xs text-ink-muted">Live PostgreSQL-backed admin view.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {SECTION_UPLOAD_CTA[section] && (
            <Link
              href={SECTION_UPLOAD_CTA[section].href}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-primary/90"
            >
              <Upload className="h-3.5 w-3.5" /> {SECTION_UPLOAD_CTA[section].label}
            </Link>
          )}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-danger">{error}</div>}

      {section === 'integrations' && data && typeof data === 'object' && !Array.isArray(data) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Object.entries(data).map(([k, info]: [string, any]) => (
            <div key={k} className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">{info.label}</p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${info.status === 'configured' ? 'bg-emerald-100 text-success' : 'bg-amber-100 text-warning'}`}>
                  {info.status.replace('_', ' ')}
                </span>
              </div>
              <p className="mt-2 font-mono text-[11px] text-ink-muted">
                Env: {info.requiredEnvVars?.join(', ')}
              </p>
            </div>
          ))}
        </div>
      )}

      {section === 'question-bank' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <Upload className="h-4 w-4 text-primary" /> Bulk Import Questions (CSV)
          </p>
          <textarea
            rows={3}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800"
          />
          <button type="button" onClick={importCsv} className="rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-white">
            Validate & Import as Drafts
          </button>
        </div>
      )}

      {section !== 'integrations' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          {loading ? (
            <div className="p-8 text-center text-xs text-ink-muted">Loading from database...</div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-muted">No records found in PostgreSQL for this module yet.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  {Object.keys(rows[0]).slice(0, 7).map((k) => (
                    <th key={k} className="px-4 py-3 font-bold capitalize">
                      {k.replace(/([A-Z])/g, ' $1')}
                    </th>
                  ))}
                  {(section === 'pass-refunds' || section === 'question-bank') && (
                    <th className="px-4 py-3 font-bold">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r, i) => (
                  <tr key={r.id || r.path || r.key || i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    {Object.keys(rows[0]).slice(0, 7).map((k) => {
                      const val = r[k];
                      let text = '—';
                      if (val != null) {
                        if (k.toLowerCase().includes('paise')) text = formatINR(val);
                        else if (k.toLowerCase().includes('at') || k.toLowerCase().includes('date') || k.toLowerCase().includes('on')) text = formatDateIST(String(val));
                        else if (typeof val === 'object') text = JSON.stringify(val).slice(0, 70);
                        else text = String(val);
                      }
                      return (
                        <td key={k} className="max-w-[240px] truncate px-4 py-3">
                          {text}
                        </td>
                      );
                    })}
                    {section === 'pass-refunds' && r.status === 'requested' && (
                      <td className="flex gap-1.5 px-4 py-3">
                        <button type="button" onClick={() => decideRefund(r.id, 'approved')} className="rounded bg-success px-2 py-1 text-[10px] font-bold text-white">Approve</button>
                        <button type="button" onClick={() => decideRefund(r.id, 'rejected')} className="rounded bg-danger px-2 py-1 text-[10px] font-bold text-white">Reject</button>
                      </td>
                    )}
                    {section === 'question-bank' && (
                      <td className="flex gap-1.5 px-4 py-3">
                        <button type="button" onClick={() => reviewQuestion(r.id, 'approved')} className="rounded bg-success px-2 py-1 text-[10px] font-bold text-white">Approve</button>
                        <button type="button" onClick={() => reviewQuestion(r.id, 'rejected')} className="rounded bg-danger px-2 py-1 text-[10px] font-bold text-white">Reject</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
