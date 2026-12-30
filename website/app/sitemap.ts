import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://preparena-web.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    '/',
    '/exams',
    '/engineering',
    '/courses',
    '/test-series',
    '/pass',
    '/books',
    '/study-notes',
    '/previous-papers',
    '/practice',
    '/quizzes',
    '/current-affairs',
    '/exam-calendar',
    '/rank-predictor',
    '/selections',
    '/about',
    '/contact',
    '/careers',
    '/teacher-training',
    '/media',
    '/team',
    '/sitemap-page',
    '/user-policy',
    '/terms',
    '/privacy',
    '/refund',
    '/cancellation-policy',
    '/disclaimer',
    '/exams/ssc-je',
    '/exams/rrb-je',
    '/exams/gate',
    '/exams/ssc-cgl',
    '/exams/ssc-chsl',
    '/exams/ssc-mts',
    '/exams/ssc-gd',
    '/exams/rrb-ntpc',
    '/exams/rrb-group-d',
    '/exams/rrb-alp',
    '/exams/state-je',
    '/exams/state-ae',
    '/exams/ibps-po',
    '/exams/ctet',
    '/exams/nda',
  ];

  const now = new Date();
  return routes.map((path) => ({
    url: `${SITE}${path}`,
    lastModified: now,
    changeFrequency: path === '/' || path === '/current-affairs' ? 'daily' : 'weekly',
    priority: path === '/' ? 1 : path.startsWith('/exams') || path === '/test-series' || path === '/courses' ? 0.8 : 0.6,
  }));
}
