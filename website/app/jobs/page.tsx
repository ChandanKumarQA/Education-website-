'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Briefcase, Calendar, ExternalLink, FileText, Search } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaginationBar from '@/components/PaginationBar';
import { api, formatDateIST } from '@/services/api';

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'central', label: 'Central Govt' },
  { value: 'ssc', label: 'SSC Recruitment' },
  { value: 'railway', label: 'Railway Recruitment' },
  { value: 'psu', label: 'PSU Recruitment' },
  { value: 'state', label: 'State Govt Jobs' },
  { value: 'banking', label: 'Banking' },
  { value: 'teaching', label: 'Teaching' },
  { value: 'defence', label: 'Defence' },
  { value: 'engineering', label: 'Engineering' },
];

export default function GovtJobsPortalPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('open');
  const [stateFilter, setStateFilter] = useState('');
  const [qualFilter, setQualFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  async function load() {
    setLoading(true);
    setPage(1);
    try {
      const qs = new URLSearchParams();
      if (category) qs.set('category', category);
      if (status) qs.set('status', status);
      if (stateFilter.trim()) qs.set('state', stateFilter.trim());
      if (qualFilter.trim()) qs.set('qualification', qualFilter.trim());
      if (q.trim()) qs.set('q', q.trim());
      const rows = await api<any[]>(`/ecosystem/jobs${qs.toString() ? `?${qs}` : ''}`);
      setJobs(Array.isArray(rows) ? rows : []);
    } catch {
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [category, status]);

  const paginatedJobs = useMemo(
    () => jobs.slice((page - 1) * pageSize, page * pageSize),
    [jobs, page, pageSize],
  );

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        <section className="rounded-2xl bg-gradient-to-br from-secondary to-primary p-6 text-white shadow-lg">
          <h1 className="flex items-center gap-2 text-2xl font-black sm:text-3xl">
            <Briefcase className="h-7 w-7 text-cyan-300" /> Government Job Notifications
          </h1>
          <p className="mt-1 text-sm text-indigo-100">
            SSC, Railway, PSU, Engineering, State Govt, Banking, Teaching &amp; Defence recruitments with official links and last-date reminders.
          </p>
        </section>

        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="Search post, dept, org..." className="w-full rounded-xl border py-2 pl-8 pr-3 text-xs dark:bg-slate-800" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border px-3 py-2 text-xs font-semibold dark:bg-slate-800">
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <input value={qualFilter} onChange={(e) => setQualFilter(e.target.value)} placeholder="Qualification (e.g. B.Tech)" className="rounded-xl border px-3 py-2 text-xs dark:bg-slate-800" />
          <div className="flex gap-2">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="flex-1 rounded-xl border px-2 py-2 text-xs font-semibold dark:bg-slate-800">
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="">All</option>
            </select>
            <button type="button" onClick={load} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">Filter</button>
          </div>
        </div>

        <input value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} onBlur={load} placeholder="Optional State filter (e.g. All India, Uttar Pradesh, Bihar...)" className="w-full max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />

        {loading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />)}</div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No matching government job notifications found. Always verify final dates on official recruitment websites.
          </div>
        ) : (
          <div className="space-y-4">
            {paginatedJobs.map((job) => (
              <div key={job.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase">
                      <span className={`rounded-full px-2.5 py-0.5 ${job.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{job.status}</span>
                      {job.closingSoon && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-white">
                          <AlertTriangle className="h-3 w-3" /> Closing Soon ({job.daysLeft}d left)
                        </span>
                      )}
                      {job.jobCategory && <span className="text-primary">{job.jobCategory}</span>}
                    </div>
                    <h2 className="mt-2 text-lg font-extrabold">{job.title}</h2>
                    <p className="text-xs font-semibold text-ink-muted">{job.organization}{job.department ? ` · ${job.department}` : ''}{job.state ? ` · ${job.state}` : ''}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {job.notificationPdfUrl && (
                      <a href={job.notificationPdfUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold hover:border-primary dark:border-slate-700">
                        <FileText className="h-3.5 w-3.5" /> Official PDF
                      </a>
                    )}
                    {job.officialUrl && (
                      <a href={job.officialUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
                        Apply Officially <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800 sm:grid-cols-4">
                  <div><span className="text-ink-muted">Vacancies:</span> <strong className="block">{job.vacancies || 'See PDF'}</strong></div>
                  <div><span className="text-ink-muted">Qualification:</span> <strong className="block">{job.qualification || job.eligibility || 'See PDF'}</strong></div>
                  <div><span className="text-ink-muted">Apply Window:</span> <strong className="block inline-flex items-center gap-1"><Calendar className="h-3 w-3" /> {job.applyStart ? formatDateIST(job.applyStart) : '—'} – {job.applyEnd ? formatDateIST(job.applyEnd) : '—'}</strong></div>
                  <div><span className="text-ink-muted">Age / Fee:</span> <strong className="block">{job.ageLimit || '—'} · {job.applicationFee || '—'}</strong></div>
                </div>
              </div>
            ))}
            <PaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={jobs.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[10, 20, 50]}
              scrollToTop
              label="notifications"
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
