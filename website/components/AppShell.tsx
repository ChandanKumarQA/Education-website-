'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  Bell,
  BookOpen,
  ClipboardCheck,
  Crown,
  FileText,
  Flame,
  GraduationCap,
  History,
  Home,
  KeyRound,
  Library,
  LogIn,
  LogOut,
  Menu,
  MessageCircleQuestion,
  Moon,
  Newspaper,
  Radio,
  Search,
  Share2,
  ShieldCheck,
  Sun,
  Target,
  TrendingUp,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { api, clearSession, getStoredUser, SessionUser } from '@/services/api';

interface NavGroup {
  title: string;
  items: Array<{
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'LEARN',
    items: [
      { label: 'Home', href: '/', icon: Home },
      { label: 'My Dashboard', href: '/dashboard', icon: Target },
      { label: 'Select / Change Exam', href: '/select-exam', icon: ShieldCheck },
      { label: 'Engineering Hub', href: '/engineering', icon: Target, badge: 'NEW' },
      { label: 'Super Coaching', href: '/courses', icon: GraduationCap },
      { label: 'My Learning', href: '/engineering/my-learning', icon: BookOpen },
      { label: 'Live Classes', href: '/dashboard/student/live-classes', icon: Radio, badge: 'LIVE' },
      { label: 'Study Notes', href: '/study-notes', icon: FileText },
      { label: 'Books Library', href: '/books', icon: Library },
      { label: 'Current Affairs', href: '/current-affairs', icon: Newspaper },
    ],
  },
  {
    title: 'PRACTISE',
    items: [
      { label: 'Test Series', href: '/test-series', icon: ClipboardCheck },
      { label: 'Practice Bank', href: '/practice', icon: Target },
      { label: 'Free Quizzes', href: '/quizzes', icon: Flame },
      { label: 'Previous Papers', href: '/previous-papers', icon: BookOpen },
      { label: 'Attempted Tests', href: '/attempted-tests', icon: History },
      { label: 'Rank Predictor', href: '/rank-predictor', icon: TrendingUp },
    ],
  },
  {
    title: 'ME',
    items: [
      { label: 'PrepArena Pass', href: '/pass', icon: Crown, badge: 'PRO' },
      { label: 'Doubts', href: '/doubts', icon: MessageCircleQuestion },
      { label: 'Refer & Earn', href: '/refer', icon: Share2 },
      { label: 'Activate Product', href: '/activate', icon: KeyRound },
      { label: 'Teacher Training', href: '/teacher-training', icon: Users },
      { label: 'Our Selections', href: '/selections', icon: Trophy },
      { label: 'Account', href: '/account', icon: User },
    ],
  },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Record<string, any[]> | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setUser(getStoredUser());
    const saved = localStorage.getItem('preparena_theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      setDark(true);
    }
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api<Record<string, any[]>>(`/search?q=${encodeURIComponent(trimmed)}`);
        setResults(res);
      } catch {
        setResults(null);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('preparena_theme', next ? 'dark' : 'light');
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    router.push('/login');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-secondary text-slate-200">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-white">
              PrepArena
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-widest text-accent-soft">
              Exam Prep Platform
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {g.title}
            </p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                        active
                          ? 'bg-primary text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                            item.badge === 'PRO'
                              ? 'bg-accent text-white'
                              : 'bg-red-600 text-white'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {(user?.role === 'admin' || user?.role === 'super_admin') && (
          <div className="border-t border-white/10 pt-3">
            <Link
              href="/dashboard/admin/overview"
              className="flex items-center gap-2.5 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/15"
            >
              <ShieldCheck className="h-4 w-4 text-accent-soft" />
              <span>Admin Panel</span>
            </Link>
          </div>
        )}
      </nav>

      <div className="border-t border-white/10 p-3">
        {user ? (
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        ) : (
          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign in / Register</span>
          </Link>
        )}
      </div>
    </div>
  );

  const totalResults = results
    ? Object.values(results).reduce((acc, arr) => acc + (arr?.length || 0), 0)
    : 0;

  return (
    <div className="min-h-screen bg-surface dark:bg-slate-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search exams, tests, notes, current affairs..."
                aria-label="Global search"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-slate-400 focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {query.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-11 z-40 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {searching && <p className="text-xs text-slate-500">Searching...</p>}
                  {!searching && results && totalResults === 0 && (
                    <p className="text-xs text-slate-500">No results for “{query}”.</p>
                  )}
                  {!searching &&
                    results &&
                    Object.entries(results).map(([group, list]) =>
                      list?.length ? (
                        <div key={group} className="mb-2 last:mb-0">
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {group}
                          </p>
                          {list.map((item: any) => (
                            <Link
                              key={item.id}
                              href={
                                group === 'exams'
                                  ? `/test-series`
                                  : group === 'courses'
                                  ? `/courses/${item.id}`
                                  : group === 'notes'
                                  ? '/study-notes'
                                  : group === 'books'
                                  ? '/books'
                                  : group === 'currentAffairs'
                                  ? '/current-affairs'
                                  : '/test-series'
                              }
                              onClick={() => setQuery('')}
                              className="block rounded-lg px-2 py-1.5 text-xs font-medium text-ink hover:bg-primary-light dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              {item.name || item.title}
                            </Link>
                          ))}
                        </div>
                      ) : null,
                    )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/pass"
              className="hidden items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white hover:bg-accent-dark sm:inline-flex"
            >
              <Crown className="h-3.5 w-3.5" />
              Get Pass
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle light/dark theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/dashboard/student/notifications"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            {user ? (
              <Link
                href="/account"
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-primary dark:border-slate-700 dark:text-slate-100"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                  {user.fullName?.[0]?.toUpperCase() || 'U'}
                </span>
                <span className="hidden sm:inline">{user.fullName.split(' ')[0]}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark"
              >
                Login
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-[1280px] p-4 pb-24 sm:p-6 lg:pb-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation (SRS §9.2) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-2 dark:border-slate-800 dark:bg-slate-900 lg:hidden"
      >
        {[
          { label: 'Home', href: '/', icon: Home },
          { label: 'Courses', href: '/courses', icon: GraduationCap },
          { label: 'Tests', href: '/test-series', icon: ClipboardCheck },
          { label: 'Pass', href: '/pass', icon: Crown },
          { label: 'Profile', href: '/account', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-primary dark:text-primary-soft' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
