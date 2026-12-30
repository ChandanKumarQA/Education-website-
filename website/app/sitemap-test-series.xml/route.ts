import { buildXmlUrlSet, fetchServerJson, SITE_URL } from '@/lib/seo';

export async function GET() {
  const data = await fetchServerJson<any>('/public/seo/sitemap-data', 300);
  const xml = buildXmlUrlSet(
    (data?.testSeries || []).map((r: any) => ({
      loc: `${SITE_URL}${r.path}`,
      lastmod: r.updatedAt ? new Date(r.updatedAt).toISOString() : undefined,
      changefreq: 'weekly',
      priority: '0.8',
    })),
  );
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
