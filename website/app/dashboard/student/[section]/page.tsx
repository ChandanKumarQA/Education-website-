'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  BookOpen,
  Bell,
  Copy,
  Check,
  HelpCircle,
  MessageCircleQuestion,
  ShoppingBag,
  Send,
  FileText,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import LiveClassCard from '@/components/LiveClassCard';

export default function StudentSectionPage() {
  const params = useParams<{ section: string }>();
  const section = params?.section || 'live-classes';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userName, setUserName] = useState('Demo Student');
  const [userRole, setUserRole] = useState('student');
  const [copied, setCopied] = useState(false);
  const [doubtText, setDoubtText] = useState('');
  const [doubtSent, setDoubtSent] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        if (u.fullName) setUserName(u.fullName);
        if (u.role) setUserRole(u.role);
      }
    } catch {
      // ignore
    }
  }, []);

  function handleLogout() {
    sessionStorage.removeItem('access');
    sessionStorage.removeItem('user');
    window.location.href = '/login';
  }

  function copyReferral() {
    navigator.clipboard?.writeText('EDUVANTAGE-2026');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function submitDoubt(e: React.FormEvent) {
    e.preventDefault();
    if (!doubtText.trim()) return;
    setDoubtSent(true);
    setDoubtText('');
    setTimeout(() => setDoubtSent(false), 3000);
  }

  return (
    <div className="min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activePath={`/dashboard/student/${section}`}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
      />

      <div className="lg:pl-64">
        <Navbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          userName={userName}
          userRole={userRole}
          onLogout={handleLogout}
        />

        <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
          {section === 'live-classes' && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-ink dark:text-white">Live Classes</h1>
                <p className="mt-1 text-sm text-ink-muted">Join ongoing sessions or set reminders for upcoming classes.</p>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                <LiveClassCard
                  title="Next.js App Router & Server Actions Deep Dive"
                  teacherName="Rahul Verma"
                  batchName="Full Stack Batch"
                  timeLabel="Live Now • Started 15m ago"
                  isLive
                />
                <LiveClassCard
                  title="Exploratory Data Analysis with Pandas"
                  teacherName="Dr. Priya Nair"
                  batchName="Data Science"
                  timeLabel="Today, 6:00 PM"
                />
                <LiveClassCard
                  title="Number System & Remainder Theorem"
                  teacherName="Amitabh Sir"
                  batchName="Foundation Batch"
                  timeLabel="Tomorrow, 10:00 AM"
                />
              </div>
            </>
          )}

          {section === 'doubts' && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-ink dark:text-white">Ask a Doubt</h1>
                <p className="mt-1 text-sm text-ink-muted">Post your subject or lecture doubts and get answers from faculty.</p>
              </div>
              <form onSubmit={submitDoubt} className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink dark:text-white">
                  <MessageCircleQuestion className="h-5 w-5 text-primary" />
                  Submit Your Question
                </div>
                <textarea
                  rows={4}
                  value={doubtText}
                  onChange={(e) => setDoubtText(e.target.value)}
                  placeholder="Describe your doubt clearly (include course/lecture name)..."
                  className="w-full rounded-xl border border-slate-200 bg-surface p-3 text-sm outline-none focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
                >
                  <Send className="h-4 w-4" />
                  Submit Doubt
                </button>
                {doubtSent && (
                  <p className="text-xs font-semibold text-emerald-600">Doubt submitted! Faculty will respond shortly.</p>
                )}
              </form>
            </>
          )}

          {(section === 'e-books' || section === 'online-books') && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-ink dark:text-white">
                  {section === 'e-books' ? 'E-Books Library' : 'Online Books & Study Material'}
                </h1>
                <p className="mt-1 text-sm text-ink-muted">Downloadable chapter-wise PDFs and reference guides.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { title: 'TypeScript & Next.js Handbook', pages: '142 Pages', subject: 'Web Development' },
                  { title: 'Python Data Science Cheat Sheets', pages: '88 Pages', subject: 'Data Science' },
                  { title: 'Quantitative Aptitude Formula Book', pages: '110 Pages', subject: 'Competitive Exams' },
                ].map((book) => (
                  <div key={book.title} className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <div className="space-y-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <span className="inline-block text-[11px] font-semibold uppercase text-primary">{book.subject}</span>
                      <h3 className="text-base font-bold text-ink dark:text-white">{book.title}</h3>
                      <p className="text-xs text-ink-muted">{book.pages} • PDF</p>
                    </div>
                    <button
                      type="button"
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2 text-xs font-semibold text-white transition hover:bg-primary-dark"
                    >
                      <FileText className="h-4 w-4" /> Read Now
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === 'my-orders' && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-ink dark:text-white">My Orders</h1>
                <p className="mt-1 text-sm text-ink-muted">Your course purchases and enrollment history.</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
                      <ShoppingBag className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-ink dark:text-white">Free Foundation & Aptitude Course</p>
                      <p className="text-xs text-ink-muted">Order #ORD-2026-001 • Enrolled</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Free</span>
                </div>
              </div>
            </>
          )}

          {section === 'notifications' && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-ink dark:text-white">Notifications</h1>
                <p className="mt-1 text-sm text-ink-muted">Stay updated with class schedules and announcements.</p>
              </div>
              <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                {[
                  { title: 'Live Class Starting Soon', desc: 'Next.js App Router Deep Dive is live now.', time: '15m ago' },
                  { title: 'New Test Published', desc: 'JavaScript & TypeScript Basics Test is open for attempts.', time: '2h ago' },
                ].map((n) => (
                  <div key={n.title} className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                      <Bell className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink dark:text-white">{n.title}</p>
                      <p className="text-xs text-ink-muted">{n.desc}</p>
                      <p className="mt-1 text-[11px] font-medium text-primary">{n.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === 'faqs' && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-ink dark:text-white">Frequently Asked Questions</h1>
                <p className="mt-1 text-sm text-ink-muted">Quick answers to common student questions.</p>
              </div>
              <div className="space-y-3">
                {[
                  { q: 'How do I watch recorded lectures?', a: 'Go to Home -> My Courses and click Resume Lecture on any enrolled course.' },
                  { q: 'Can I attempt a test series multiple times?', a: 'Practice tests allow multiple attempts; mock tests record your best score.' },
                ].map((f) => (
                  <div key={f.q} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <p className="flex items-center gap-2 text-sm font-bold text-ink dark:text-white">
                      <HelpCircle className="h-4 w-4 text-primary" /> {f.q}
                    </p>
                    <p className="mt-1.5 text-xs text-ink-muted">{f.a}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === 'refer' && (
            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h1 className="text-2xl font-bold text-ink dark:text-white">Refer & Share</h1>
              <p className="mt-1 text-sm text-ink-muted">Invite friends to EduVantage and earn ₹500 course credits on their first enrollment.</p>
              <div className="mt-5 flex max-w-md items-center gap-2">
                <input
                  readOnly
                  value="EDUVANTAGE-2026"
                  className="flex-1 rounded-xl border border-slate-200 bg-surface px-4 py-2.5 text-sm font-bold text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={copyReferral}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
