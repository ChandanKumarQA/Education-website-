import Link from 'next/link';
import AppShell from '@/components/AppShell';

export default function NotFound() {
  return (
    <AppShell>
      <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
        <p className="text-6xl font-black text-primary">404</p>
        <h1 className="mt-2 text-2xl font-extrabold text-ink dark:text-white">Page Not Found</h1>
        <p className="mt-1 max-w-md text-sm text-ink-muted">
          The page you are looking for may have moved or is no longer available. Explore our live exam catalog below.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5 text-xs font-bold">
          <Link href="/" className="rounded-xl bg-primary px-4 py-2.5 text-white hover:bg-primary-dark">Home</Link>
          <Link href="/exams" className="rounded-xl border border-slate-300 px-4 py-2.5 hover:border-primary dark:border-slate-700">All Exams</Link>
          <Link href="/courses" className="rounded-xl border border-slate-300 px-4 py-2.5 hover:border-primary dark:border-slate-700">Courses</Link>
          <Link href="/test-series" className="rounded-xl border border-slate-300 px-4 py-2.5 hover:border-primary dark:border-slate-700">Test Series</Link>
          <Link href="/search" className="rounded-xl border border-slate-300 px-4 py-2.5 hover:border-primary dark:border-slate-700">Search</Link>
        </div>
      </div>
    </AppShell>
  );
}
