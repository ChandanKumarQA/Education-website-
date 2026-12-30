import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { DEFAULT_SEO_ANALYTICS } from './seo.controller';

function normalizePath(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) throw new BadRequestException('path is required');
  const prefixed = s.startsWith('/') ? s : `/${s}`;
  return prefixed.length > 1 ? prefixed.replace(/\/+$/, '') : '/';
}

@Controller('admin/seo')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin')
export class SeoAdminController {
  constructor(private db: DbService) {}

  private audit(u: AuthUser, action: string, entity: string, entityId: string, meta?: any) {
    return this.db.query(
      `INSERT INTO audit_logs(actor_id, action, entity, entity_id, meta) VALUES($1,$2,$3,$4,$5)`,
      [u.id, action, entity, entityId, meta ? JSON.stringify(meta) : null],
    );
  }

  @Get()
  async overview() {
    const [entries, analyticsRow, redirects, exams, courses, testSeries] = await Promise.all([
      this.db.query(
        `SELECT path, title, description, focus_keyword AS "focusKeyword",
                canonical_url AS "canonicalUrl", og_image AS "ogImage",
                is_indexable AS "isIndexable", custom_slug AS "customSlug",
                h1_override AS "h1Override", seo_content AS "seoContent",
                entity_type AS "entityType", faq_json AS "faqJson",
                updated_at AS "updatedAt"
         FROM seo_meta ORDER BY path ASC`,
      ),
      this.db.query(`SELECT value FROM system_settings WHERE key = 'seo_analytics' LIMIT 1`),
      this.db.query(
        `SELECT id, from_path AS "fromPath", to_path AS "toPath", status_code AS "statusCode", created_at AS "createdAt"
         FROM redirects ORDER BY created_at DESC LIMIT 100`,
      ),
      this.db.query(`SELECT id, name, slug FROM exams WHERE status = 'active' AND deleted_at IS NULL ORDER BY name ASC LIMIT 60`),
      this.db.query(`SELECT id, title FROM courses WHERE is_published = true AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 60`),
      this.db.query(`SELECT id, title FROM test_series WHERE is_published = true AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 60`),
    ]);

    let analytics = { ...DEFAULT_SEO_ANALYTICS };
    if (analyticsRow[0]?.value) {
      try {
        analytics = { ...DEFAULT_SEO_ANALYTICS, ...JSON.parse(analyticsRow[0].value) };
      } catch {
        // fallback defaults
      }
    }

    // Build basic SEO validation warnings
    const titleCounts = new Map<string, number>();
    const warnings: Array<{ path: string; level: 'error' | 'warn'; message: string }> = [];
    for (const r of entries) {
      const t = String(r.title || '').trim();
      const d = String(r.description || '').trim();
      if (!t) {
        warnings.push({ path: r.path, level: 'error', message: 'Missing SEO title' });
      } else {
        titleCounts.set(t.toLowerCase(), (titleCounts.get(t.toLowerCase()) || 0) + 1);
        if (t.length > 68) {
          warnings.push({ path: r.path, level: 'warn', message: `Title is long (${t.length} chars; recommended <= 65)` });
        }
      }
      if (!d) {
        warnings.push({ path: r.path, level: 'error', message: 'Missing meta description' });
      } else if (d.length < 70) {
        warnings.push({ path: r.path, level: 'warn', message: `Description is short (${d.length} chars; recommended 120–160)` });
      }
      if (!r.h1Override) {
        warnings.push({ path: r.path, level: 'warn', message: 'No custom H1 override set (falls back to default page H1)' });
      }
    }
    for (const r of entries) {
      const t = String(r.title || '').trim().toLowerCase();
      if (t && (titleCounts.get(t) || 0) > 1) {
        warnings.push({ path: r.path, level: 'error', message: `Duplicate SEO title: "${r.title}"` });
      }
    }

    return {
      entries,
      analytics,
      redirects,
      warnings,
      catalog: { exams, courses, testSeries },
    };
  }

  @Put()
  async upsert(@Body() d: any, @CurrentUser() u: AuthUser) {
    const path = normalizePath(d.path);
    const title = String(d.title || '').trim();
    if (!title) throw new BadRequestException('SEO title is required');
    const faqJson = Array.isArray(d.faqJson) ? d.faqJson : [];
    const entityType = ['page', 'exam', 'branch', 'course', 'test_series', 'blog'].includes(d.entityType)
      ? d.entityType
      : 'page';

    const [row] = await this.db.query(
      `INSERT INTO seo_meta
         (path, title, description, focus_keyword, canonical_url, og_image,
          is_indexable, custom_slug, h1_override, seo_content, entity_type, faq_json, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,now())
       ON CONFLICT (path) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         focus_keyword = EXCLUDED.focus_keyword,
         canonical_url = EXCLUDED.canonical_url,
         og_image = EXCLUDED.og_image,
         is_indexable = EXCLUDED.is_indexable,
         custom_slug = EXCLUDED.custom_slug,
         h1_override = EXCLUDED.h1_override,
         seo_content = EXCLUDED.seo_content,
         entity_type = EXCLUDED.entity_type,
         faq_json = EXCLUDED.faq_json,
         updated_at = now()
       RETURNING path, title, description, focus_keyword AS "focusKeyword",
                 canonical_url AS "canonicalUrl", og_image AS "ogImage",
                 is_indexable AS "isIndexable", custom_slug AS "customSlug",
                 h1_override AS "h1Override", seo_content AS "seoContent",
                 entity_type AS "entityType", faq_json AS "faqJson"`,
      [
        path,
        title.slice(0, 180),
        d.description ? String(d.description).trim().slice(0, 320) : null,
        d.focusKeyword ? String(d.focusKeyword).trim().slice(0, 100) : null,
        d.canonicalUrl ? String(d.canonicalUrl).trim().slice(0, 300) : null,
        d.ogImage ? String(d.ogImage).trim().slice(0, 300) : null,
        d.isIndexable !== false,
        d.customSlug ? String(d.customSlug).trim().slice(0, 160) : null,
        d.h1Override ? String(d.h1Override).trim().slice(0, 180) : null,
        d.seoContent ? String(d.seoContent).trim() : null,
        entityType,
        JSON.stringify(faqJson),
      ],
    );
    await this.audit(u, 'seo.upsert', 'seo_meta', path, { title: row.title, isIndexable: row.isIndexable });
    return row;
  }

  @Delete()
  async remove(@Query('path') rawPath: string, @CurrentUser() u: AuthUser) {
    const path = normalizePath(rawPath);
    await this.db.query(`DELETE FROM seo_meta WHERE path = $1`, [path]);
    await this.audit(u, 'seo.delete', 'seo_meta', path);
    return { ok: true };
  }

  @Patch('analytics')
  async updateAnalytics(@Body() d: Record<string, any>, @CurrentUser() u: AuthUser) {
    const sanitized = {
      googleSiteVerification: String(d.googleSiteVerification || '').trim().slice(0, 120),
      gaMeasurementId: String(d.gaMeasurementId || '').trim().slice(0, 40),
      gtmContainerId: String(d.gtmContainerId || '').trim().slice(0, 40),
      defaultOgImage: String(d.defaultOgImage || '/app-icon.png').trim().slice(0, 300),
      siteUrl: String(d.siteUrl || DEFAULT_SEO_ANALYTICS.siteUrl).trim().replace(/\/+$/, '').slice(0, 200),
    };
    await this.db.query(
      `INSERT INTO system_settings(key, value, updated_at)
       VALUES('seo_analytics', $1, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(sanitized)],
    );
    await this.audit(u, 'seo.analytics', 'system_settings', 'seo_analytics', sanitized);
    return sanitized;
  }

  @Post('redirects')
  async createRedirect(@Body() d: { fromPath: string; toPath: string; statusCode?: number }, @CurrentUser() u: AuthUser) {
    const fromPath = normalizePath(d.fromPath);
    const toPath = normalizePath(d.toPath);
    const statusCode = d.statusCode === 302 ? 302 : 301;
    const [row] = await this.db.query(
      `INSERT INTO redirects (from_path, to_path, status_code)
       VALUES ($1,$2,$3)
       ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path, status_code = EXCLUDED.status_code
       RETURNING id, from_path AS "fromPath", to_path AS "toPath", status_code AS "statusCode"`,
      [fromPath, toPath, statusCode],
    );
    await this.audit(u, 'seo.redirect_upsert', 'redirects', row.id, row);
    return row;
  }

  @Delete('redirects/:id')
  async deleteRedirect(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`DELETE FROM redirects WHERE id = $1`, [id]);
    await this.audit(u, 'seo.redirect_delete', 'redirects', id);
    return { ok: true };
  }
}
