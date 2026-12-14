'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  UserCog,
  Shield,
  BookOpen,
  FolderTree,
  BookMarked,
  Layers,
  CalendarRange,
  ClipboardList,
  Video,
  Film,
  FileText,
  PlaySquare,
  FileCheck2,
  FileSpreadsheet,
  HelpCircle,
  BarChart3,
  Trophy,
  ShoppingCart,
  CreditCard,
  RotateCcw,
  Tag,
  TrendingUp,
  Bell,
  Megaphone,
  LifeBuoy,
  PieChart,
  LineChart,
  Activity,
  Globe,
  Smartphone,
  Wallet,
  Radio,
  Settings,
  User,
  LogOut,
  ChevronDown,
  GraduationCap,
  X,
} from 'lucide-react';

export interface AdminNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    title: 'OVERVIEW',
    items: [{ label: 'Dashboard', href: '/dashboard/admin/overview', icon: LayoutDashboard }],
  },
  {
    title: 'USER MANAGEMENT',
    items: [
      { label: 'Students', href: '/dashboard/admin/students', icon: Users },
      { label: 'Teachers', href: '/dashboard/admin/teachers', icon: UserCheck },
      { label: 'Staff', href: '/dashboard/admin/staff', icon: UserCog },
      { label: 'Roles & Permissions', href: '/dashboard/admin/roles', icon: Shield },
    ],
  },
  {
    title: 'ACADEMIC MANAGEMENT',
    items: [
      { label: 'Courses', href: '/dashboard/admin/courses', icon: BookOpen },
      { label: 'Categories', href: '/dashboard/admin/categories', icon: FolderTree },
      { label: 'Subjects', href: '/dashboard/admin/subjects', icon: BookMarked },
      { label: 'Chapters', href: '/dashboard/admin/chapters', icon: Layers },
      { label: 'Batches', href: '/dashboard/admin/batches', icon: CalendarRange },
      { label: 'Enrollments', href: '/dashboard/admin/enrollments', icon: ClipboardList },
      { label: 'Course Access', href: '/dashboard/admin/course-access', icon: Shield },
    ],
  },
  {
    title: 'LEARNING MANAGEMENT',
    items: [
      { label: 'Live Classes', href: '/dashboard/admin/live-classes', icon: Video },
      { label: 'Recorded Lectures', href: '/dashboard/admin/recorded-lectures', icon: Film },
      { label: 'Study Materials', href: '/dashboard/admin/study-materials', icon: FileText },
      { label: 'Video Library', href: '/dashboard/admin/video-library', icon: PlaySquare },
    ],
  },
  {
    title: 'EXAM MANAGEMENT',
    items: [
      { label: 'Test Series', href: '/dashboard/admin/test-series', icon: FileCheck2 },
      { label: 'Tests', href: '/dashboard/admin/tests', icon: FileSpreadsheet },
      { label: 'Question Bank', href: '/dashboard/admin/question-bank', icon: HelpCircle },
      { label: 'Results', href: '/dashboard/admin/results', icon: BarChart3 },
      { label: 'Leaderboard', href: '/dashboard/admin/leaderboard', icon: Trophy },
    ],
  },
  {
    title: 'FINANCE',
    items: [
      { label: 'Course Orders', href: '/dashboard/admin/course-orders', icon: ShoppingCart },
      { label: 'Payments', href: '/dashboard/admin/payments', icon: CreditCard },
      { label: 'Successful Payments', href: '/dashboard/admin/successful-payments', icon: CreditCard },
      { label: 'Pending Payments', href: '/dashboard/admin/pending-payments', icon: CreditCard },
      { label: 'Failed Payments', href: '/dashboard/admin/failed-payments', icon: CreditCard },
      { label: 'Refunds', href: '/dashboard/admin/refunds', icon: RotateCcw },
      { label: 'Revenue Reports', href: '/dashboard/admin/revenue-reports', icon: TrendingUp },
    ],
  },
  {
    title: 'COMMUNICATION',
    items: [
      { label: 'Notifications', href: '/dashboard/admin/notifications', icon: Bell },
      { label: 'Announcements', href: '/dashboard/admin/announcements', icon: Megaphone },
      { label: 'Support Tickets', href: '/dashboard/admin/support-tickets', icon: LifeBuoy },
    ],
  },
  {
    title: 'ANALYTICS',
    items: [
      { label: 'Student Analytics', href: '/dashboard/admin/student-analytics', icon: PieChart },
      { label: 'Course Analytics', href: '/dashboard/admin/course-analytics', icon: LineChart },
      { label: 'Teacher Analytics', href: '/dashboard/admin/teacher-analytics', icon: Activity },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { label: 'Website Settings', href: '/dashboard/admin/website-settings', icon: Globe },
      { label: 'App Settings', href: '/dashboard/admin/app-settings', icon: Smartphone },
      { label: 'Payment Settings', href: '/dashboard/admin/payment-settings', icon: Wallet },
      { label: 'Live Streaming Settings', href: '/dashboard/admin/live-settings', icon: Radio },
      { label: 'General Settings', href: '/dashboard/admin/general-settings', icon: Settings },
    ],
  },
];

interface AdminSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

export default function AdminSidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    OVERVIEW: true,
    'USER MANAGEMENT': true,
    'ACADEMIC MANAGEMENT': true,
    'LEARNING MANAGEMENT': true,
    'EXAM MANAGEMENT': true,
    FINANCE: true,
    COMMUNICATION: false,
    ANALYTICS: false,
    SYSTEM: false,
  });

  function toggleGroup(title: string) {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  }

  const sidebarBody = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col bg-secondary text-slate-200">
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link href="/dashboard/admin/overview" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-white">
                  Education LMS
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-widest text-primary-light/80">
                  Admin Panel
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

        {/* Menu Groups */}
        <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-4">
          {ADMIN_NAV_GROUPS.map((group) => {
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
                            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-all ${active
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

        {/* Bottom Menu */}
        <div className="shrink-0 space-y-1 border-t border-white/10 p-2.5">
          <Link
            href="/dashboard/admin/profile"
            title={isCollapsed ? 'Profile' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white ${isCollapsed ? 'justify-center px-2' : ''
              }`}
          >
            <User className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Profile</span>}
          </Link>
          <Link
            href="/dashboard/admin/help"
            title={isCollapsed ? 'Help & Support' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white ${isCollapsed ? 'justify-center px-2' : ''
              }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span>Help & Support</span>}
          </Link>
          <button
            type="button"
            onClick={onLogout}
            title={isCollapsed ? 'Logout' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-red-300 transition hover:bg-red-500/15 hover:text-red-200 ${isCollapsed ? 'justify-center px-2' : ''
              }`}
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
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden transition-all duration-200 lg:block ${collapsed ? 'w-18' : 'w-64'
          }`}
        style={{ width: collapsed ? '4.5rem' : '16rem' }}
      >
        {sidebarBody(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-secondary/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] shrink-0 shadow-2xl">
            {sidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
