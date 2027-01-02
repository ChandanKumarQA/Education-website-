import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Layers, PlayCircle } from 'lucide-react';
import AppShell from '@/components/AppShell';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://preparena-api-wt58.onrender.com/api/v1';
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://preparena-web.vercel.app').replace(/\/$/, '');

async function fetchSubject(examSlug: string, subjectSlug: string) {
  try {
    const res = await fetch(`${API_BASE}/practice-hub/exams/${encodeURIComponent(examSlug)}/subjects/${encodeURIComponent(subjectSlug)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { examSlug: string; subjectSlug: string } }): Promise<Metadata> {
  const data = await fetchSubject(params.examSlug, params.subjectSlug);
  const examName = data?.exam?.name || params.examSlug.replace(/-/g, ' ').toUpperCase();
  const subName = data?.subject?.name || params.subjectSlug.replace(/-/g, ' ');
  const title = `${examName} ${subName} Practice Questions & Chapters | EngineersGuru`;
  const description = `Solve ${subName} chapter-wise practice questions for ${examName} with step-by-step explanations and topic analytics.`;
  const canonical = `${SITE_URL}/practice/${params.examSlug}/${params.subjectSlug}`;
  return { title, description, alternates: { canonical }, openGraph: { title, description, url: canonical } };
}

export default async function PracticeSubjectPage({ params }: { params: { examSlug: string; subjectSlug: string } }) {
  const data = await fetchSubject(params.examSlug, params.subjectSlug);
  const examName = data?.exam?.name || params.examSlug.replace(/-/g, ' ').toUpperCase();
  const subName = data?.subject?.name || params.subjectSlug.replace(/-/g, ' ');
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Practice', item: `${SITE_URL}/practice` },
      { '@type': 'ListItem', position: 3, name: examName, item: `${SITE_URL}/practice/${params.examSlug}` },
      { '@type': 'ListItem', position: 4, name: subName, item: `${SITE_URL}/practice/${params.examSlug}/${params.subjectSlug}` },
    ],
  };

  return (
    <AppShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="space-y-6 pb-10">
        <Link href={`/practice/${params.examSlug}`} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {examName} Practice
        </Link>

        <section className="rounded-2xl bg-gradient-to-br from-secondary to-primary p-6 text-white shadow-lg">
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-200">{examName}</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">{subName} Practice Questions</h1>
          <p className="mt-1 text-sm text-indigo-100">Chapter-wise practice sets, topic list, and detailed step-by-step solutions.</p>
        </section>

        {!data ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted">
            Subject practice data is currently unavailable.
          </div>
        ) : (
          <>
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold"><Layers className="h-5 w-5 text-primary" /> Chapters</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(data.subject?.chapters || []).map((ch: any) => (
                  <div key={ch.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="text-sm font-extrabold">{ch.name}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted"><BookOpen className="h-3.5 w-3.5" /> {ch.questionsCount} Questions</p>
                    <div className="mt-4 flex gap-2">
                      <Link href={`/practice/session/${ch.practiceSetId}`} className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-primary py-2 text-xs font-bold text-white">
                        <PlayCircle className="h-3.5 w-3.5" /> Start
                      </Link>
                      <Link href={`/practice/${params.examSlug}/${params.subjectSlug}/${ch.slug}`} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">
                        Details
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {data.topics?.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-3 text-sm font-extrabold">Syllabus Topics</h2>
                <div className="flex flex-wrap gap-2">
                  {data.topics.map((t: any) => (
                    <span key={t.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {t.name}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
