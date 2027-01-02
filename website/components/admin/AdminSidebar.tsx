'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  CalendarRange,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Crown,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Film,
  FolderTree,
  Globe,
  HelpCircle,
  KeyRound,
  Layers,
  LayoutDashboard,
  Library,
  LifeBuoy,
  LogOut,
  MessageCircleQuestion,
  Newspaper,
  Plug,
  RotateCcw,
  ScrollText,
  Settings,
  Share2,
  Shield,
  ShoppingCart,
  Tag,
  TrendingUp,
  Trophy,
  Upload,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';

export interface AdminNavGroup {
  title: string;
  items: Array<{
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    title: 'OVERVIEW',
    items: [
      { label: 'Dashboard', href: '/dashboard/admin/overview', icon: LayoutDashboard },
      { label: 'Upload Center', href: '/dashboard/admin/upload-center', icon: Upload },
    ],
  },
  {
    title: 'UPLOAD & CREATE',
    items: [
      { label: 'Test Series Upload', href: '/dashboard/admin/cms-test-series', icon: FileSpreadsheet },
      { label: 'Practice Questions CMS', href: '/dashboard/admin/cms-practice', icon: HelpCircle },
      { label: 'Recorded Lectures', href: '/dashboard/admin/cms-videos', icon: Film },
      { label: 'Live Classes', href: '/dashboard/admin/cms-live-classes', icon: Video },
      { label: 'Current Affairs', href: '/dashboard/admin/cms-current-affairs', icon: Newspaper },
      { label: 'Study Notes Upload', href: '/dashboard/admin/study-notes', icon: FileText },
      { label: 'E-Books Upload', href: '/dashboard/admin/books', icon: Library },
      { label: 'Job Updates', href: '/dashboard/admin/cms-jobs', icon: Globe },
      { label: 'Question Bank CSV', href: '/dashboard/admin/question-bank', icon: HelpCircle },
    ],
  },
  {
    title: 'MANAGE CONTENT',
    items: [
      { label: 'Exam Management', href: '/dashboard/admin/exam-management', icon: FolderTree },
      { label: 'Engineering CMS', href: '/dashboard/admin/cms-engineering', icon: Layers },
      { label: 'Courses Directory', href: '/dashboard/admin/courses', icon: BookOpen },
      { label: 'Batches', href: '/dashboard/admin/batches', icon: CalendarRange },
      { label: 'Exams', href: '/dashboard/admin/exams', icon: BookOpen },
      { label: 'Subjects', href: '/dashboard/admin/subjects', icon: BookMarked },
      { label: 'Topics', href: '/dashboard/admin/topics', icon: Layers },
      { label: 'Test Series List', href: '/dashboard/admin/test-series', icon: FileCheck2 },
      { label: 'Mock & Live Tests', href: '/dashboard/admin/tests', icon: FileSpreadsheet },
      { label: 'Lecture Review Queue', href: '/dashboard/admin/recorded-lectures', icon: Film },
      { label: 'Live Classes List', href: '/dashboard/admin/live-classes', icon: Video },
      { label: 'Study Notes List', href: '/dashboard/admin/study-notes', icon: FileText },
      { label: 'Books List', href: '/dashboard/admin/books', icon: Library },
      { label: 'Current Affairs List', href: '/dashboard/admin/current-affairs', icon: Newspaper },
      { label: 'Job Updates List', href: '/dashboard/admin/jobs', icon: Globe },
      { label: 'Rank Predictor', href: '/dashboard/admin/rank-predictor', icon: TrendingUp },
      { label: 'Public Visibility', href: '/dashboard/admin/public-visibility', icon: Globe },
      { label: 'SEO Settings', href: '/dashboard/admin/seo', icon: Globe },
    ],
  },
  {
    title: 'MANAGE USERS & ACCESS',
    items: [
      { label: 'Students', href: '/dashboard/admin/students', icon: Users },
      { label: 'Teachers', href: '/dashboard/admin/teachers', icon: UserCheck },
      { label: 'Course Access & Validity', href: '/dashboard/admin/course-access', icon: ClipboardList },
      { label: 'Roles & Permissions', href: '/dashboard/admin/roles', icon: Shield },
      { label: 'Audit Logs', href: '/dashboard/admin/audit-logs', icon: ScrollText },
    ],
  },
  {
    title: 'COMMERCE & PASS',
    items: [
      { label: 'Pass Management', href: '/dashboard/admin/pass-management', icon: Crown },
      { label: 'Pass Plans', href: '/dashboard/admin/plans', icon: Crown },
      { label: 'Coupons', href: '/dashboard/admin/coupons', icon: Tag },
      { label: 'Pass Orders', href: '/dashboard/admin/pass-orders', icon: ShoppingCart },
      { label: 'Pass Refunds', href: '/dashboard/admin/pass-refunds', icon: RotateCcw },
      { label: 'Course Orders', href: '/dashboard/admin/course-orders', icon: CreditCard },
      { label: 'Activation Codes', href: '/dashboard/admin/activation-codes', icon: KeyRound },
      { label: 'Revenue Reports', href: '/dashboard/admin/revenue-reports', icon: BarChart3 },
    ],
  },
  {
    title: 'ENGAGEMENT & SETTINGS',
    items: [
      { label: 'Doubts', href: '/dashboard/admin/doubts', icon: MessageCircleQuestion },
      { label: 'Referrals', href: '/dashboard/admin/referrals', icon: Share2 },
      { label: 'Selections', href: '/dashboard/admin/selections', icon: Trophy },
      { label: 'Reviews Moderation', href: '/dashboard/admin/reviews', icon: UserCheck },
      { label: 'Banners', href: '/dashboard/admin/banners', icon: Globe },
      { label: 'Notifications', href: '/dashboard/admin/notifications', icon: Bell },
      { label: 'Support Tickets', href: '/dashboard/admin/support-tickets', icon: LifeBuoy },
      { label: 'Contact Inquiries', href: '/dashboard/admin/inquiries', icon: MessageCircleQuestion },
      { label: 'Career Applications', href: '/dashboard/admin/career-applications', icon: Users },
      { label: 'CMS Pages', href: '/dashboard/admin/cms', icon: FileText },
      { label: 'Integrations', href: '/dashboard/admin/integrations', icon: Plug },
      { label: 'System Settings', href: '/dashboard/admin/general-settings', icon: Settings },
    ],
  },
];

export const TEACHER_NAV_GROUPS: AdminNavGroup[] = [
  {
    title: 'TEACHING',
    items: [
      { label: 'Upload Center', href: '/dashboard/admin/upload-center', icon: Upload },
      { label: 'My Courses', href: '/dashboard/teacher/my-courses', icon: BookOpen },
      { label: 'My Batches', href: '/dashboard/teacher/my-batches', icon: CalendarRange },
    ],
  },
  {
    title: 'UPLOAD & CREATE',
    items: [
      { label: 'Batches / Courses Upload', href: '/dashboard/admin/courses', icon: BookOpen },
      { label: 'Batch Groups', href: '/dashboard/admin/batches', icon: CalendarRange },
      { label: 'Test Series Upload', href: '/dashboard/admin/cms-test-series', icon: FileSpreadsheet },
      { label: 'Practice Questions CMS', href: '/dashboard/admin/cms-practice', icon: HelpCircle },
      { label: 'Recorded Lectures', href: '/dashboard/admin/cms-videos', icon: Film },
      { label: 'Live Classes', href: '/dashboard/admin/cms-live-classes', icon: Video },
      { label: 'Current Affairs', href: '/dashboard/admin/cms-current-affairs', icon: Newspaper },
      { label: 'Study Notes Upload', href: '/dashboard/admin/study-notes', icon: FileText },
      { label: 'E-Books Upload', href: '/dashboard/admin/books', icon: Library },
      { label: 'Question Bank CSV', href: '/dashboard/admin/question-bank', icon: HelpCircle },
    ],
  },
];

export const TEACHER_ALLOWED_ADMIN_PATHS = new Set<string>([
  '/dashboard/admin/upload-center',
  '/dashboard/admin/courses',
  '/dashboard/admin/batches',
  '/dashboard/admin/cms-test-series',
  '/dashboard/admin/cms-practice',
  '/dashboard/admin/cms-videos',
  '/dashboard/admin/cms-live-classes',
  '/dashboard/admin/cms-current-affairs',
  '/dashboard/admin/cms-library',
  '/dashboard/admin/question-bank',
  '/dashboard/admin/test-series',
  '/dashboard/admin/tests',
  '/dashboard/admin/live-classes',
  '/dashboard/admin/study-notes',
  '/dashboard/admin/books',
  '/dashboard/admin/current-affairs',
]);

interface AdminSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
  userRole?: string;
}

export default function AdminSidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  onLogout,
  userRole,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const isTeacher = userRole === 'teacher';
  const navGroups = isTeacher ? TEACHER_NAV_GROUPS : ADMIN_NAV_GROUPS;
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    OVERVIEW: true,
    TEACHING: true,
    'UPLOAD & CREATE': true,
    'MANAGE CONTENT': true,
    'MANAGE USERS & ACCESS': true,
    'COMMERCE & PASS': false,
    'ENGAGEMENT & SETTINGS': false,
  });

  function toggleGroup(title: string) {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  }

  const sidebarBody = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col bg-secondary text-slate-200">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link href={isTeacher ? '/dashboard/admin/upload-center' : '/dashboard/admin/overview'} className="flex items-center gap-2.5 overflow-hidden">
            <img
              src="/app-icon.png"
              alt="EngineersGuru"
              className="h-9 w-9 shrink-0 rounded-xl bg-white object-contain shadow-sm"
            />
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-extrabold text-white">EngineersGuru</span>
                <span className="block text-[10px] font-semibold uppercase tracking-widest text-accent-soft">
                  {isTeacher ? 'Teacher Console' : 'Admin Console'}
                </span>
              </div>
            )}
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-4">
          {navGroups.map((group) => {
            const expanded = isCollapsed ? true : openGroups[group.title] ?? true;
            return (
              <div key={group.title}>
                {!isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.title)}
                    className="mb-1 flex w-full items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${expanded ? '' : '-rotate-90'}`}
                    />
                  </button>
                )}
                {expanded && (
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={isMobile ? onCloseMobile : undefined}
                            title={isCollapsed ? item.label : undefined}
                            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                              active
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-slate-300 hover:bg-white/10 hover:text-white'
                            } ${isCollapsed ? 'justify-center px-2' : ''}`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-white/10 p-2.5">
          <Link
            href="/"
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white ${isCollapsed ? 'justify-center' : ''}`}
          >
            <Globe className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Student Portal</span>}
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200 ${isCollapsed ? 'justify-center' : ''}`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden transition-all duration-200 lg:block"
        style={{ width: collapsed ? '4.5rem' : '16rem' }}
      >
        {sidebarBody(false)}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative z-10 w-64 max-w-[82vw] shadow-2xl">{sidebarBody(true)}</aside>
        </div>
      )}
    </>
  );
}
