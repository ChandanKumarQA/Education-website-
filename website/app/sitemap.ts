import type { MetadataRoute } from 'next';
import { fetchServerJson, SITE_URL } from '@/lib/seo';

interface SitemapData {
  exams: Array<{ path: string; updatedAt?: string }>;
  branches: Array<{ path: string; updatedAt?: string }>;
  courses: Array<{ path: string; updatedAt?: string }>;
  testSeries: Array<{ path: string; updatedAt?: string }>;
}

const STATIC_PATHS = [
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
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const data = await fetchServerJson<SitemapData>('/public/seo/sitemap-data', 300);

  const staticEntries: MetadataRoute.Sitemap = STATIC_PATHS.map((p) => ({
    url: `${SITE_URL}${p === '/' ? '' : p}`,
    lastModified: now,
    changeFrequency: p === '/' || p === '/current-affairs' ? 'daily' : 'weekly',
    priority: p === '/' ? 1 : 0.7,
  }));

  const dynamicEntries: MetadataRoute.Sitemap = [
    ...(data?.exams || []).map((e) => ({
      url: `${SITE_URL}${e.path}`,
      lastModified: e.updatedAt ? new Date(e.updatedAt) : now,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
    ...(data?.branches || []).map((b) => ({
      url: `${SITE_URL}${b.path}`,
      lastModified: b.updatedAt ? new Date(b.updatedAt) : now,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
    ...(data?.courses || []).slice(0, 200).map((c) => ({
      url: `${SITE_URL}${c.path}`,
      lastModified: c.updatedAt ? new Date(c.updatedAt) : now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...(data?.testSeries || []).slice(0, 200).map((ts) => ({
      url: `${SITE_URL}${ts.path}`,
      lastModified: ts.updatedAt ? new Date(ts.updatedAt) : now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];

  return [...staticEntries, ...dynamicEntries];
}
