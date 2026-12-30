import { buildXmlUrlSet, fetchServerJson, SITE_URL } from '@/lib/seo';

export async function GET() {
  const data = await fetchServerJson<any>('/public/seo/sitemap-data', 300);
  const rows = [...(data?.exams || []), ...(data?.branches || [])];
  const xml = buildXmlUrlSet(
    rows.map((r: any) => ({
      loc: `${SITE_URL}${r.path}`,
      lastmod: r.updatedAt ? new Date(r.updatedAt).toISOString() : undefined,
      changefreq: 'weekly',
      priority: '0.9',
    })),
  );
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
