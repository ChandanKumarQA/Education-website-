import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Clock, PlayCircle } from 'lucide-react';
import AppShell from '@/components/AppShell';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://preparena-api-wt58.onrender.com/api/v1';
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://preparena-web.vercel.app').replace(/\/$/, '');

async function fetchChapter(examSlug: string, subjectSlug: string, chapterSlug: string) {
  try {
    const res = await fetch(
      `${API_BASE}/practice-hub/exams/${encodeURIComponent(examSlug)}/subjects/${encodeURIComponent(subjectSlug)}/chapters/${encodeURIComponent(chapterSlug)}`,
      { next: { revalidate: 300 } },
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { examSlug: string; subjectSlug: string; chapterSlug: string } }): Promise<Metadata> {
  const data = await fetchChapter(params.examSlug, params.subjectSlug, params.chapterSlug);
  const examName = data?.exam?.name || params.examSlug.replace(/-/g, ' ').toUpperCase();
  const subName = data?.subject?.name || params.subjectSlug.replace(/-/g, ' ');
  const chName = data?.chapter?.name || params.chapterSlug.replace(/-/g, ' ');
  const title = `${chName} (${subName}) – ${examName} Practice Questions | EngineersGuru`;
  const description = `Practise ${chName} questions for ${examName} ${subName} with instant explanations, formulas & reattempt analytics.`;
  const canonical = `${SITE_URL}/practice/${params.examSlug}/${params.subjectSlug}/${params.chapterSlug}`;
  return { title, description, alternates: { canonical }, openGraph: { title, description, url: canonical } };
}

export default async function PracticeChapterPage({ params }: { params: { examSlug: string; subjectSlug: string; chapterSlug: string } }) {
  const data = await fetchChapter(params.examSlug, params.subjectSlug, params.chapterSlug);
  const examName = data?.exam?.name || params.examSlug.replace(/-/g, ' ').toUpperCase();
  const subName = data?.subject?.name || params.subjectSlug.replace(/-/g, ' ');
  const chName = data?.chapter?.name || params.chapterSlug.replace(/-/g, ' ');
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Practice', item: `${SITE_URL}/practice` },
      { '@type': 'ListItem', position: 3, name: examName, item: `${SITE_URL}/practice/${params.examSlug}` },
      { '@type': 'ListItem', position: 4, name: subName, item: `${SITE_URL}/practice/${params.examSlug}/${params.subjectSlug}` },
      { '@type': 'ListItem', position: 5, name: chName, item: `${SITE_URL}/practice/${params.examSlug}/${params.subjectSlug}/${params.chapterSlug}` },
    ],
  };

  return (
    <AppShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="space-y-6 pb-10">
        <Link href={`/practice/${params.examSlug}/${params.subjectSlug}`} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {subName}
        </Link>

        <section className="rounded-2xl bg-gradient-to-br from-secondary to-primary p-6 text-white shadow-lg">
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-200">{examName} · {subName}</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">{chName}</h1>
          <p className="mt-1 text-sm text-indigo-100">Attempt chapter-wise practice drills with MCQ, MSQ, NAT and detailed solutions.</p>
        </section>

        {!data ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted">
            Chapter practice sets are currently unavailable.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(data.sets || []).map((s: any) => (
              <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase">
                  {s.isDemo && <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">DEMO</span>}
                  <span className="text-emerald-600">{s.accessType}</span>
                </div>
                <h2 className="mt-2 text-base font-extrabold">{s.title}</h2>
                {s.description && <p className="mt-1 text-xs text-ink-muted">{s.description}</p>}
                <p className="mt-2 flex items-center gap-3 text-xs text-ink-muted">
                  <span>{s.questionsCount} Questions</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {s.durationMin} mins</span>
                </p>
                <Link href={`/practice/session/${s.id}`} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-bold text-white">
                  <PlayCircle className="h-4 w-4" /> Start Practice Now
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
