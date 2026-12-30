'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  Bell,
  BookOpen,
  ClipboardCheck,
  Compass,
  Cpu,
  Crown,
  FileText,
  Flame,
  GraduationCap,
  History,
  Home,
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
  ShoppingBag,
  Sun,
  Target,
  TrendingUp,
  Trophy,
  User,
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

const GUEST_NAV_GROUPS: NavGroup[] = [
  {
    title: 'EXPLORE',
    items: [
      { label: 'Home', href: '/', icon: Home },
      { label: 'Exams', href: '/exams', icon: Compass },
      { label: 'Courses', href: '/courses', icon: GraduationCap },
      { label: 'Test Series', href: '/test-series', icon: ClipboardCheck },
      { label: 'Books', href: '/books', icon: Library },
      { label: 'Pass', href: '/pass', icon: Crown, badge: 'PRO' },
      { label: 'Current Affairs', href: '/current-affairs', icon: Newspaper },
    ],
  },
  {
    title: 'FREE RESOURCES',
    items: [
      { label: 'Engineering Hub', href: '/engineering', icon: Cpu, badge: 'NEW' },
      { label: 'Study Notes', href: '/study-notes', icon: FileText },
      { label: 'Free Quizzes', href: '/quizzes', icon: Flame },
      { label: 'Previous Papers', href: '/previous-papers', icon: BookOpen },
      { label: 'Rank Predictor', href: '/rank-predictor', icon: TrendingUp },
      { label: 'Our Selections', href: '/selections', icon: Trophy },
    ],
  },
];

const USER_NAV_GROUPS: NavGroup[] = [
  {
    title: 'LEARN',
    items: [
      { label: 'Home', href: '/', icon: Home },
      { label: 'My Exams', href: '/select-exam', icon: ShieldCheck },
      { label: 'My Dashboard', href: '/dashboard', icon: Target },
      { label: 'My Courses', href: '/courses', icon: GraduationCap },
      { label: 'My Learning', href: '/engineering/my-learning', icon: BookOpen },
      { label: 'Engineering Hub', href: '/engineering', icon: Cpu, badge: 'NEW' },
      { label: 'Live Classes', href: '/dashboard/student/live-classes', icon: Radio, badge: 'LIVE' },
      { label: 'Exams', href: '/exams', icon: Compass },
      { label: 'Books', href: '/books', icon: Library },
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
      { label: 'Pass', href: '/pass', icon: Crown, badge: 'PRO' },
      { label: 'My Purchases', href: '/engineering/my-learning', icon: ShoppingBag },
      { label: 'Profile', href: '/account', icon: User },
      { label: 'Doubts', href: '/doubts', icon: MessageCircleQuestion },
      { label: 'Refer & Earn', href: '/refer', icon: Share2 },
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
        const res = await api<Record<string, any[]>>(`/public/search?q=${encodeURIComponent(trimmed)}`);
        setResults(res);
      } catch {
        setResults(null);
      } finally {
        setSearching(false);
      }
    }, 280);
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

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setResults(null);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  const navGroups = user ? USER_NAV_GROUPS : GUEST_NAV_GROUPS;
  const loginHref = pathname && pathname !== '/' && pathname !== '/login' ? `/login?next=${encodeURIComponent(pathname)}` : '/login';
  const signupHref = pathname && pathname !== '/' && pathname !== '/register' ? `/register?next=${encodeURIComponent(pathname)}` : '/register';

  function searchItemHref(group: string, item: any) {
    if (group === 'exams') return `/exams/${item.slug}`;
    if (group === 'courses') return `/courses/${item.id}`;
    if (group === 'testSeries') return `/test-series/${item.id}`;
    if (group === 'books') return '/books';
    if (group === 'notes') return '/study-notes';
    if (group === 'currentAffairs') return '/current-affairs';
    return `/search?q=${encodeURIComponent(query.trim())}`;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-secondary text-slate-200">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-white">PrepArena</span>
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
        {navGroups.map((g) => (
          <div key={g.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {g.title}
            </p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
                return (
                  <li key={`${g.title}-${item.label}`}>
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
                              : item.badge === 'NEW'
                              ? 'bg-primary-light text-primary-dark'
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
            <span>Logout</span>
          </button>
        ) : (
          <Link
            href={loginHref}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            <LogIn className="h-4 w-4" />
            <span>Login / Sign Up</span>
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
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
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

            <form onSubmit={handleSearchSubmit} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search exams, courses, tests, teachers, books..."
                aria-label="Global search"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-slate-400 focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {query.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-11 z-40 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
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
                          {list.slice(0, 5).map((item: any) => (
                            <Link
                              key={`${group}-${item.id}`}
                              href={searchItemHref(group, item)}
                              onClick={() => { setQuery(''); setResults(null); }}
                              className="block rounded-lg px-2 py-1.5 text-xs font-medium text-ink hover:bg-primary-light dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              {item.name || item.title || item.fullName}
                            </Link>
                          ))}
                        </div>
                      ) : null,
                    )}
                  {!searching && totalResults > 0 && (
                    <Link
                      href={`/search?q=${encodeURIComponent(query.trim())}`}
                      onClick={() => setResults(null)}
                      className="mt-2 block rounded-lg bg-primary/10 px-3 py-1.5 text-center text-xs font-bold text-primary hover:bg-primary/20"
                    >
                      View all {totalResults}+ results →
                    </Link>
                  )}
                </div>
              )}
            </form>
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
            {user ? (
              <>
                <Link
                  href="/dashboard/student/notifications"
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                </Link>
                <Link
                  href="/account"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-primary dark:border-slate-700 dark:text-slate-100"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                    {user.fullName?.[0]?.toUpperCase() || 'U'}
                  </span>
                  <span className="hidden sm:inline">{user.fullName.split(' ')[0]}</span>
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href={loginHref}
                  className="rounded-lg border border-primary/40 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5 dark:text-primary-soft"
                >
                  Login
                </Link>
                <Link
                  href={signupHref}
                  className="hidden rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark sm:inline-flex"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 pb-8 sm:p-6">{children}</main>

        {/* Public Footer */}
        <footer className="border-t border-slate-200 bg-white px-6 py-10 pb-24 text-xs text-ink-muted dark:border-slate-800 dark:bg-slate-900 lg:pb-10">
          <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-8 md:grid-cols-4">
            <div className="col-span-2 space-y-2 md:col-span-1">
              <div className="flex items-center gap-2 text-ink dark:text-white">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-white">
                  <Award className="h-4 w-4" />
                </div>
                <span className="text-sm font-extrabold">PrepArena</span>
              </div>
              <p className="leading-relaxed">
                Complete competitive exam preparation platform for SSC, Railways, GATE, Engineering, PSU, State, Banking, Teaching &amp; Defence exams.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-bold text-ink dark:text-white">Explore</p>
              <Link href="/exams" className="block hover:text-primary">All Exams</Link>
              <Link href="/engineering" className="block hover:text-primary">Engineering Hub</Link>
              <Link href="/courses" className="block hover:text-primary">Courses &amp; SuperCoaching</Link>
              <Link href="/test-series" className="block hover:text-primary">Test Series</Link>
              <Link href="/pass" className="block hover:text-primary">PrepArena Pass</Link>
            </div>
            <div className="space-y-1.5">
              <p className="font-bold text-ink dark:text-white">Resources</p>
              <Link href="/books" className="block hover:text-primary">Books Library</Link>
              <Link href="/study-notes" className="block hover:text-primary">Study Notes</Link>
              <Link href="/current-affairs" className="block hover:text-primary">Current Affairs</Link>
              <Link href="/previous-papers" className="block hover:text-primary">Previous Year Papers</Link>
              <Link href="/rank-predictor" className="block hover:text-primary">Rank Predictor</Link>
            </div>
            <div className="space-y-1.5">
              <p className="font-bold text-ink dark:text-white">Company &amp; Policies</p>
              <Link href="/about" className="block hover:text-primary">About Us</Link>
              <Link href="/contact" className="block hover:text-primary">Contact Support</Link>
              <Link href="/privacy" className="block hover:text-primary">Privacy Policy</Link>
              <Link href="/terms" className="block hover:text-primary">Terms of Use</Link>
              <Link href="/refund" className="block hover:text-primary">Refund Policy</Link>
            </div>
          </div>
          <div className="mx-auto mt-8 flex max-w-[1280px] flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] dark:border-slate-800">
            <span>© {new Date().getFullYear()} PrepArena. All rights reserved.</span>
            <span>Guest browsing enabled · Login required only for personal progress &amp; purchases.</span>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-2 dark:border-slate-800 dark:bg-slate-900 lg:hidden"
      >
        {[
          { label: 'Home', href: '/', icon: Home },
          { label: 'Exams', href: '/exams', icon: Compass },
          { label: 'Courses', href: '/courses', icon: GraduationCap },
          { label: 'Tests', href: '/test-series', icon: ClipboardCheck },
          { label: 'Pass', href: '/pass', icon: Crown },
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
