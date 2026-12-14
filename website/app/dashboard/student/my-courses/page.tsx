'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { PlayCircle, Megaphone, ArrowRight, Sparkles } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import BannerCarousel from '@/components/BannerCarousel';
import DashboardStats from '@/components/DashboardStats';
import CourseCard from '@/components/CourseCard';
import LiveClassCard from '@/components/LiveClassCard';
import TestCard from '@/components/TestCard';
import { listCourses, Course } from '@/services/api';

export default function StudentDashboardPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userName, setUserName] = useState('Demo Student');
  const [userRole, setUserRole] = useState('student');
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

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

    listCourses()
      .then((data) => setCourses(data))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  function handleLogout() {
    sessionStorage.removeItem('access');
    sessionStorage.removeItem('user');
    window.location.href = '/login';
  }

  const filteredCourses = courses.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activePath="/dashboard/student/my-courses"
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
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="mx-auto max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8">
          {/* 1. Welcome Message */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-ink dark:text-white sm:text-3xl">
                Welcome back, {userName.split(' ')[0]}!
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Track your courses, upcoming live classes, and test series performance.
              </p>
            </div>
            <Link
              href="/courses"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark"
            >
              <Sparkles className="h-4 w-4" />
              Explore All Courses
            </Link>
          </div>

          {/* 2. Student Performance Summary */}
          <DashboardStats />

          {/* 3. Promotional Course Banner Carousel */}
          <BannerCarousel />

          {/* 4. Continue Learning */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink dark:text-white">Continue Learning</h2>
              <Link href="/courses" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark">
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <PlayCircle className="h-6 w-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Free Foundation & Aptitude Course
                    </span>
                    <h3 className="text-base font-bold text-ink dark:text-white">
                      Lecture 04: Quantitative Aptitude — Time & Work Shortcuts
                    </h3>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className="h-full w-2/3 rounded-full bg-primary" />
                      </div>
                      <span className="text-xs font-semibold text-ink-muted">68% completed</span>
                    </div>
                  </div>
                </div>
                <Link
                  href="/courses"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-secondary px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-secondary-light"
                >
                  Resume Lecture
                </Link>
              </div>
            </div>
          </section>

          {/* 5. My Purchased & Recommended Courses */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink dark:text-white">Recommended & Active Courses</h2>
              <Link href="/courses" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark">
                Browse Marketplace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-72 animate-pulse rounded-2xl bg-white p-5 shadow-card dark:bg-slate-900">
                    <div className="h-32 rounded-xl bg-slate-200 dark:bg-slate-800" />
                    <div className="mt-4 h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                  </div>
                ))}
              </div>
            ) : filteredCourses.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    id={course.id}
                    title={course.title}
                    description={course.description}
                    pricePaise={course.pricePaise}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-sm font-medium text-ink-muted">No courses match your search.</p>
              </div>
            )}
          </section>

          {/* 6. Upcoming Live Classes */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink dark:text-white">Upcoming Live Classes</h2>
              <Link href="/courses" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark">
                Schedule <ArrowRight className="h-3.5 w-3.5" />
              </Link>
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
          </section>

          {/* 7. Popular Test Series & Recent Announcements */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="space-y-4 xl:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-ink dark:text-white">Popular Test Series</h2>
                <Link href="/test-series" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark">
                  All Tests <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TestCard
                  id="ts-1"
                  title="JavaScript & TypeScript Basics Test"
                  category="Practice"
                  questionsCount={30}
                  maxMarks={120}
                  durationMin={30}
                />
                <TestCard
                  id="ts-2"
                  title="All-India Full Length Mock Test #01"
                  category="Mock Test"
                  questionsCount={100}
                  maxMarks={200}
                  durationMin={90}
                />
              </div>
            </section>

            {/* Recent Announcements */}
            <section className="space-y-4">
              <h2 className="text-lg font-bold text-ink dark:text-white">Recent Announcements</h2>
              <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                {[
                  {
                    title: 'Weekend Doubt Clearing Session',
                    time: '2 hours ago',
                    desc: 'Join the live doubt session this Saturday at 5:00 PM.',
                  },
                  {
                    title: 'New PDF Notes Uploaded',
                    time: 'Yesterday',
                    desc: 'Chapter 3 & 4 revision notes are now available in E-Books.',
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                      <Megaphone className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink dark:text-white">{item.title}</p>
                      <p className="text-xs text-ink-muted">{item.desc}</p>
                      <p className="mt-1 text-[11px] font-medium text-primary">{item.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
