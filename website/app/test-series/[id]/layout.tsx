import type { Metadata } from 'next';
import { buildMetadata, fetchServerJson, safeJsonLd, SeoOverride, SITE_URL } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const path = `/test-series/${params.id}`;
  const [series, override] = await Promise.all([
    fetchServerJson<any>(`/public/test-series/${encodeURIComponent(params.id)}`),
    fetchServerJson<SeoOverride>(`/public/seo/meta?path=${encodeURIComponent(path)}`),
  ]);

  if (!series) {
    return buildMetadata({
      title: 'Test Series Details',
      description: 'Attempt mock tests and previous year papers on EngineersGuru.',
      path,
      indexable: false,
    });
  }

  return buildMetadata({
    title: override?.title || `${series.title} – Mock Tests & Free Practice`,
    description:
      override?.description ||
      series.description ||
      `Explore ${series.title}: ${series.totalTests} tests (${series.freeTests} free, ${series.paidTests} paid) with timer, negative marking and detailed solutions.`,
    path,
    canonicalUrl: override?.canonicalUrl,
    ogImage: override?.ogImage || series.thumbnailUrl,
    indexable: override?.isIndexable ?? true,
  });
}

export default async function TestSeriesDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { id: string };
}) {
  const series = await fetchServerJson<any>(`/public/test-series/${encodeURIComponent(params.id)}`);
  const productSchema =
    series && Number(series.discountPricePaise) > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: series.title,
          description: series.description || series.title,
          offers: {
            '@type': 'Offer',
            price: (Number(series.discountPricePaise) / 100).toFixed(2),
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
            url: `${SITE_URL}/test-series/${series.id}`,
          },
        }
      : null;

  return (
    <>
      {productSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(productSchema) }}
        />
      )}
      {children}
    </>
  );
}
