'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Moon,
  Bell,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  User,
  Settings,
  KeyRound,
  LogOut,
} from 'lucide-react';

interface AdminNavbarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
  onLogout: () => void;
  adminName?: string;
  roleLabel?: string;
}

export default function AdminNavbar({
  collapsed,
  onToggleCollapse,
  onOpenMobile,
  onLogout,
  adminName = 'Admin User',
  roleLabel = 'Admin',
}: AdminNavbarProps) {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const segment = pathname.split('/').filter(Boolean).pop() || 'overview';
  const pageTitle = segment
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
      {/* Left: Sidebar Toggle + Breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="rounded-xl p-2 text-ink hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden rounded-xl p-2 text-ink-muted transition hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-white lg:flex"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>

        <div className="hidden sm:block">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
            <span>{roleLabel}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{pageTitle}</span>
          </div>
          <h1 className="text-sm font-bold text-ink dark:text-white">{pageTitle}</h1>
        </div>
      </div>

      {/* Right: Search, Theme, Notifications, Help, Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="relative hidden md:block w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            placeholder="Quick search..."
            className="w-full rounded-xl border border-slate-200 bg-surface py-1.5 pl-9 pr-3 text-xs text-ink outline-none transition focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-ink-muted transition hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((p) => !p)}
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-ink-muted transition hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-white">
              3
            </span>
          </button>

          {notifOpen && (
            <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-800">
              <p className="mb-2 text-xs font-bold text-ink dark:text-white">Notifications (3)</p>
              <div className="space-y-2 text-xs">
                <div className="rounded-xl bg-surface p-2.5 dark:bg-slate-700/50">
                  <p className="font-semibold text-ink dark:text-white">New Payment Received</p>
                  <p className="text-ink-muted">₹4,999 from Aarav Sharma</p>
                </div>
                <div className="rounded-xl bg-surface p-2.5 dark:bg-slate-700/50">
                  <p className="font-semibold text-ink dark:text-white">Support Ticket #412</p>
                  <p className="text-ink-muted">Video playback issue reported</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <Link
          href="/dashboard/admin/help"
          aria-label="Help"
          className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-ink-muted transition hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 sm:flex"
        >
          <HelpCircle className="h-4 w-4" />
        </Link>

        {/* Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((p) => !p)}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 transition hover:border-primary/40 dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
              AD
            </div>
            <span className="hidden text-xs font-semibold text-ink dark:text-white sm:inline">
              {adminName}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-800">
              <Link
                href="/dashboard/admin/profile"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-ink hover:bg-primary-light hover:text-primary dark:text-slate-200"
              >
                <User className="h-4 w-4" /> My Profile
              </Link>
              <Link
                href="/dashboard/admin/general-settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-ink hover:bg-primary-light hover:text-primary dark:text-slate-200"
              >
                <Settings className="h-4 w-4" /> Account Settings
              </Link>
              <Link
                href="/dashboard/admin/profile"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-ink hover:bg-primary-light hover:text-primary dark:text-slate-200"
              >
                <KeyRound className="h-4 w-4" /> Change Password
              </Link>
              <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-accent hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
