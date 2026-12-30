import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { safeJsonLd, SITE_URL } from '@/lib/seo';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.label,
      ...(it.href ? { item: `${SITE_URL}${it.href === '/' ? '' : it.href}` } : {}),
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
        {items.map((it, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <span key={`${it.label}-${idx}`} className="inline-flex items-center gap-1">
              {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
              {it.href && !isLast ? (
                <Link href={it.href} className="hover:text-primary hover:underline">
                  {it.label}
                </Link>
              ) : (
                <span className="font-semibold text-ink dark:text-slate-200">{it.label}</span>
              )}
            </span>
          );
        })}
      </nav>
    </>
  );
}
