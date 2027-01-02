'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AdminSidebar, { TEACHER_ALLOWED_ADMIN_PATHS } from '@/components/admin/AdminSidebar';
import AdminNavbar from '@/components/admin/AdminNavbar';
import { clearSession, startSessionExpiryWatcher } from '@/services/api';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminName, setAdminName] = useState('Admin User');
  const [userRole, setUserRole] = useState<string>('');

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        if (u.fullName) setAdminName(String(u.fullName).replace(/PrepArena/g, 'EngineersGuru'));
        if (u.role) setUserRole(String(u.role));
      }
    } catch {
      // ignore
    }
    return startSessionExpiryWatcher();
  }, []);

  function handleLogout() {
    clearSession();
    window.location.href = '/login';
  }

  const isTeacher = userRole === 'teacher';
  const blockedForTeacher =
    isTeacher &&
    pathname?.startsWith('/dashboard/admin') &&
    !TEACHER_ALLOWED_ADMIN_PATHS.has(pathname.replace(/\/$/, ''));

  return (
    <div className="min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={handleLogout}
        userRole={userRole}
      />
      <div
        className="transition-all duration-200 lg:pl-64"
        style={{ paddingLeft: undefined }}
      >
        <div className={collapsed ? 'lg:pl-[4.5rem] lg:-ml-64' : ''}>
          <AdminNavbar
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((c) => !c)}
            onOpenMobile={() => setMobileOpen(true)}
            onLogout={handleLogout}
            adminName={adminName}
            roleLabel={isTeacher ? 'Teacher' : 'Admin'}
          />
          <main className="mx-auto max-w-7xl p-4 sm:p-6">
            {blockedForTeacher ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center shadow-sm dark:border-amber-900/60 dark:bg-amber-950/30">
                <h2 className="text-lg font-extrabold text-ink dark:text-white">Admin Access Only</h2>
                <p className="mt-1.5 text-xs text-ink-muted">
                  Yeh section sirf Admins ke liye hai. Teacher account se aap Batches/Courses, Test Series, Recorded Lectures, Live Classes, Practice Questions, Current Affairs, aur Study Notes / E-Books upload kar sakte hain.
                </p>
                <Link
                  href="/dashboard/admin/upload-center"
                  className="mt-4 inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white"
                >
                  Open Teacher Upload Center
                </Link>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
