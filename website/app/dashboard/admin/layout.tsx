'use client';

import { useState, useEffect } from 'react';
import AdminSidebar from '@/components/admin/AdminSidebar';
import AdminNavbar from '@/components/admin/AdminNavbar';
import { clearSession, startSessionExpiryWatcher } from '@/services/api';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminName, setAdminName] = useState('Admin User');

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        if (u.fullName) setAdminName(String(u.fullName).replace(/PrepArena/g, 'EngineersGuru'));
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

  return (
    <div className="min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={handleLogout}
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
          />
          <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
