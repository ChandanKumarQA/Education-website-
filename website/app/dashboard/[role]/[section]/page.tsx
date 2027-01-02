'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Upload, BookOpen, FileSpreadsheet, Film, Video, FileText, Library, Newspaper } from 'lucide-react';
import { authed, clearSession, getStoredUser, startSessionExpiryWatcher } from '@/services/api';
import { DataTable } from '@/components/DataTable';
import { FormCard } from '@/components/FormCard';
import { SECTIONS } from '@/components/sections';
import AdminSidebar from '@/components/admin/AdminSidebar';
import AdminNavbar from '@/components/admin/AdminNavbar';

const TEACHER_QUICK_ACTIONS = [
  { label: 'Upload Batch / Course', href: '/dashboard/admin/courses', icon: BookOpen },
  { label: 'Upload Test Series', href: '/dashboard/admin/cms-test-series', icon: FileSpreadsheet },
  { label: 'Upload Recorded Video', href: '/dashboard/admin/cms-videos', icon: Film },
  { label: 'Schedule Live Class', href: '/dashboard/admin/cms-live-classes', icon: Video },
  { label: 'Study Notes', href: '/dashboard/admin/study-notes', icon: FileText },
  { label: 'E-Books Upload', href: '/dashboard/admin/books', icon: Library },
  { label: 'Current Affairs', href: '/dashboard/admin/cms-current-affairs', icon: Newspaper },
];

export default function Section() {
  const { role, section } = useParams<{ role: string; section: string }>();
  const nav = SECTIONS[role];
  const cfg = nav?.[section];
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userName, setUserName] = useState('Teacher');

  const load = useCallback(async () => {
    if (!cfg?.list) return;
    setLoading(true);
    setErr(null);
    try {
      setData(await authed(cfg.list));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [cfg]);

  useEffect(() => {
    const u = getStoredUser();
    if (u?.fullName) setUserName(String(u.fullName).replace(/PrepArena/g, 'EngineersGuru'));
    load();
    return startSessionExpiryWatcher();
  }, [load]);

  function handleLogout() {
    clearSession();
    window.location.href = '/login';
  }

  if (!cfg) return <p className="p-6 text-sm text-ink-muted">Unknown section.</p>;
  const rows = Array.isArray(data) ? data : data ? [data] : [];

  if (role === 'teacher') {
    return (
      <div className="min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
        <AdminSidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          onLogout={handleLogout}
          userRole="teacher"
        />
        <div className="transition-all duration-200 lg:pl-64">
          <div className={collapsed ? 'lg:pl-[4.5rem] lg:-ml-64' : ''}>
            <AdminNavbar
              collapsed={collapsed}
              onToggleCollapse={() => setCollapsed((c) => !c)}
              onOpenMobile={() => setMobileOpen(true)}
              onLogout={handleLogout}
              adminName={userName}
              roleLabel="Teacher"
            />
            <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-black text-secondary dark:text-white">{cfg.label}</h1>
                  <p className="text-xs text-ink-muted">
                    Apne assigned courses/batches dekhein ya direct content upload studios kholein.
                  </p>
                </div>
                <Link
                  href="/dashboard/admin/upload-center"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-primary/90"
                >
                  <Upload className="h-3.5 w-3.5" /> Open Upload Center
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {TEACHER_QUICK_ACTIONS.map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.href}
                      href={act.href}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold shadow-sm transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-900"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate">{act.label}</span>
                    </Link>
                  );
                })}
              </div>

              {cfg.form?.map((f) => <FormCard key={f.path + f.title} {...f} onDone={load} />)}
              {loading && <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />}
              {err && (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600" role="alert">
                  {err} {err.includes('Unauthorized') && <Link className="underline" href="/login">Log in</Link>}
                </p>
              )}
              {cfg.list && !loading && !err && (
                rows.length > 0 ? (
                  <DataTable rows={rows} />
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                    <p className="text-sm font-bold text-ink dark:text-white">Abhi koi {cfg.label.toLowerCase()} assigned nahi hai.</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Naya batch, course ya test series upload karne ke liye neeche button dabaye.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <Link href="/dashboard/admin/courses" className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white">
                        + Upload Batch / Course
                      </Link>
                      <Link href="/dashboard/admin/cms-test-series" className="rounded-xl border border-primary px-4 py-2 text-xs font-bold text-primary">
                        + Upload Test Series
                      </Link>
                    </div>
                  </div>
                )
              )}
            </main>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <aside className="space-y-1">
        {Object.entries(nav).map(([k, s]) => (
          <Link
            key={k}
            href={`/dashboard/${role}/${k}`}
            className={`block rounded px-3 py-2 ${k === section ? 'bg-navy-900 text-white' : 'hover:bg-slate-100'}`}
          >
            {s.label}
          </Link>
        ))}
      </aside>
      <section>
        <h1 className="mb-4 text-2xl font-bold text-navy-900">{cfg.label}</h1>
        {cfg.form?.map((f) => <FormCard key={f.path + f.title} {...f} onDone={load} />)}
        {loading && <div className="h-24 animate-pulse rounded bg-slate-100" />}
        {err && <p className="text-red-600" role="alert">{err} {err.includes('Unauthorized') && <Link className="underline" href="/login">Log in</Link>}</p>}
        {cfg.list && !loading && !err && <DataTable rows={rows} />}
      </section>
    </div>
  );
}
