import { Controller, Get, Query } from '@nestjs/common';
import { DbService } from '../../database/db.service';

export const DEFAULT_SEO_ANALYTICS = {
  googleSiteVerification: '',
  gaMeasurementId: '',
  gtmContainerId: '',
  defaultOgImage: '/app-icon.png',
  siteUrl: process.env.PUBLIC_SITE_URL || 'https://preparena-web.vercel.app',
};

const BRANCH_CODE_TO_SLUG: Record<string, string> = {
  CE: 'civil',
  ME: 'mechanical',
  EE: 'electrical',
  EC: 'ec',
  CS: 'cs',
  IN: 'in',
};

function branchSlugFor(examSlug: string, code: string): string {
  const up = code.toUpperCase();
  if (examSlug === 'gate') return up.toLowerCase();
  if (up === 'EC') return 'electronics';
  return BRANCH_CODE_TO_SLUG[up] || up.toLowerCase();
}

@Controller('public/seo')
export class SeoController {
  constructor(private db: DbService) {}

  @Get('config')
  async config() {
    const [row] = await this.db.query(
      `SELECT value FROM system_settings WHERE key = 'seo_analytics' LIMIT 1`,
    );
    if (!row?.value) return { ...DEFAULT_SEO_ANALYTICS };
    try {
      return { ...DEFAULT_SEO_ANALYTICS, ...JSON.parse(row.value) };
    } catch {
      return { ...DEFAULT_SEO_ANALYTICS };
    }
  }

  @Get('meta')
  async meta(@Query('path') rawPath = '/') {
    const normalized = rawPath.trim().replace(/\/+$/, '') || '/';
    const [row] = await this.db.query(
      `SELECT path, title, description, focus_keyword AS "focusKeyword",
              canonical_url AS "canonicalUrl", og_image AS "ogImage",
              is_indexable AS "isIndexable", custom_slug AS "customSlug",
              h1_override AS "h1Override", seo_content AS "seoContent",
              entity_type AS "entityType", faq_json AS "faqJson",
              updated_at AS "updatedAt"
       FROM seo_meta
       WHERE path = $1 OR path = $2
       LIMIT 1`,
      [normalized, `${normalized}/`],
    );
    return row || null;
  }

  @Get('redirects')
  redirects() {
    return this.db.query(
      `SELECT id, from_path AS "fromPath", to_path AS "toPath", status_code AS "statusCode"
       FROM redirects ORDER BY created_at DESC LIMIT 200`,
    );
  }

  @Get('sitemap-data')
  async sitemapData() {
    const [exams, branches, courses, testSeries, noindexRows] = await Promise.all([
      this.db.query(
        `SELECT slug, updated_at AS "updatedAt"
         FROM exams
         WHERE status = 'active' AND deleted_at IS NULL
         ORDER BY sort_order ASC, name ASC`,
      ),
      this.db.query(
        `SELECT e.slug AS "examSlug", b.code AS "branchCode", e.updated_at AS "updatedAt"
         FROM exam_branch_map ebm
         JOIN exams e ON e.id = ebm.exam_id
         JOIN exam_branches b ON b.id = ebm.branch_id
         WHERE ebm.is_active AND b.is_active AND b.deleted_at IS NULL
           AND e.status = 'active' AND e.deleted_at IS NULL
           AND e.slug IN ('ssc-je', 'rrb-je', 'gate')
         ORDER BY e.slug ASC, ebm.sort_order ASC`,
      ),
      this.db.query(
        `SELECT id, updated_at AS "updatedAt"
         FROM courses
         WHERE is_published = true AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 500`,
      ),
      this.db.query(
        `SELECT id, updated_at AS "updatedAt"
         FROM test_series
         WHERE is_published = true AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 500`,
      ),
      this.db.query(`SELECT path FROM seo_meta WHERE is_indexable = false`),
    ]);

    const excluded = new Set(
      noindexRows.map((r: any) => String(r.path || '').replace(/\/+$/, '') || '/'),
    );

    return {
      exams: exams
        .map((e: any) => ({ path: `/exams/${e.slug}`, updatedAt: e.updatedAt }))
        .filter((e: any) => !excluded.has(e.path)),
      branches: branches
        .map((b: any) => ({
          path: `/exams/${b.examSlug}/${branchSlugFor(b.examSlug, b.branchCode)}`,
          updatedAt: b.updatedAt,
        }))
        .filter((b: any) => !excluded.has(b.path)),
      courses: courses
        .map((c: any) => ({ path: `/courses/${c.id}`, updatedAt: c.updatedAt }))
        .filter((c: any) => !excluded.has(c.path)),
      testSeries: testSeries
        .map((ts: any) => ({ path: `/test-series/${ts.id}`, updatedAt: ts.updatedAt }))
        .filter((ts: any) => !excluded.has(ts.path)),
    };
  }
}
