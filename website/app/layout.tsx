import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import { fetchServerJson, safeJsonLd, SeoAnalyticsConfig, SITE_URL } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await fetchServerJson<SeoAnalyticsConfig>('/public/seo/config', 600);
  const baseUrl = cfg?.siteUrl || SITE_URL;
  const ogImg = cfg?.defaultOgImage?.startsWith('http')
    ? cfg.defaultOgImage
    : `${baseUrl}${cfg?.defaultOgImage || '/app-icon.png'}`;

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: 'EngineersGuru — Competitive Exam Preparation for SSC, RRB, GATE & PSU Exams',
      template: '%s | EngineersGuru',
    },
    description:
      'Prepare for SSC JE, RRB JE, GATE, SSC CGL, Railways, Banking, Teaching, Defence & State Government exams with courses, mock test series, PYQs, books and current affairs.',
    alternates: { canonical: baseUrl },
    icons: {
      icon: '/app-icon.png',
      shortcut: '/app-icon.png',
      apple: '/app-icon.png',
    },
    robots: { index: true, follow: true },
    verification: cfg?.googleSiteVerification
      ? { google: cfg.googleSiteVerification }
      : undefined,
    openGraph: {
      type: 'website',
      siteName: 'EngineersGuru',
      title: 'EngineersGuru — Competitive Exam Preparation Platform',
      description:
        'Mock tests, previous year papers, courses, study notes & Pass subscriptions across 40+ Indian competitive examinations.',
      url: baseUrl,
      images: [{ url: ogImg, width: 512, height: 512, alt: 'EngineersGuru' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'EngineersGuru — Competitive Exam Preparation Platform',
      description:
        'Mock tests, video courses, PYQs and Pass subscriptions for SSC, Railways, GATE & PSU exams.',
      images: [ogImg],
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cfg = await fetchServerJson<SeoAnalyticsConfig>('/public/seo/config', 600);
  const baseUrl = cfg?.siteUrl || SITE_URL;

  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'EngineersGuru',
    url: baseUrl,
    logo: `${baseUrl}/app-icon.png`,
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'EngineersGuru',
    url: baseUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(orgSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteSchema) }}
        />
        {cfg?.gtmContainerId && /^GTM-[A-Z0-9]+$/i.test(cfg.gtmContainerId) && (
          <Script id="gtm-init" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','${cfg.gtmContainerId}');`}
          </Script>
        )}
        {cfg?.gaMeasurementId && /^G-[A-Z0-9]+$/i.test(cfg.gaMeasurementId) && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${cfg.gaMeasurementId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${cfg.gaMeasurementId}');`}
            </Script>
          </>
        )}
        {children}
      </body>
    </html>
  );
}
