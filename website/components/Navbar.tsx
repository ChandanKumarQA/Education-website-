'use client';

import { useState } from 'react';
import { Menu, Search, Bell, Sun, Moon, ChevronDown } from 'lucide-react';
import ProfileDropdown from './ProfileDropdown';

interface NavbarProps {
  onOpenMobileMenu?: () => void;
  userName?: string;
  userRole?: string;
  onLogout?: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

const CATEGORIES = ['All Exams', 'Web Development', 'Data Science', 'Competitive Exams', 'SSC & Banking', 'UPSC'];

export default function Navbar({
  onOpenMobileMenu,
  userName,
  userRole,
  onLogout,
  searchQuery = '',
  onSearchChange,
}: NavbarProps) {
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0]);
  const [dark, setDark] = useState(false);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
      {/* Left: Mobile Menu + Category Selector */}
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="rounded-xl p-2 text-ink hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}

        <div className="relative hidden sm:block">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Select exam category"
            className="appearance-none rounded-xl border border-slate-200 bg-surface py-2 pl-3.5 pr-9 text-xs font-semibold text-ink outline-none transition focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        </div>
      </div>

      {/* Center: Search */}
      <div className="relative flex-1 max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder="Search courses, live classes, test series..."
          className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800"
        />
      </div>

      {/* Right: Theme Toggle, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-ink-muted transition hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          aria-label="Notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-ink-muted transition hover:border-primary/40 hover:text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent ring-2 ring-white dark:ring-slate-800" />
        </button>

        <ProfileDropdown userName={userName} userRole={userRole} onLogout={onLogout} />
      </div>
    </header>
  );
}
