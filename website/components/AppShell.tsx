'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Crown,
  FileText,
  Flame,
  HelpCircle,
  History,
  Home,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  MessageCircleQuestion,
  Moon,
  Newspaper,
  PlayCircle,
  Radio,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Trophy,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  api,
  authed,
  clearSession,
  getAccessToken,
  getStoredUser,
  SessionUser,
  startSessionExpiryWatcher,
} from '@/services/api';
import SiteFooter from '@/components/SiteFooter';
import AuthModal from '@/components/AuthModal';

declare global {
  interface Window {
    google?: any;
    googleTranslateElementInit?: () => void;
  }
}

function clearAllGoogTransCookies() {
  const paths = ['/', window.location.pathname || '/'];
  const host = window.location.hostname;
  const hostParts = host ? host.split('.') : [];
  const domains: string[] = [''];
  if (host && host !== 'localhost') {
    domains.push(host, `.${host.replace(/^www\./, '')}`);
    if (hostParts.length >= 2) {
      domains.push(`.${hostParts.slice(-2).join('.')}`);
    }
  }
  for (const p of paths) {
    for (const d of domains) {
      document.cookie = `googtrans=;path=${p}${d ? `;domain=${d}` : ''};expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    }
  }
}

function setGoogTransCookie(lang: 'EN' | 'HI') {
  clearAllGoogTransCookies();
  if (lang === 'HI') {
    document.cookie = 'googtrans=/en/hi;path=/';
    const host = window.location.hostname;
    if (host && host !== 'localhost') {
      document.cookie = `googtrans=/en/hi;path=/;domain=.${host.replace(/^www\./, '')}`;
    }
  }
}

function loadGoogleTranslateAndApplyHi(attempts = 0) {
  if (!window.googleTranslateElementInit) {
    window.googleTranslateElementInit = () => {
      try {
        const el = document.getElementById('google_translate_element');
        if (el && window.google?.translate?.TranslateElement && !el.hasChildNodes()) {
          new window.google.translate.TranslateElement(
            {
              pageLanguage: 'en',
              includedLanguages: 'en,hi',
              autoDisplay: false,
            },
            'google_translate_element',
          );
        }
      } catch {
        // ignore widget init errors
      }
    };
  }

  if (!document.getElementById('google-translate-script')) {
    const s = document.createElement('script');
    s.id = 'google-translate-script';
    s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    s.async = true;
    document.body.appendChild(s);
  }

  const select = document.querySelector('.goog-te-combo') as HTMLSelectElement | null;
  if (select) {
    if (select.value !== 'hi') {
      select.value = 'hi';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (attempts < 16) {
    setTimeout(() => loadGoogleTranslateAndApplyHi(attempts + 1), 250);
  }
}

const EXAMS_MENU = [
  {
    title: 'Engineering & GATE',
    links: [
      { label: 'SSC JE Civil', href: '/exams/ssc-je/civil' },
      { label: 'SSC JE Mechanical', href: '/exams/ssc-je/mechanical' },
      { label: 'SSC JE Electrical', href: '/exams/ssc-je/electrical' },
      { label: 'RRB JE Civil', href: '/exams/rrb-je/civil' },
      { label: 'RRB JE Mechanical', href: '/exams/rrb-je/mechanical' },
      { label: 'RRB JE Electrical', href: '/exams/rrb-je/electrical' },
      { label: 'GATE EC', href: '/exams/gate/ec' },
      { label: 'GATE IN', href: '/exams/gate/in' },
      { label: 'GATE CS', href: '/exams/gate/cs' },
      { label: 'GATE CE', href: '/exams/gate/ce' },
      { label: 'GATE ME', href: '/exams/gate/me' },
      { label: 'GATE EE', href: '/exams/gate/ee' },
    ],
  },
  {
    title: 'SSC & Railways',
    links: [
      { label: 'SSC CGL', href: '/exams/ssc-cgl' },
      { label: 'SSC CHSL', href: '/exams/ssc-chsl' },
      { label: 'SSC MTS', href: '/exams/ssc-mts' },
      { label: 'SSC GD', href: '/exams/ssc-gd' },
      { label: 'RRB NTPC', href: '/exams/rrb-ntpc' },
      { label: 'RRB Group D', href: '/exams/rrb-group-d' },
      { label: 'RRB ALP', href: '/exams/rrb-alp' },
      { label: 'RRB Technician', href: '/exams/rrb-technician' },
    ],
  },
  {
    title: 'More Categories',
    links: [
      { label: 'PSU Recruitment', href: '/exams?category=psu' },
      { label: 'State JE Exams', href: '/exams/state-je' },
      { label: 'State AE Exams', href: '/exams/state-ae' },
      { label: 'State Govt Exams', href: '/exams?category=state-psc' },
      { label: 'Banking (IBPS PO)', href: '/exams/ibps-po' },
      { label: 'Teaching (CTET)', href: '/exams/ctet' },
      { label: 'Defence (NDA)', href: '/exams/nda' },
      { label: 'All Exams →', href: '/exams' },
    ],
  },
];

function TranslateGlyph() {
  return (
    <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
      {/* Top-left Devanagari अ tile */}
      <rect x="2" y="2" width="14" height="14" rx="2.5" fill="#E2E8F0" />
      <text x="9" y="12.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1E293B">अ</text>
      {/* Swap arrows */}
      <path d="M5 19l-2 2 2 2M3 21h5" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M21 6l2 2-2 2M18 8h5" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* Bottom-right English E tile */}
      <rect x="12" y="12" width="14" height="14" rx="2.5" fill="#3B82F6" />
      <text x="19" y="22.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#FFFFFF">E</text>
    </svg>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [examsOpen, setExamsOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [authModal, setAuthModal] = useState<'login' | 'signup' | null>(null);
  const [dark, setDark] = useState(false);
  const [lang, setLang] = useState<'EN' | 'HI'>('EN');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [passBadge, setPassBadge] = useState<{ label: string; cls: string } | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Record<string, any[]> | null>(null);
  const [searching, setSearching] = useState(false);
  const examsRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = getStoredUser();
    setUser(stored);
    if (stored && getAccessToken()) {
      authed<{ state?: string }>('/pass/me')
        .then((res) => {
          if (res?.state === 'active') setPassBadge({ label: 'Active', cls: 'bg-emerald-500/20 text-emerald-300' });
          else if (res?.state === 'expiring') setPassBadge({ label: 'Expiring', cls: 'bg-amber-500/20 text-amber-300' });
          else if (res?.state === 'expired') setPassBadge({ label: 'Expired', cls: 'bg-slate-600/60 text-slate-200' });
          else setPassBadge({ label: 'PRO', cls: 'bg-primary/40 text-indigo-200' });
        })
        .catch(() => setPassBadge(null));
    }
    if (localStorage.getItem('preparena_theme') === 'dark') {
      document.documentElement.classList.add('dark');
      setDark(true);
    }

    const savedLang = localStorage.getItem('preparena_lang');
    if (savedLang === 'HI') {
      setLang('HI');
      setGoogTransCookie('HI');
      loadGoogleTranslateAndApplyHi();
    } else {
      // Strictly guarantee clean untouched English when EN is selected (zero stray googtrans cookies!)
      setLang('EN');
      localStorage.setItem('preparena_lang', 'EN');
      clearAllGoogTransCookies();
    }
    const stopWatcher = startSessionExpiryWatcher();
    const onForceLogout = () => {
      setUser(null);
      setPassBadge(null);
      setUserMenuOpen(false);
    };
    window.addEventListener('auth:logout', onForceLogout);

    return () => {
      stopWatcher();
      window.removeEventListener('auth:logout', onForceLogout);
    };
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (examsRef.current && !examsRef.current.contains(e.target as Node)) {
        setExamsOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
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

  function selectLang(target: 'EN' | 'HI') {
    setLangMenuOpen(false);
    if (target === lang) return;
    if (target === 'HI') {
      setLang('HI');
      localStorage.setItem('preparena_lang', 'HI');
      setGoogTransCookie('HI');
      loadGoogleTranslateAndApplyHi();
    } else {
      // Hard-reset back to English so Google Translate's MutationObserver cannot re-translate newly clicked pages
      setLang('EN');
      localStorage.setItem('preparena_lang', 'EN');
      clearAllGoogTransCookies();
      window.location.reload();
    }
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    setUserMenuOpen(false);
    router.push('/login');
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setResults(null);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  function searchItemHref(group: string, item: any) {
    if (group === 'exams') return `/exams/${item.slug}`;
    if (group === 'courses') return `/courses/${item.id}`;
    if (group === 'testSeries') return `/test-series/${item.id}`;
    if (group === 'books') return '/books';
    if (group === 'notes') return '/study-notes';
    if (group === 'currentAffairs') return '/current-affairs';
    return `/search?q=${encodeURIComponent(query.trim())}`;
  }

  const loginHref =
    pathname && pathname !== '/' && pathname !== '/login'
      ? `/login?next=${encodeURIComponent(pathname)}`
      : '/login';
  const signupHref =
    pathname && pathname !== '/' && pathname !== '/register'
      ? `/register?next=${encodeURIComponent(pathname)}`
      : '/register';

  const totalResults = results
    ? Object.values(results).reduce((acc, arr) => acc + (arr?.length || 0), 0)
    : 0;

  const navLinkCls = (href: string) =>
    `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition ${
      pathname?.startsWith(href)
        ? 'bg-primary/10 text-primary dark:text-primary-soft'
        : 'text-slate-700 hover:bg-slate-100 hover:text-primary dark:text-slate-200 dark:hover:bg-slate-800'
    }`;

  // Shared Search Bar & Right Controls (Language switcher + Theme + Get Pass + Profile/Auth)
  const renderSearchBar = (wide = false) => (
    <form onSubmit={handleSearchSubmit} className={`relative hidden flex-1 md:block ${wide ? 'max-w-xl' : 'max-w-sm'}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search exams, courses, tests..."
        aria-label="Search EngineersGuru"
        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-ink placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
      />
      {query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-11 z-50 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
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
                  {list.slice(0, 4).map((item: any) => (
                    <Link
                      key={`${group}-${item.id}`}
                      href={searchItemHref(group, item)}
                      onClick={() => { setQuery(''); setResults(null); }}
                      className="block rounded-lg px-2 py-1.5 text-xs font-medium hover:bg-primary/10 dark:hover:bg-slate-800"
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
              className="mt-2 block rounded-lg bg-primary/10 px-3 py-1.5 text-center text-xs font-bold text-primary"
            >
              View all {totalResults}+ results →
            </Link>
          )}
        </div>
      )}
    </form>
  );

  const renderRightControls = () => (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      <div ref={langRef} translate="no" className="notranslate relative">
        <button
          type="button"
          onClick={() => setLangMenuOpen((v) => !v)}
          aria-expanded={langMenuOpen}
          aria-label="Select language"
          title={`Language: ${lang === 'EN' ? 'English' : 'Hindi'}`}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 transition hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <TranslateGlyph />
          <ChevronDown className={`h-3.5 w-3.5 text-slate-500 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`} />
        </button>

        {langMenuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-11 z-50 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => selectLang('EN')}
              className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm transition hover:bg-slate-100 dark:hover:bg-slate-800 ${
                lang === 'EN' ? 'bg-slate-50 font-bold text-primary dark:bg-slate-800/70' : 'font-medium text-ink dark:text-slate-100'
              }`}
            >
              <TranslateGlyph />
              <span className="flex-1">English</span>
              {lang === 'EN' && <span className="text-xs font-bold text-primary">✓</span>}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => selectLang('HI')}
              className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm transition hover:bg-slate-100 dark:hover:bg-slate-800 ${
                lang === 'HI' ? 'bg-slate-50 font-bold text-primary dark:bg-slate-800/70' : 'font-medium text-ink dark:text-slate-100'
              }`}
            >
              <TranslateGlyph />
              <span className="flex-1">Hindi</span>
              {lang === 'HI' && <span className="text-xs font-bold text-primary">✓</span>}
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Toggle light or dark theme"
      >
        {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <Link
        href="/pass"
        className="hidden items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 sm:inline-flex"
      >
        <Crown className="h-3.5 w-3.5" /> Get Pass
      </Link>

      {user ? (
        <div ref={userMenuRef} className="relative flex items-center gap-1.5">
          <Link
            href="/dashboard/student/notifications"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setUserMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:border-primary dark:border-slate-700"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
              {user.fullName?.[0]?.toUpperCase() || 'U'}
            </span>
            <span className="hidden sm:inline">{user.fullName.split(' ')[0]}</span>
            <ChevronDown className="h-3 w-3" />
          </button>
          {userMenuOpen && (
            <div className="absolute right-0 top-11 z-50 w-52 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-2xl dark:border-slate-700 dark:bg-slate-900">
              <Link href="/dashboard" onClick={() => setUserMenuOpen(false)} className="block rounded-lg px-3 py-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">My Dashboard</Link>
              <Link href="/select-exam" onClick={() => setUserMenuOpen(false)} className="block rounded-lg px-3 py-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">My Exams</Link>
              <Link href="/engineering/my-learning" onClick={() => setUserMenuOpen(false)} className="block rounded-lg px-3 py-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">My Learning &amp; Purchases</Link>
              <Link href="/account" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"><User className="h-3.5 w-3.5" /> Profile Settings</Link>
              {(user.role === 'admin' || user.role === 'super_admin') && (
                <Link href="/dashboard/admin/overview" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 font-bold text-primary">
                  <ShieldCheck className="h-3.5 w-3.5" /> Admin Console
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 flex w-full items-center gap-1.5 rounded-lg px-3 py-2 font-semibold text-danger hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-3.5 w-3.5" /> Logout
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAuthModal('login')}
            className="rounded-lg border border-primary/40 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/5 dark:text-primary-soft"
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setAuthModal('signup')}
            className="hidden rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-dark sm:inline-flex"
          >
            Sign Up
          </button>
        </div>
      )}
    </div>
  );

  // =========================================================================
  // LOGGED-IN SHELL (Testbook-style dark left sidebar + clean single top bar)
  // =========================================================================
  if (user) {
    const sidebarGroups: Array<{
      title?: string;
      items: Array<{
        label: string;
        href: string;
        icon: React.ComponentType<{ className?: string }>;
        badge?: { text: string; cls: string };
      }>;
    }> = [
      {
        items: [
          { label: 'Home', href: '/', icon: Home },
        ],
      },
      {
        title: 'LEARN',
        items: [
          { label: 'SuperCoaching', href: '/courses', icon: Sparkles },
          { label: 'Engineering Hub', href: '/engineering', icon: Wrench },
          { label: 'Live Classes', href: '/dashboard/student/live-classes', icon: Radio, badge: { text: 'LIVE', cls: 'bg-red-600 text-white' } },
          { label: 'E-Books', href: '/books', icon: Library },
        ],
      },
      {
        title: 'TESTS',
        items: [
          { label: 'Test Series', href: '/test-series', icon: ClipboardCheck },
          { label: 'Live Tests & Quizzes', href: '/quizzes', icon: PlayCircle },
          { label: 'Previous Year Papers', href: '/previous-papers', icon: FileText },
          { label: 'Study Notes', href: '/study-notes', icon: BookOpen, badge: { text: 'NEW', cls: 'bg-amber-500/90 text-slate-950' } },
          { label: 'Practice', href: '/practice', icon: Target },
          { label: 'Free Quizzes', href: '/quizzes', icon: Flame, badge: { text: 'NEW', cls: 'bg-amber-500/90 text-slate-950' } },
          { label: 'Attempted Tests', href: '/attempted-tests', icon: History },
          {
            label: 'Pass',
            href: '/pass',
            icon: Crown,
            badge: passBadge
              ? { text: passBadge.label, cls: passBadge.cls }
              : { text: 'PRO', cls: 'bg-primary/40 text-indigo-200' },
          },
          { label: 'Rank Predictor', href: '/rank-predictor', icon: TrendingUp, badge: { text: 'NEW', cls: 'bg-amber-500/90 text-slate-950' } },
        ],
      },
      {
        title: 'MISCELLANEOUS',
        items: [
          { label: 'My Dashboard', href: '/dashboard', icon: LayoutDashboard },
          { label: 'My Learning', href: '/engineering/my-learning', icon: HelpCircle },
          { label: 'Study Planner', href: '/study-planner', icon: Target },
          { label: 'Analytics', href: '/analytics', icon: TrendingUp },
          { label: 'Smart Revision', href: '/revision', icon: FileText },
          { label: 'Govt Jobs', href: '/jobs', icon: Newspaper },
          { label: 'Exams', href: '/select-exam', icon: Compass },
          { label: 'Current Affairs', href: '/current-affairs', icon: Newspaper },
          { label: 'Our Selections', href: '/selections', icon: Trophy },
          { label: 'Doubts', href: '/doubts', icon: MessageCircleQuestion },
          { label: 'Refer & Earn', href: '/refer', icon: Share2 },
          { label: 'Profile Settings', href: '/account', icon: User },
        ],
      },
    ];

    const renderSidebarBody = (isMobile = false) => (
      <div className="flex h-full flex-col bg-[#16191D] text-slate-300">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link href="/" onClick={isMobile ? () => setMobileOpen(false) : undefined} className="notranslate flex items-center gap-2.5" translate="no">
            <img src="/app-icon.png" alt="EngineersGuru" className="h-8 w-8 rounded-lg shadow-sm" />
            <div className="leading-none">
              <span className="block text-[15px] font-black tracking-tight text-white">EngineersGuru</span>
              <span className="block text-[9px] font-semibold uppercase tracking-widest text-indigo-300">Student Portal</span>
            </div>
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
          {sidebarGroups.map((group, gi) => (
            <div key={group.title || `top-${gi}`}>
              {group.title && (
                <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {group.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === '/'
                      ? pathname === '/'
                      : item.label === 'Live Tests & Quizzes'
                      ? false
                      : item.href === '/books'
                      ? pathname === '/books' || pathname?.startsWith('/books/') || pathname === '/ebooks' || pathname?.startsWith('/ebooks/')
                      : pathname === item.href || pathname?.startsWith(`${item.href}/`);
                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={isMobile ? () => setMobileOpen(false) : undefined}
                        className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                          active
                            ? 'bg-white/15 text-white shadow-sm'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none ${item.badge.cls}`}>
                            {item.badge.text}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-white/10 p-2.5">
          {(user.role === 'admin' || user.role === 'super_admin') && (
            <Link
              href="/dashboard/admin/overview"
              onClick={isMobile ? () => setMobileOpen(false) : undefined}
              className="flex items-center gap-2.5 rounded-lg bg-primary/20 px-3 py-2 text-xs font-bold text-indigo-200 hover:bg-primary/30"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin Console</span>
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    );

    return (
      <div className="flex min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
        {/* Desktop Fixed Dark Left Sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
          {renderSidebarBody(false)}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <aside className="relative z-10 w-64 max-w-[82vw] shadow-2xl">{renderSidebarBody(true)}</aside>
          </div>
        )}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              {renderSearchBar(true)}
            </div>
            {renderRightControls()}
          </header>

          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6">{children}</main>

          <div id="google_translate_element" className="hidden" aria-hidden="true" />
        </div>
      </div>
    );
  }

  // =========================================================================
  // GUEST SHELL (Public marketing top double-header — unchanged)
  // =========================================================================
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
      {/* Sticky Testbook-Style Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Mobile Menu + Brand + Nav Links */}
          <div className="flex items-center gap-2 lg:gap-4">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/" className="notranslate flex shrink-0 items-center gap-2" translate="no">
              <img
                src="/app-icon.png"
                alt="EngineersGuru"
                className="h-9 w-9 rounded-xl shadow-sm"
              />
              <div className="leading-none">
                <span className="block text-base font-black tracking-tight text-secondary dark:text-white">
                  EngineersGuru
                </span>
                <span className="hidden text-[9px] font-bold uppercase tracking-widest text-primary sm:block">
                  Exam Prep
                </span>
              </div>
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-0.5 lg:flex">
              {/* Exams Mega Dropdown */}
              <div ref={examsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setExamsOpen((v) => !v)}
                  aria-expanded={examsOpen}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition ${
                    pathname?.startsWith('/exams') || examsOpen
                      ? 'bg-primary/10 text-primary dark:text-primary-soft'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-primary dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  Exams <ChevronDown className={`h-3.5 w-3.5 transition-transform ${examsOpen ? 'rotate-180' : ''}`} />
                </button>

                {examsOpen && (
                  <div className="absolute left-0 top-11 z-50 grid w-[580px] grid-cols-3 gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                    {EXAMS_MENU.map((col) => (
                      <div key={col.title}>
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-primary">
                          {col.title}
                        </p>
                        <ul className="space-y-1">
                          {col.links.map((l) => (
                            <li key={l.label}>
                              <Link
                                href={l.href}
                                onClick={() => setExamsOpen(false)}
                                className="block rounded-md px-1.5 py-1 text-xs font-medium text-slate-700 hover:bg-primary/10 hover:text-primary dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                {l.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Link href="/courses" className={navLinkCls('/courses')}>Courses</Link>
              <Link href="/test-series" className={navLinkCls('/test-series')}>Test Series</Link>
              <Link href="/books" className={navLinkCls('/books')}>E-Books</Link>
              <Link href="/pass" className={navLinkCls('/pass')}>Pass</Link>
              <Link href="/current-affairs" className={navLinkCls('/current-affairs')}>Current Affairs</Link>
            </nav>
          </div>

          {/* Center: Search Bar */}
          {renderSearchBar(false)}

          {/* Right: Language + Theme + Get Pass + Auth */}
          {renderRightControls()}
        </div>

        {/* Sub-Header Strip: Guest Mode scrolls smoothly down on homepage; never jumps into private /dashboard! */}
        <div className="border-t border-slate-100 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mx-auto flex max-w-[1320px] items-center gap-1 overflow-x-auto px-4 py-1.5 text-[12px] font-semibold sm:px-6">
            {[
              { label: 'Home', href: '/', anchor: '' },
              { label: 'Engineering Hub', href: '/engineering', anchor: 'section-engineeringHub', badge: 'NEW' },
              { label: 'Study Notes', href: '/study-notes', anchor: 'section-books' },
              { label: 'Free Quizzes', href: '/quizzes', anchor: 'section-quizzes' },
              { label: 'Previous Papers', href: '/previous-papers', anchor: 'section-pyp' },
              { label: 'Practice Bank', href: '/practice', anchor: 'section-quizzes' },
              { label: 'Live Classes', href: '/dashboard/student/live-classes', anchor: 'section-liveClasses', badge: 'LIVE' },
              { label: 'Rank Predictor', href: '/rank-predictor', anchor: 'section-quizzes' },
              { label: 'Our Selections', href: '/selections', anchor: 'section-selections' },
              { label: 'Doubts', href: '/doubts', authOnly: true },
              { label: 'Refer & Earn', href: '/refer', authOnly: true },
            ].map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
              const cls = `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 transition ${
                active
                  ? 'bg-primary text-white'
                  : 'text-slate-600 hover:bg-white hover:text-primary dark:text-slate-300 dark:hover:bg-slate-800'
              }`;
              const inner = (
                <>
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none ${
                        item.badge === 'LIVE' ? 'bg-red-600 text-white' : 'bg-indigo-100 text-primary dark:bg-primary/30 dark:text-indigo-200'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              );

              // Guest Mode: never navigate into private dashboard/auth routes — scroll on homepage or open Login popup
              if (!user) {
                if (item.authOnly) {
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setAuthModal('login')}
                      className={cls}
                    >
                      {inner}
                    </button>
                  );
                }
                if (item.anchor) {
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        if (pathname === '/') {
                          const target = document.getElementById(item.anchor);
                          if (target) {
                            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            return;
                          }
                        }
                        router.push(`/#${item.anchor}`);
                      }}
                      className={cls}
                    >
                      {inner}
                    </button>
                  );
                }
              }

              return (
                <Link key={item.href} href={item.href} className={cls}>
                  {inner}
                </Link>
              );
            })}
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <span className="text-base font-black text-secondary dark:text-white">EngineersGuru</span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-3 text-sm font-semibold">
              {[
                ['Home', '/'],
                ['Exams', '/exams'],
                ['Engineering Hub', '/engineering'],
                ['Courses / Super Coaching', '/courses'],
                ['Test Series', '/test-series'],
                ['E-Books & Notes', '/books'],
                ['EngineersGuru Pass', '/pass'],
                ['Current Affairs', '/current-affairs'],
                ['Previous Year Papers', user ? '/previous-papers' : '/#section-pyp'],
                ['Free Quizzes', user ? '/quizzes' : '/#section-quizzes'],
                ['Live Classes', user ? '/dashboard/student/live-classes' : '/#section-liveClasses'],
                ['Rank Predictor', user ? '/rank-predictor' : '/#section-quizzes'],
                ['Search', '/search'],
              ].map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-lg px-3 py-2 hover:bg-primary/10 hover:text-primary"
                >
                  {label}
                </Link>
              ))}
              {user && (
                <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-primary/10">My Dashboard</Link>
                  <Link href="/engineering/my-learning" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-primary/10">My Learning</Link>
                  <Link href="/account" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-primary/10">Profile</Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6">{children}</main>

      {/* Hidden Google Translate mount */}
      <div id="google_translate_element" className="hidden" aria-hidden="true" />

      {/* Testbook-style Login / Sign Up Popup with Google & Mobile OTP */}
      <AuthModal
        open={authModal !== null}
        initialMode={authModal || 'login'}
        nextPath={pathname && pathname !== '/' && pathname !== '/login' && pathname !== '/register' ? pathname : null}
        onClose={() => setAuthModal(null)}
      />

      {/* Complete Dark-Navy Testbook-Style Footer */}
      <SiteFooter />
    </div>
  );
}
