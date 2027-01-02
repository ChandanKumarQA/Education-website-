import type { Metadata } from 'next';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://preparena-web.vercel.app'
).replace(/\/+$/, '');

export const BRANCH_SLUG_TO_CODE: Record<string, string> = {
  civil: 'CE',
  mechanical: 'ME',
  electrical: 'EE',
  electronics: 'EC',
  computer: 'CS',
  'computer-science': 'CS',
  instrumentation: 'IN',
  ec: 'EC',
  in: 'IN',
  cs: 'CS',
  ce: 'CE',
  me: 'ME',
  ee: 'EE',
};

export function branchUrlSegment(examSlug: string, branchCode: string): string {
  const up = branchCode.toUpperCase();
  if (examSlug === 'gate') return up.toLowerCase();
  if (up === 'CE') return 'civil';
  if (up === 'ME') return 'mechanical';
  if (up === 'EE') return 'electrical';
  if (up === 'EC') return 'electronics';
  return up.toLowerCase();
}

export async function fetchServerJson<T>(path: string, revalidate = 300): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      next: { revalidate },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface SeoOverride {
  path: string;
  title?: string | null;
  description?: string | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  ogImage?: string | null;
  isIndexable?: boolean;
  h1Override?: string | null;
  seoContent?: string | null;
  faqJson?: Array<{ question: string; answer: string }>;
}

export interface SeoAnalyticsConfig {
  googleSiteVerification?: string;
  gaMeasurementId?: string;
  gtmContainerId?: string;
  defaultOgImage?: string;
  siteUrl?: string;
}

export function buildMetadata(opts: {
  title: string;
  description: string;
  path: string;
  canonicalUrl?: string | null;
  ogImage?: string | null;
  indexable?: boolean;
}): Metadata {
  const cleanPath = opts.path.startsWith('/') ? opts.path : `/${opts.path}`;
  const canonical = opts.canonicalUrl?.trim() || `${SITE_URL}${cleanPath === '/' ? '' : cleanPath}`;
  const image = opts.ogImage?.trim() || `${SITE_URL}/app-icon.png`;
  const indexable = opts.indexable !== false;

  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical },
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: 'website',
      title: opts.title,
      description: opts.description,
      url: canonical,
      siteName: 'EngineersGuru',
      images: [{ url: image, width: 512, height: 512, alt: opts.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: opts.title,
      description: opts.description,
      images: [image],
    },
  };
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildXmlUrlSet(
  urls: Array<{ loc: string; lastmod?: string; changefreq?: string; priority?: string }>,
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rows = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${esc(u.loc)}</loc>${
          u.lastmod ? `\n    <lastmod>${esc(u.lastmod)}</lastmod>` : ''
        }\n    <changefreq>${u.changefreq || 'weekly'}</changefreq>\n    <priority>${u.priority || '0.7'}</priority>\n  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>`;
}
