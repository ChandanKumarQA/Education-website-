'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { ChevronDown, User, BookOpen, ShoppingBag, LogOut } from 'lucide-react';

interface ProfileDropdownProps {
  userName?: string;
  userRole?: string;
  onLogout?: () => void;
}

export default function ProfileDropdown({
  userName = 'Aarav Sharma',
  userRole = 'Student',
  onLogout,
}: ProfileDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-left transition hover:border-primary/40 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
          {initials}
        </div>
        <div className="hidden sm:block">
          <p className="text-xs font-semibold leading-tight text-ink dark:text-white">{userName}</p>
          <p className="text-[11px] leading-tight text-ink-muted capitalize">{userRole}</p>
        </div>
        <ChevronDown className={`h-4 w-4 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-800">
          <div className="border-b border-slate-100 px-4 py-2.5 dark:border-slate-700 sm:hidden">
            <p className="text-sm font-semibold text-ink dark:text-white">{userName}</p>
            <p className="text-xs text-ink-muted capitalize">{userRole}</p>
          </div>
          <Link
            href="/dashboard/student/my-courses"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink transition hover:bg-primary-light hover:text-primary dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <BookOpen className="h-4 w-4" /> My Courses
          </Link>
          <Link
            href="/courses"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink transition hover:bg-primary-light hover:text-primary dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ShoppingBag className="h-4 w-4" /> Explore Courses
          </Link>
          <Link
            href="/about"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink transition hover:bg-primary-light hover:text-primary dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <User className="h-4 w-4" /> My Profile
          </Link>
          <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onLogout?.();
            }}
            className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-accent transition hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
