import type { Metadata } from 'next';
import { buildMetadata, fetchServerJson, safeJsonLd, SeoOverride, SITE_URL } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const path = `/courses/${params.id}`;
  const [course, override] = await Promise.all([
    fetchServerJson<any>(`/public/courses/${encodeURIComponent(params.id)}`),
    fetchServerJson<SeoOverride>(`/public/seo/meta?path=${encodeURIComponent(path)}`),
  ]);

  if (!course) {
    return buildMetadata({
      title: 'Course Details',
      description: 'Explore structured online courses for competitive exams on EngineersGuru.',
      path,
      indexable: false,
    });
  }

  return buildMetadata({
    title: override?.title || `${course.title} – Online Course & Syllabus`,
    description:
      override?.description ||
      course.description ||
      `Prepare with ${course.title}${course.examName ? ` for ${course.examName}` : ''}. Inspect syllabus, instructor details, lectures and demo videos.`,
    path,
    canonicalUrl: override?.canonicalUrl,
    ogImage: override?.ogImage || course.thumbnailUrl,
    indexable: override?.isIndexable ?? true,
  });
}

export default async function CourseDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { id: string };
}) {
  const course = await fetchServerJson<any>(`/public/courses/${encodeURIComponent(params.id)}`);
  const courseSchema = course
    ? {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: course.title,
        description: course.description || course.title,
        provider: {
          '@type': 'Organization',
          name: 'EngineersGuru',
          sameAs: SITE_URL,
        },
        ...(course.pricePaise != null
          ? {
              offers: {
                '@type': 'Offer',
                category: course.pricePaise === 0 ? 'Free' : 'Paid',
                price: (Number(course.pricePaise) / 100).toFixed(2),
                priceCurrency: 'INR',
                availability: 'https://schema.org/InStock',
                url: `${SITE_URL}/courses/${course.id}`,
              },
            }
          : {}),
      }
    : null;

  return (
    <>
      {courseSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(courseSchema) }}
        />
      )}
      {children}
    </>
  );
}
