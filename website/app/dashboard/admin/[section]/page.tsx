'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Plus,
  Search,
  Download,
  Edit,
  Trash2,
  Eye,
  CheckCircle2,
  Send,
  Save,
} from 'lucide-react';
import Modal from '@/components/admin/Modal';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import Pagination from '@/components/admin/Pagination';
import FinanceOrdersView from '@/components/admin/FinanceOrdersView';
import CourseAccessView from '@/components/admin/CourseAccessView';
import {
  MOCK_STUDENTS,
  MOCK_TEACHERS,
  MOCK_COURSE_PERF,
  MOCK_UPCOMING_CLASSES,
  MOCK_TRANSACTIONS,
  StudentRecord,
  TeacherRecord,
} from '@/services/adminMock';

const SECTION_META: Record<string, { title: string; subtitle: string; addLabel?: string }> = {
  students: { title: 'Student Management', subtitle: 'Manage registered students, enrollments, and status.', addLabel: 'Add Student' },
  teachers: { title: 'Teacher Management', subtitle: 'Manage faculty profiles, assigned courses, and batches.', addLabel: 'Add Teacher' },
  staff: { title: 'Staff Management', subtitle: 'Manage administrative staff and moderators.', addLabel: 'Add Staff' },
  roles: { title: 'Roles & Permissions', subtitle: 'Configure role-based access control (RBAC).', addLabel: 'Create Role' },
  courses: { title: 'Course Management', subtitle: 'Create, publish, and organize courses, subjects, and chapters.', addLabel: 'Create Course' },
  categories: { title: 'Categories', subtitle: 'Organize courses into exam and subject categories.', addLabel: 'Add Category' },
  subjects: { title: 'Subjects', subtitle: 'Manage subjects linked to courses.', addLabel: 'Add Subject' },
  chapters: { title: 'Chapters', subtitle: 'Manage chapters and topic ordering.', addLabel: 'Add Chapter' },
  batches: { title: 'Batch Management', subtitle: 'Manage live & recorded batches, teachers, and timetables.', addLabel: 'Create Batch' },
  enrollments: { title: 'Enrollments', subtitle: 'Track student course enrollments and access.', addLabel: 'Manual Enroll' },
  'live-classes': { title: 'Live Class Management', subtitle: 'Schedule LiveKit/Zoom classes and view attendance.', addLabel: 'Schedule Class' },
  'recorded-lectures': { title: 'Recorded Lectures', subtitle: 'Upload, order, and publish recorded video lectures.', addLabel: 'Upload Video' },
  'study-materials': { title: 'Study Materials', subtitle: 'Manage PDFs, notes, and e-books.', addLabel: 'Upload PDF' },
  'video-library': { title: 'Video Library', subtitle: 'Centralized secure video storage and CDN assets.', addLabel: 'Add Video' },
  'test-series': { title: 'Test Series Management', subtitle: 'Create test series, mock tests, and configure negative marking.', addLabel: 'Create Test Series' },
  tests: { title: 'Tests', subtitle: 'Manage individual tests, duration, and marks.', addLabel: 'Create Test' },
  'question-bank': { title: 'Question Bank', subtitle: 'Manage MCQs, explanations, and difficulty levels.', addLabel: 'Add Question' },
  results: { title: 'Exam Results', subtitle: 'Review student test attempts and scores.' },
  leaderboard: { title: 'Leaderboard', subtitle: 'Top performers across All-India mock tests.' },
  orders: { title: 'Orders', subtitle: 'View all course and test series orders.' },
  payments: { title: 'Payment Management', subtitle: 'Track Razorpay transactions, status, and settlements.' },
  refunds: { title: 'Refund Management', subtitle: 'Process and track student refund requests.' },
  coupons: { title: 'Coupon Management', subtitle: 'Create discount codes and track redemptions.', addLabel: 'Create Coupon' },
  'revenue-reports': { title: 'Revenue Reports', subtitle: 'Detailed financial and revenue breakdown.' },
  notifications: { title: 'Notifications Management', subtitle: 'Send Firebase Cloud Messaging (FCM) push notifications.' },
  announcements: { title: 'Announcements', subtitle: 'Broadcast announcements to batches and courses.', addLabel: 'New Announcement' },
  'support-tickets': { title: 'Support Tickets', subtitle: 'Resolve student and teacher support requests.' },
  'student-analytics': { title: 'Student Analytics', subtitle: 'Registration trends, retention, and active learners.' },
  'course-analytics': { title: 'Course Analytics', subtitle: 'Completion rates, watch time, and revenue per course.' },
  'teacher-analytics': { title: 'Teacher Analytics', subtitle: 'Class attendance, ratings, and student feedback.' },
  'website-settings': { title: 'Website Settings', subtitle: 'Configure website branding, SEO, and domain.' },
  'app-settings': { title: 'App Settings', subtitle: 'Configure Android & iOS Flutter app versions.' },
  'payment-settings': { title: 'Payment Settings', subtitle: 'Configure Razorpay keys, currency, and webhooks.' },
  'live-settings': { title: 'Live Streaming Settings', subtitle: 'Configure Zoom and LiveKit server credentials.' },
  'general-settings': { title: 'General Settings', subtitle: 'Institute name, contact email, phone, and address.' },
  profile: { title: 'Admin Profile', subtitle: 'Manage your personal details and password.' },
  help: { title: 'Help & Support', subtitle: 'Documentation and system support.' },
};

export default function AdminSectionPage() {
  const params = useParams<{ section: string }>();
  const section = params?.section || 'students';
  const meta = SECTION_META[section] || {
    title: section.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    subtitle: 'Manage platform records and configuration.',
  };

  const [students, setStudents] = useState<StudentRecord[]>(MOCK_STUDENTS);
  const [teachers, setTeachers] = useState<TeacherRecord[]>(MOCK_TEACHERS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Form states for Add Modal
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;

    if (section === 'students') {
      setStudents((prev) => [
        {
          id: `STU-${1000 + prev.length + 1}`,
          name: newName,
          email: newEmail || `${newName.toLowerCase().replace(/\s+/g, '.')}@lms.test`,
          mobile: newPhone || '+91 98765 00000',
          enrolledCourses: 0,
          registeredAt: new Date().toISOString().slice(0, 10),
          status: 'Active',
        },
        ...prev,
      ]);
    } else if (section === 'teachers') {
      setTeachers((prev) => [
        {
          id: `TCH-${200 + prev.length + 1}`,
          name: newName,
          email: newEmail || `${newName.toLowerCase().replace(/\s+/g, '.')}@lms.test`,
          phone: newPhone || '+91 98111 00000',
          assignedCourses: 0,
          totalStudents: 0,
          status: 'Active',
        },
        ...prev,
      ]);
    }

    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setAddOpen(false);
    showToast(`${meta.addLabel || 'Record'} saved successfully.`);
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    if (section === 'students') {
      setStudents((prev) => prev.filter((s) => s.id !== deleteTarget));
    } else if (section === 'teachers') {
      setTeachers((prev) => prev.filter((t) => t.id !== deleteTarget));
    }
    setDeleteTarget(null);
    showToast('Record deleted.');
  }

  const isSettings = section.endsWith('-settings') || section === 'profile';
  const isNotifications = section === 'notifications' || section === 'announcements';
  const financeStatusMap: Record<string, string> = {
    'course-orders': 'all',
    payments: 'all',
    'successful-payments': 'paid',
    'pending-payments': 'created',
    'failed-payments': 'failed',
    refunds: 'refunded',
    'revenue-reports': 'paid',
  };
  const isFinance = section in financeStatusMap;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-ink dark:text-white sm:text-2xl">{meta.title}</h2>
          <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">{meta.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => showToast('Exported CSV report.')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          {meta.addLabel && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-dark"
            >
              <Plus className="h-4 w-4" />
              {meta.addLabel}
            </button>
          )}
        </div>
      </div>

      {/* Settings View */}
      {section === 'course-access' ? (
        <CourseAccessView />
      ) : isFinance ? (
        <FinanceOrdersView defaultStatus={financeStatusMap[section]} />
      ) : isSettings ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast('Settings saved successfully.');
          }}
          className="grid grid-cols-1 gap-5 rounded-2xl border border-slate-100 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink dark:text-slate-200">Institute / Platform Name</label>
            <input
              defaultValue="Education LMS"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink dark:text-slate-200">Support Email</label>
            <input
              defaultValue="support@educationlms.in"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink dark:text-slate-200">Currency / Gateway</label>
            <input
              defaultValue="INR (₹) • Razorpay"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink dark:text-slate-200">Live Streaming Provider</label>
            <select className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800">
              <option>LiveKit Cloud</option>
              <option>Zoom SDK</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-primary-dark"
            >
              <Save className="h-4 w-4" />
              Save Configuration
            </button>
          </div>
        </form>
      ) : isNotifications ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast('Push notification queued via Firebase Cloud Messaging.');
          }}
          className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Notification Title</label>
              <input
                required
                placeholder="e.g. Live Class Starting in 15 mins"
                className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Target Audience</label>
              <select className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800">
                <option>All Students</option>
                <option>Full Stack Web Dev Batch</option>
                <option>Data Science Bootcamp</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Message Body</label>
            <textarea
              rows={3}
              required
              placeholder="Write your announcement or push notification message..."
              className="w-full rounded-xl border border-slate-200 bg-surface p-3.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-primary-dark"
          >
            <Send className="h-4 w-4" />
            Send Notification
          </button>
        </form>
      ) : (
        /* Data Table View for Students, Teachers, Courses, Payments, etc. */
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          {/* Search & Filter Bar */}
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${meta.title.toLowerCase()}...`}
                className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-xs outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs font-semibold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            {section === 'students' ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Student ID</th>
                    <th className="px-5 py-3 font-semibold">Name</th>
                    <th className="px-5 py-3 font-semibold">Email</th>
                    <th className="px-5 py-3 font-semibold">Mobile</th>
                    <th className="px-5 py-3 font-semibold">Courses</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {students
                    .filter(
                      (s) =>
                        (statusFilter === 'All' || s.status === statusFilter) &&
                        (s.name.toLowerCase().includes(search.toLowerCase()) ||
                          s.email.toLowerCase().includes(search.toLowerCase())),
                    )
                    .map((s) => (
                      <tr key={s.id} className="hover:bg-surface/60 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5 font-mono text-[11px] font-semibold">{s.id}</td>
                        <td className="px-5 py-3.5 font-semibold text-ink dark:text-white">{s.name}</td>
                        <td className="px-5 py-3.5 text-ink-muted">{s.email}</td>
                        <td className="px-5 py-3.5 text-ink-muted">{s.mobile}</td>
                        <td className="px-5 py-3.5">{s.enrolledCourses}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              s.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-ink-muted'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button type="button" onClick={() => showToast(`Viewing ${s.name}`)} className="text-ink-muted hover:text-primary" aria-label="View">
                              <Eye className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => setAddOpen(true)} className="text-ink-muted hover:text-primary" aria-label="Edit">
                              <Edit className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => setDeleteTarget(s.id)} className="text-ink-muted hover:text-accent" aria-label="Delete">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            ) : section === 'teachers' ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Teacher Name</th>
                    <th className="px-5 py-3 font-semibold">Email</th>
                    <th className="px-5 py-3 font-semibold">Phone</th>
                    <th className="px-5 py-3 font-semibold">Courses</th>
                    <th className="px-5 py-3 font-semibold">Students</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {teachers
                    .filter((t) => t.name.toLowerCase().includes(search.toLowerCase()))
                    .map((t) => (
                      <tr key={t.id} className="hover:bg-surface/60 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5 font-semibold text-ink dark:text-white">{t.name}</td>
                        <td className="px-5 py-3.5 text-ink-muted">{t.email}</td>
                        <td className="px-5 py-3.5 text-ink-muted">{t.phone}</td>
                        <td className="px-5 py-3.5">{t.assignedCourses}</td>
                        <td className="px-5 py-3.5">{t.totalStudents.toLocaleString()}</td>
                        <td className="px-5 py-3.5">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            {t.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button type="button" onClick={() => setDeleteTarget(t.id)} className="text-ink-muted hover:text-accent" aria-label="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            ) : section === 'payments' || section === 'orders' || section === 'refunds' ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Transaction ID</th>
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-5 py-3 font-semibold">Course</th>
                    <th className="px-5 py-3 font-semibold">Method</th>
                    <th className="px-5 py-3 font-semibold">Amount</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {MOCK_TRANSACTIONS.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3.5 font-mono text-[11px] font-semibold">{t.id}</td>
                      <td className="px-5 py-3.5 font-semibold text-ink dark:text-white">{t.student}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{t.course}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{t.method}</td>
                      <td className="px-5 py-3.5 font-semibold">{t.amount}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            t.status === 'Success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-accent'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : section === 'live-classes' ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Class Title</th>
                    <th className="px-5 py-3 font-semibold">Teacher</th>
                    <th className="px-5 py-3 font-semibold">Batch</th>
                    <th className="px-5 py-3 font-semibold">Schedule</th>
                    <th className="px-5 py-3 font-semibold">Enrolled</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {MOCK_UPCOMING_CLASSES.map((lc) => (
                    <tr key={lc.id}>
                      <td className="px-5 py-3.5 font-semibold text-ink dark:text-white">{lc.title}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{lc.teacher}</td>
                      <td className="px-5 py-3.5">{lc.batch}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{lc.date} • {lc.time}</td>
                      <td className="px-5 py-3.5">{lc.students}</td>
                      <td className="px-5 py-3.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${lc.status === 'Live' ? 'bg-red-50 text-accent' : 'bg-primary-light text-primary-dark'}`}>
                          {lc.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-surface text-ink-muted dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Title / Name</th>
                    <th className="px-5 py-3 font-semibold">Faculty / Owner</th>
                    <th className="px-5 py-3 font-semibold">Students</th>
                    <th className="px-5 py-3 font-semibold">Revenue</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {MOCK_COURSE_PERF.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3.5 font-semibold text-ink dark:text-white">{c.name}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{c.teacher}</td>
                      <td className="px-5 py-3.5">{c.students.toLocaleString()}</td>
                      <td className="px-5 py-3.5 font-semibold">{c.revenue}</td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <Pagination page={page} totalPages={3} onPageChange={setPage} />
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal open={addOpen} title={meta.addLabel || 'Add Record'} onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Name / Title</label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter name or title"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Email (optional)</label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="email@lms.test"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Phone (optional)</label>
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-ink dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-dark"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Confirm Deletion"
        message="Are you sure you want to delete this record? This action cannot be undone."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
