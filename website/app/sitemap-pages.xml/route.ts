import { buildXmlUrlSet, SITE_URL } from '@/lib/seo';

const PAGES = [
  '/', '/exams', '/engineering', '/courses', '/test-series', '/pass', '/books',
  '/study-notes', '/previous-papers', '/practice', '/quizzes', '/current-affairs',
  '/exam-calendar', '/rank-predictor', '/selections', '/about', '/contact',
  '/careers', '/teacher-training', '/media', '/team', '/sitemap-page',
  '/user-policy', '/terms', '/privacy', '/refund', '/cancellation-policy', '/disclaimer',
];

export async function GET() {
  const now = new Date().toISOString();
  const xml = buildXmlUrlSet(
    PAGES.map((p) => ({
      loc: `${SITE_URL}${p === '/' ? '' : p}`,
      lastmod: now,
      changefreq: p === '/' || p === '/current-affairs' ? 'daily' : 'weekly',
      priority: p === '/' ? '1.0' : '0.7',
    })),
  );
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
