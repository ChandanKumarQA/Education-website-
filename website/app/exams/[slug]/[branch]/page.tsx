import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ExamSeoView from '@/components/ExamSeoView';
import { BRANCH_SLUG_TO_CODE, buildMetadata, fetchServerJson, SeoOverride } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: { slug: string; branch: string };
}): Promise<Metadata> {
  const code = BRANCH_SLUG_TO_CODE[params.branch.toLowerCase()] || params.branch.toUpperCase();
  const path = `/exams/${params.slug}/${params.branch.toLowerCase()}`;
  const [data, override] = await Promise.all([
    fetchServerJson<any>(`/public/exams/${encodeURIComponent(params.slug)}?branch=${encodeURIComponent(code)}`),
    fetchServerJson<SeoOverride>(`/public/seo/meta?path=${encodeURIComponent(path)}`),
  ]);

  if (!data?.exam || !data?.activeBranch) {
    return buildMetadata({
      title: 'Exam Branch Not Found',
      description: 'The requested exam branch page could not be found.',
      path,
      indexable: false,
    });
  }

  const label = `${data.exam.shortName || data.exam.name} ${data.activeBranch.code}`;
  return buildMetadata({
    title:
      override?.title ||
      `${label} Online Coaching 2027 – Courses, Mock Tests & Study Material`,
    description:
      override?.description ||
      `Prepare for ${data.exam.name} ${data.activeBranch.name} (${data.activeBranch.code}) with subject-wise video lectures, mock test series, practice questions, previous year papers and study notes.`,
    path,
    canonicalUrl: override?.canonicalUrl,
    ogImage: override?.ogImage,
    indexable: override?.isIndexable ?? true,
  });
}

export default async function ExamBranchDetailPage({
  params,
}: {
  params: { slug: string; branch: string };
}) {
  const code = BRANCH_SLUG_TO_CODE[params.branch.toLowerCase()] || params.branch.toUpperCase();
  const path = `/exams/${params.slug}/${params.branch.toLowerCase()}`;
  const [data, override] = await Promise.all([
    fetchServerJson<any>(`/public/exams/${encodeURIComponent(params.slug)}?branch=${encodeURIComponent(code)}`),
    fetchServerJson<SeoOverride>(`/public/seo/meta?path=${encodeURIComponent(path)}`),
  ]);

  if (!data?.exam || !data?.activeBranch) notFound();

  return <ExamSeoView data={data} seoOverride={override} />;
}
