import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ExamSeoView from '@/components/ExamSeoView';
import { buildMetadata, fetchServerJson, SeoOverride } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const path = `/exams/${params.slug}`;
  const [data, override] = await Promise.all([
    fetchServerJson<any>(`/public/exams/${encodeURIComponent(params.slug)}`),
    fetchServerJson<SeoOverride>(`/public/seo/meta?path=${encodeURIComponent(path)}`),
  ]);

  if (!data?.exam) {
    return buildMetadata({
      title: 'Exam Not Found',
      description: 'The requested exam overview page could not be found.',
      path,
      indexable: false,
    });
  }

  const name = data.exam.name;
  return buildMetadata({
    title: override?.title || `${name} Preparation 2027 – Online Courses, Mock Tests & Study Material`,
    description:
      override?.description ||
      data.exam.description ||
      `Prepare for ${name} with syllabus-aligned courses, mock test series, previous year papers, practice questions and study notes on EngineersGuru.`,
    path,
    canonicalUrl: override?.canonicalUrl,
    ogImage: override?.ogImage,
    indexable: override?.isIndexable ?? true,
  });
}

export default async function ExamDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const path = `/exams/${params.slug}`;
  const [data, override] = await Promise.all([
    fetchServerJson<any>(`/public/exams/${encodeURIComponent(params.slug)}`),
    fetchServerJson<SeoOverride>(`/public/seo/meta?path=${encodeURIComponent(path)}`),
  ]);

  if (!data?.exam) notFound();

  return <ExamSeoView data={data} seoOverride={override} />;
}
