import { Metadata } from 'next';
import ExamPracticeClient from '@/components/practice/ExamPracticeClient';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://preparena-api-wt58.onrender.com/api/v1';
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://preparena-web.vercel.app').replace(/\/$/, '');

async function fetchExamPractice(slug: string) {
  try {
    const res = await fetch(`${API_BASE}/practice-hub/exams/${encodeURIComponent(slug)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { examSlug: string } }): Promise<Metadata> {
  const data = await fetchExamPractice(params.examSlug);
  const label = data?.exam?.name || params.examSlug.replace(/-/g, ' ').toUpperCase();
  const title = `${label} Practice Questions 2027 – Chapter-wise Sets & Solutions | EngineersGuru`;
  const description = `Practise ${label} subject-wise and chapter-wise questions with MCQ, MSQ, NAT drills, detailed solutions, formulas, and weak-topic analytics on EngineersGuru.`;
  const canonical = `${SITE_URL}/practice/${params.examSlug}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: 'website' },
  };
}

export default async function PracticeExamPage({ params }: { params: { examSlug: string } }) {
  const data = await fetchExamPractice(params.examSlug);
  const label = data?.exam?.name || params.examSlug.replace(/-/g, ' ').toUpperCase();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Practice', item: `${SITE_URL}/practice` },
      { '@type': 'ListItem', position: 3, name: label, item: `${SITE_URL}/practice/${params.examSlug}` },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ExamPracticeClient examSlug={params.examSlug} initialData={data} />
    </>
  );
}
