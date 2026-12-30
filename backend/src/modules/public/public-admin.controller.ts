import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { DEFAULT_FOOTER_CONFIG, DEFAULT_PUBLIC_VISIBILITY } from './public.controller';

function cleanUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || (s.startsWith('/') && !s.startsWith('//'))) return s;
  return '';
}

@Controller('admin/public-visibility')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin')
export class PublicAdminController {
  constructor(private db: DbService) {}

  private audit(u: AuthUser, action: string, entity: string, entityId: string, meta?: any) {
    return this.db.query(
      `INSERT INTO audit_logs(actor_id, action, entity, entity_id, meta) VALUES($1,$2,$3,$4,$5)`,
      [u.id, action, entity, entityId, meta ? JSON.stringify(meta) : null],
    );
  }

  @Get()
  async overview(@Query('q') q?: string) {
    const like = q?.trim() ? `%${q.trim()}%` : null;
    const [settingsRow, footerRow, exams, courses, testSeries, lectures, tests, plans] = await Promise.all([
      this.db.query(`SELECT value FROM system_settings WHERE key = 'public_visibility' LIMIT 1`),
      this.db.query(`SELECT value FROM system_settings WHERE key = 'footer_config' LIMIT 1`),
      this.db.query(
        `SELECT e.id, e.name, e.slug, e.is_popular AS "isPopular", e.is_upcoming AS "isUpcoming", e.status,
                ec.name AS "categoryName"
         FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
         WHERE e.deleted_at IS NULL AND ($1::text IS NULL OR e.name ILIKE $1)
         ORDER BY e.is_popular DESC, ec.sort_order ASC, e.name ASC LIMIT 80`,
        [like],
      ),
      this.db.query(
        `SELECT c.id, c.title, c.is_published AS "isPublished", c.is_popular AS "isPopular", c.price_paise AS "pricePaise",
                e.name AS "examName", b.code AS "branchCode"
         FROM courses c LEFT JOIN exams e ON e.id = c.exam_id LEFT JOIN exam_branches b ON b.id = c.branch_id
         WHERE c.deleted_at IS NULL AND ($1::text IS NULL OR c.title ILIKE $1)
         ORDER BY c.is_popular DESC, (CASE WHEN c.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, c.created_at DESC LIMIT 60`,
        [like],
      ),
      this.db.query(
        `SELECT ts.id, ts.title, ts.is_published AS "isPublished", ts.is_featured AS "isFeatured",
                ts.access_type AS "accessType", e.name AS "examName", b.code AS "branchCode"
         FROM test_series ts LEFT JOIN exams e ON e.id = ts.exam_id LEFT JOIN exam_branches b ON b.id = ts.branch_id
         WHERE ts.deleted_at IS NULL AND ($1::text IS NULL OR ts.title ILIKE $1)
         ORDER BY ts.is_featured DESC, (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, ts.created_at DESC LIMIT 60`,
        [like],
      ),
      this.db.query(
        `SELECT l.id, l.title, l.access_type AS "accessType", l.status, c.title AS "courseTitle"
         FROM course_lectures l JOIN courses c ON c.id = l.course_id
         WHERE l.deleted_at IS NULL AND c.deleted_at IS NULL AND ($1::text IS NULL OR l.title ILIKE $1 OR c.title ILIKE $1)
         ORDER BY (CASE WHEN l.access_type = 'free' THEN 0 ELSE 1 END), l.created_at DESC LIMIT 40`,
        [like],
      ),
      this.db.query(
        `SELECT t.id, t.title, LOWER(COALESCE(t.access_type,'free')) AS "accessType", t.is_published AS "isPublished",
                ts.title AS "seriesTitle"
         FROM tests t JOIN test_series ts ON ts.id = t.series_id
         WHERE t.deleted_at IS NULL AND ts.deleted_at IS NULL AND ($1::text IS NULL OR t.title ILIKE $1 OR ts.title ILIKE $1)
         ORDER BY (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, t.created_at DESC LIMIT 40`,
        [like],
      ),
      this.db.query(
        `SELECT p.id, p.name, p.status, p.is_recommended AS "isRecommended",
                pv.price_paise::bigint AS "pricePaise", pv.validity_days AS "validityDays"
         FROM plans p LEFT JOIN plan_versions pv ON pv.plan_id = p.id AND pv.is_current = true
         WHERE p.deleted_at IS NULL ORDER BY p.sort_order ASC`,
      ),
    ]);

    let settings = { ...DEFAULT_PUBLIC_VISIBILITY };
    if (settingsRow[0]?.value) {
      try {
        settings = { ...DEFAULT_PUBLIC_VISIBILITY, ...JSON.parse(settingsRow[0].value) };
      } catch {
        // fallback defaults
      }
    }

    let footerConfig = { ...DEFAULT_FOOTER_CONFIG };
    if (footerRow[0]?.value) {
      try {
        const parsed = JSON.parse(footerRow[0].value);
        footerConfig = {
          ...DEFAULT_FOOTER_CONFIG,
          ...parsed,
          socialLinks: {
            ...DEFAULT_FOOTER_CONFIG.socialLinks,
            ...(parsed.socialLinks || {}),
          },
          customLinks: Array.isArray(parsed.customLinks) ? parsed.customLinks : [],
        };
      } catch {
        // fallback defaults
      }
    }

    return {
      settings,
      footerConfig,
      exams,
      courses,
      testSeries,
      lectures,
      tests,
      plans: plans.map((p: any) => ({ ...p, pricePaise: Number(p.pricePaise || 0) })),
    };
  }

  @Patch('settings')
  async updateSettings(@Body() d: Record<string, any>, @CurrentUser() u: AuthUser) {
    const merged = { ...DEFAULT_PUBLIC_VISIBILITY, ...d };
    await this.db.query(
      `INSERT INTO system_settings(key, value, updated_at)
       VALUES('public_visibility', $1, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(merged)],
    );
    await this.audit(u, 'public_visibility.settings', 'system_settings', 'public_visibility', merged);
    return merged;
  }

  @Patch('footer')
  async updateFooter(@Body() d: Record<string, any>, @CurrentUser() u: AuthUser) {
    const soc = d.socialLinks || {};
    const customLinks = Array.isArray(d.customLinks)
      ? d.customLinks
          .map((l: any) => ({
            section: ['company', 'products', 'exams', 'legal'].includes(l?.section) ? l.section : 'company',
            label: String(l?.label || '').trim().slice(0, 80),
            href: cleanUrl(l?.href),
          }))
          .filter((l: any) => l.label && l.href)
      : [];

    const sanitized = {
      platformName: String(d.platformName || DEFAULT_FOOTER_CONFIG.platformName).trim().slice(0, 80),
      addressLine1: String(d.addressLine1 || '').trim().slice(0, 200),
      cityStatePin: String(d.cityStatePin || DEFAULT_FOOTER_CONFIG.cityStatePin).trim().slice(0, 120),
      supportEmail: String(d.supportEmail || DEFAULT_FOOTER_CONFIG.supportEmail).trim().slice(0, 120),
      supportPhone: String(d.supportPhone || '').trim().slice(0, 40),
      officeHours: String(d.officeHours || DEFAULT_FOOTER_CONFIG.officeHours).trim().slice(0, 120),
      copyrightYear: String(d.copyrightYear || DEFAULT_FOOTER_CONFIG.copyrightYear).trim().slice(0, 10),
      androidAppUrl: cleanUrl(d.androidAppUrl),
      iosAppUrl: cleanUrl(d.iosAppUrl),
      socialLinks: {
        instagram: cleanUrl(soc.instagram),
        youtube: cleanUrl(soc.youtube),
        facebook: cleanUrl(soc.facebook),
        telegram: cleanUrl(soc.telegram),
        whatsapp: cleanUrl(soc.whatsapp),
        linkedin: cleanUrl(soc.linkedin),
        x: cleanUrl(soc.x),
      },
      customLinks,
    };

    await this.db.query(
      `INSERT INTO system_settings(key, value, updated_at)
       VALUES('footer_config', $1, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(sanitized)],
    );
    await this.audit(u, 'public_visibility.footer', 'system_settings', 'footer_config', sanitized);
    return sanitized;
  }

  @Patch('exams/:id')
  async toggleExam(@Param('id', ParseUUIDPipe) id: string, @Body() d: { isPopular?: boolean; isUpcoming?: boolean; status?: string }, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE exams SET
         is_popular = COALESCE($2, is_popular),
         is_upcoming = COALESCE($3, is_upcoming),
         status = COALESCE($4, status),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, is_popular AS "isPopular", is_upcoming AS "isUpcoming", status`,
      [id, d.isPopular ?? null, d.isUpcoming ?? null, d.status ?? null],
    );
    if (!row) throw new NotFoundException('Exam not found');
    await this.audit(u, 'public_visibility.exam', 'exams', id, row);
    return row;
  }

  @Patch('courses/:id')
  async toggleCourse(@Param('id', ParseUUIDPipe) id: string, @Body() d: { isPublished?: boolean; isPopular?: boolean }, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE courses SET
         is_published = COALESCE($2, is_published),
         is_popular = COALESCE($3, is_popular),
         status = CASE WHEN $2 IS TRUE THEN 'published' WHEN $2 IS FALSE THEN 'unpublished' ELSE status END,
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, is_published AS "isPublished", is_popular AS "isPopular"`,
      [id, d.isPublished ?? null, d.isPopular ?? null],
    );
    if (!row) throw new NotFoundException('Course not found');
    await this.audit(u, 'public_visibility.course', 'courses', id, row);
    return row;
  }

  @Patch('test-series/:id')
  async toggleSeries(@Param('id', ParseUUIDPipe) id: string, @Body() d: { isPublished?: boolean; isFeatured?: boolean }, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE test_series SET
         is_published = COALESCE($2, is_published),
         is_featured = COALESCE($3, is_featured),
         status = CASE WHEN $2 IS TRUE THEN 'published' WHEN $2 IS FALSE THEN 'unpublished' ELSE status END,
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, is_published AS "isPublished", is_featured AS "isFeatured"`,
      [id, d.isPublished ?? null, d.isFeatured ?? null],
    );
    if (!row) throw new NotFoundException('Test series not found');
    await this.audit(u, 'public_visibility.test_series', 'test_series', id, row);
    return row;
  }

  @Patch('lectures/:id')
  async toggleLecture(@Param('id', ParseUUIDPipe) id: string, @Body() d: { accessType: 'free' | 'premium' }, @CurrentUser() u: AuthUser) {
    const access = d.accessType === 'free' ? 'free' : 'premium';
    const [row] = await this.db.query(
      `UPDATE course_lectures SET access_type = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, access_type AS "accessType"`,
      [id, access],
    );
    if (!row) throw new NotFoundException('Lecture not found');
    await this.audit(u, 'public_visibility.lecture', 'course_lectures', id, row);
    return row;
  }

  @Patch('tests/:id')
  async toggleTest(@Param('id', ParseUUIDPipe) id: string, @Body() d: { accessType: 'free' | 'paid' }, @CurrentUser() u: AuthUser) {
    const access = d.accessType === 'free' ? 'free' : 'paid';
    const [row] = await this.db.query(
      `UPDATE tests SET access_type = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, access_type AS "accessType"`,
      [id, access],
    );
    if (!row) throw new NotFoundException('Test not found');
    await this.audit(u, 'public_visibility.test', 'tests', id, row);
    return row;
  }

  @Patch('plans/:id')
  async togglePlan(@Param('id', ParseUUIDPipe) id: string, @Body() d: { status: 'active' | 'inactive' }, @CurrentUser() u: AuthUser) {
    const status = d.status === 'active' ? 'active' : 'inactive';
    const [row] = await this.db.query(
      `UPDATE plans SET status = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, status`,
      [id, status],
    );
    if (!row) throw new NotFoundException('Plan not found');
    await this.audit(u, 'public_visibility.plan', 'plans', id, row);
    return row;
  }
}
