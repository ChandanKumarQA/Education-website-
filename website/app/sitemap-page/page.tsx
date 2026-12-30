import Link from 'next/link';
import AppShell from '@/components/AppShell';

const GROUPS = [
  {
    title: 'Main Pages',
    links: [
      ['Home', '/'],
      ['All Exams', '/exams'],
      ['Engineering Hub', '/engineering'],
      ['Courses & SuperCoaching', '/courses'],
      ['Test Series & Mock Tests', '/test-series'],
      ['PrepArena Pass', '/pass'],
      ['Search Catalog', '/search'],
      ['Exam Calendar', '/exam-calendar'],
    ],
  },
  {
    title: 'Study Resources',
    links: [
      ['Books Library', '/books'],
      ['Study Notes', '/study-notes'],
      ['Previous Year Papers', '/previous-papers'],
      ['Practice Bank', '/practice'],
      ['Free Quizzes', '/quizzes'],
      ['Current Affairs', '/current-affairs'],
      ['Rank Predictor', '/rank-predictor'],
      ['Doubt Support', '/doubts'],
      ['Refer & Earn', '/refer'],
      ['Our Selections', '/selections'],
    ],
  },
  {
    title: 'Engineering & Popular Exams',
    links: [
      ['SSC JE', '/exams/ssc-je'],
      ['RRB JE', '/exams/rrb-je'],
      ['GATE EC', '/exams/gate?branch=EC'],
      ['GATE IN', '/exams/gate?branch=IN'],
      ['GATE CS', '/exams/gate?branch=CS'],
      ['GATE CE', '/exams/gate?branch=CE'],
      ['GATE ME', '/exams/gate?branch=ME'],
      ['GATE EE', '/exams/gate?branch=EE'],
      ['SSC CGL', '/exams/ssc-cgl'],
      ['SSC CHSL', '/exams/ssc-chsl'],
      ['SSC MTS', '/exams/ssc-mts'],
      ['SSC GD', '/exams/ssc-gd'],
      ['RRB NTPC', '/exams/rrb-ntpc'],
      ['RRB Group D', '/exams/rrb-group-d'],
      ['RRB ALP', '/exams/rrb-alp'],
      ['State JE Exams', '/exams/state-je'],
      ['State AE Exams', '/exams/state-ae'],
      ['PSU Recruitment', '/exams?category=psu'],
      ['Banking (IBPS PO)', '/exams/ibps-po'],
      ['Teaching (CTET)', '/exams/ctet'],
      ['Defence (NDA)', '/exams/nda'],
    ],
  },
  {
    title: 'Company & Legal',
    links: [
      ['About Us', '/about'],
      ['Contact Us', '/contact'],
      ['Careers', '/careers'],
      ['Teach Online With Us', '/teacher-training'],
      ['Media & Press', '/media'],
      ['Our Team', '/team'],
      ['User Policy', '/user-policy'],
      ['Terms & Conditions', '/terms'],
      ['Privacy Policy', '/privacy'],
      ['Refund Policy', '/refund'],
      ['Cancellation Policy', '/cancellation-policy'],
      ['Disclaimer', '/disclaimer'],
    ],
  },
];

export default function HtmlSitemapPage() {
  return (
    <AppShell>
      <div className="space-y-6 pb-8">
        <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-8">
          <h1 className="text-2xl font-black sm:text-3xl">Sitemap</h1>
          <p className="mt-1 text-sm text-indigo-100">Quick directory of all public pages, exams, resources, and legal policies.</p>
        </section>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {GROUPS.map((g) => (
            <div key={g.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-extrabold">{g.title}</h2>
              <ul className="grid grid-cols-2 gap-2 text-xs">
                {g.links.map(([label, href]) => (
                  <li key={`${label}-${href}`}>
                    <Link href={href} className="text-ink-muted hover:text-primary hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
