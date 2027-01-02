'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, Download, FileText, RefreshCw, Upload } from 'lucide-react';
import FinanceOrdersView from '@/components/admin/FinanceOrdersView';
import CourseAccessView from '@/components/admin/CourseAccessView';
import AdminCoursesView from '@/components/admin/AdminCoursesView';
import AdminBatchesView from '@/components/admin/AdminBatchesView';
import LibraryCmsView from '@/components/admin/LibraryCmsView';
import { api, authed, formatDateIST, formatINR, getStoredUser } from '@/services/api';

const SAMPLE_QUESTION_CSV = [
  'code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks',
  'EG-MCQ-001,single_mcq,"What is the SI unit of electrical resistance?","विद्युत प्रतिरोध का SI मात्रक क्या है?",Ampere,Ohm,Volt,Watt,B,"By Ohm\'s law R = V/I, SI unit of resistance is Ohm.",1,1,0.33',
  'EG-MCQ-002,single_mcq,"Which gas is most abundant in Earth\'s atmosphere?","पृथ्वी के वायुमंडल में कौन सी गैस सबसे अधिक है?",Oxygen,Carbon Dioxide,Nitrogen,Argon,C,"Nitrogen makes up about 78% of dry air.",1,1,0.33',
  'EG-NUM-003,numerical,"Calculate current (in A) for 12 V across a 4 ohm resistor.","4 ओम प्रतिरोध पर 12 V वोल्टेज के लिए धारा (A में) निकालें।",,,,,3,"Using I = V / R = 12 / 4 = 3 A.",2,2,0',
].join('\n');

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
  'study-notes': { label: 'Upload Study Notes', href: '/dashboard/admin/study-notes' },
  books: { label: 'Upload E-Books', href: '/dashboard/admin/books' },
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
  const [importResult, setImportResult] = useState<{ importedRows: number; totalRows: number; failedRows: number; errors?: Array<{ row: number; message: string }> } | null>(null);
  const [userRole, setUserRole] = useState<string>('');

  useEffect(() => {
    setUserRole(getStoredUser()?.role || '');
  }, []);

  const canReviewQuestions = userRole !== 'teacher';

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
  if (section === 'study-notes') return <LibraryCmsView mode="notes" />;
  if (section === 'books') return <LibraryCmsView mode="ebooks" />;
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

  function downloadSampleCsv() {
    const blob = new Blob([SAMPLE_QUESTION_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-questions.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a .csv file (Excel me Save As → CSV UTF-8 karein).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setError(null);
      setImportResult(null);
      notify(`Loaded ${file.name} — ab "Validate & Import as Drafts" dabaye.`);
    };
    reader.onerror = () => setError('Could not read CSV file.');
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  async function importCsv() {
    if (!csvText.trim()) {
      setError('Pehle sample load karein, .csv file chunein, ya CSV rows paste karein.');
      return;
    }
    setError(null);
    setImportResult(null);
    try {
      const r = await authed<any>('/admin/v2/questions/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csvText }),
      });
      setImportResult(r);
      notify(`Imported ${r.importedRows} / ${r.totalRows} rows (${r.failedRows} failed).`);
      if (r.importedRows > 0 && r.failedRows === 0) setCsvText('');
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
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                <Upload className="h-4 w-4 text-primary" /> Bulk Import Questions (CSV)
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Ek saath 5,000 tak questions Draft ke roop me upload karein. Excel/Google Sheets me columns bana kar <strong>CSV (UTF-8)</strong> format me save karein ya neeche direct paste karein.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/10"
              >
                <Download className="h-3.5 w-3.5" /> Download Sample CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setCsvText(SAMPLE_QUESTION_CSV);
                  setImportResult(null);
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
              >
                <FileText className="h-3.5 w-3.5" /> Load Example
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Upload className="h-3.5 w-3.5" /> Choose .csv File
                <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="hidden" />
              </label>
            </div>
          </div>

          <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-[11px] leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
            <p className="mb-1.5 font-bold text-secondary dark:text-white">Column Format Guide (1st row header hona zaroori hai):</p>
            <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              <p><code className="font-mono font-bold text-primary">code</code> * — Unique ID (e.g. <code>SSC-Q001</code>)</p>
              <p><code className="font-mono font-bold text-primary">type</code> — <code>single_mcq</code> ya <code>numerical</code></p>
              <p><code className="font-mono font-bold text-primary">stem_en</code> * — English question text</p>
              <p><code className="font-mono font-bold text-primary">stem_hi</code> — Hindi question (optional)</p>
              <p><code className="font-mono font-bold text-primary">option_a..d</code> — MCQ ke 2–4 options</p>
              <p><code className="font-mono font-bold text-primary">correct</code> * — <code>A/B/C/D</code> ya numeric answer</p>
              <p><code className="font-mono font-bold text-primary">explanation</code> * — Solution text</p>
              <p><code className="font-mono font-bold text-primary">difficulty</code> — <code>1</code> (Easy), <code>2</code> (Med), <code>3</code> (Hard)</p>
              <p><code className="font-mono font-bold text-primary">marks / negative_marks</code> — e.g. <code>1</code> / <code>0.33</code> (exact 1/3)</p>
            </div>
            <p className="mt-1.5 text-[10px] text-ink-muted">
              * Required columns. Agar question ya explanation me comma (<code>,</code>) ho to use double quotes (<code>&quot;...&quot;</code>) me likhein. Test series me direct MCQ/MSQ/NAT upload ke liye <Link href="/dashboard/admin/cms-test-series" className="font-bold text-primary underline">Test Series Upload</Link> use karein.
            </p>
          </div>

          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={SAMPLE_QUESTION_CSV}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed dark:border-slate-700 dark:bg-slate-800"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={importCsv} className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary/90">
              Validate &amp; Import as Drafts
            </button>
            {csvText && (
              <button
                type="button"
                onClick={() => {
                  setCsvText('');
                  setImportResult(null);
                }}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-slate-50 dark:border-slate-700"
              >
                Clear
              </button>
            )}
          </div>

          {importResult && (
            <div className={`rounded-lg border p-3 text-xs ${importResult.failedRows > 0 ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200' : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'}`}>
              <p className="font-bold">
                Imported {importResult.importedRows} / {importResult.totalRows} rows ({importResult.failedRows} failed)
              </p>
              {Array.isArray(importResult.errors) && importResult.errors.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
                  {importResult.errors.slice(0, 10).map((er, idx) => (
                    <li key={idx}>
                      {er.row > 0 ? `Row ${er.row}: ` : ''}{er.message}
                    </li>
                  ))}
                  {importResult.errors.length > 10 && (
                    <li>…and {importResult.errors.length - 10} more errors</li>
                  )}
                </ul>
              )}
            </div>
          )}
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
                  {(section === 'pass-refunds' || (section === 'question-bank' && canReviewQuestions)) && (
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
                        else if (/(At|Date|On)$/.test(k) || k === 'created_at' || k === 'updated_at') text = formatDateIST(String(val));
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
                    {section === 'question-bank' && canReviewQuestions && (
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
