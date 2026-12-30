import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/'],
        disallow: [
          '/dashboard/',
          '/api/',
          '/login',
          '/register',
          '/forgot-password',
          '/reset-password',
          '/checkout',
          '/payment/',
          '/account',
          '/select-exam',
          '/learn/',
          '/exam/',
        ],
      },
    ],
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/sitemap-pages.xml`,
      `${SITE_URL}/sitemap-exams.xml`,
      `${SITE_URL}/sitemap-courses.xml`,
      `${SITE_URL}/sitemap-test-series.xml`,
    ],
  };
}
