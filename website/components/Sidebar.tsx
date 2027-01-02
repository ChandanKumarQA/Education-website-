'use client';

import Link from 'next/link';
import {
  Home,
  Video,
  MessageCircleQuestion,
  ClipboardCheck,
  BookOpen,
  Library,
  ShoppingBag,
  Bell,
  HelpCircle,
  ShieldCheck,
  Share2,
  LogOut,
  GraduationCap,
  X,
} from 'lucide-react';

export interface SidebarItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export interface SidebarSection {
  title: string;
  items: SidebarItem[];
}

const STUDENT_SECTIONS: SidebarSection[] = [
  {
    title: 'LEARN',
    items: [
      { label: 'Home', href: '/dashboard/student/my-courses', icon: Home },
      { label: 'Live Classes', href: '/dashboard/student/live-classes', icon: Video, badge: 'LIVE' },
      { label: 'Doubts', href: '/dashboard/student/doubts', icon: MessageCircleQuestion },
      { label: 'Test Series', href: '/test-series', icon: ClipboardCheck },
    ],
  },
  {
    title: 'BOOKS',
    items: [
      { label: 'E-Books', href: '/dashboard/student/e-books', icon: BookOpen },
      { label: 'Online Books', href: '/dashboard/student/online-books', icon: Library },
    ],
  },
  {
    title: 'HISTORY',
    items: [
      { label: 'My Orders', href: '/dashboard/student/my-orders', icon: ShoppingBag },
      { label: 'Notifications', href: '/dashboard/student/notifications', icon: Bell },
    ],
  },
  {
    title: 'HELP & SUPPORT',
    items: [
      { label: 'FAQs', href: '/dashboard/student/faqs', icon: HelpCircle },
      { label: 'Privacy Policy', href: '/privacy', icon: ShieldCheck },
    ],
  },
  {
    title: 'REFER',
    items: [
      { label: 'Refer & Share', href: '/dashboard/student/refer', icon: Share2 },
    ],
  },
];

interface SidebarProps {
  activePath?: string;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onLogout?: () => void;
}

export default function Sidebar({
  activePath = '/dashboard/student/my-courses',
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-secondary text-slate-200">
      {/* Brand Logo */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-white">EngineersGuru</span>
            <span className="block text-[10px] font-medium uppercase tracking-widest text-primary-light/80">
              Coaching LMS
            </span>
          </div>
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {STUDENT_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {section.title}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePath === item.href;
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      onClick={onCloseMobile}
                      className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-primary text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">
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
      </nav>

      {/* Logout Button */}
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-300 transition hover:bg-red-500/15 hover:text-red-200"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shrink-0 lg:block">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-secondary/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] shrink-0 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
