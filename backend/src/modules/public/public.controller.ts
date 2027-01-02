import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser, OptionalAuthGuard } from '../../common/auth';
import { DbService } from '../../database/db.service';

export const DEFAULT_PUBLIC_VISIBILITY = {
  showOfferBanner: true,
  offerBannerText:
    'EngineersGuru Pass — Unlock SSC JE, RRB JE, GATE & 40+ Govt. Exams with one subscription!',
  offerBannerLink: '/pass',
  showFreeMocks: true,
  showBooks: true,
  showCurrentAffairs: true,
  showSelections: true,
  showWhyChooseUs: true,
  showPassPlans: true,
  sectionOrder: [
    'exams',
    'courses',
    'testSeries',
    'engineeringHub',
    'liveClasses',
    'books',
    'pyp',
    'currentAffairs',
    'quizzes',
    'pass',
    'selections',
    'faq',
  ],
};

export const DEFAULT_FOOTER_CONFIG = {
  platformName: 'EngineersGuru',
  addressLine1: '',
  cityStatePin: 'India',
  supportEmail: 'support@preparena.in',
  supportPhone: '',
  officeHours: '10 AM to 7 PM (Monday to Sunday)',
  copyrightYear: '2026',
  androidAppUrl: '',
  iosAppUrl: '',
  socialLinks: {
    instagram: '',
    youtube: '',
    facebook: '',
    telegram: '',
    whatsapp: '',
    linkedin: '',
    x: '',
  },
  customLinks: [] as Array<{ section: 'company' | 'products' | 'exams' | 'legal'; label: string; href: string }>,
};

@Controller('public')
export class PublicController {
  constructor(private db: DbService) {}

  private async getVisibility() {
    const [row] = await this.db.query(
      `SELECT value FROM system_settings WHERE key = 'public_visibility' LIMIT 1`,
    );
    if (!row?.value) return { ...DEFAULT_PUBLIC_VISIBILITY };
    try {
      return { ...DEFAULT_PUBLIC_VISIBILITY, ...JSON.parse(row.value) };
    } catch {
      return { ...DEFAULT_PUBLIC_VISIBILITY };
    }
  }

  /** Public admin-configurable footer data (company info, store URLs, social links, custom links). */
  @Get('footer')
  async footerConfig() {
    const [row] = await this.db.query(
      `SELECT value FROM system_settings WHERE key = 'footer_config' LIMIT 1`,
    );
    if (!row?.value) return { ...DEFAULT_FOOTER_CONFIG };
    try {
      const parsed = JSON.parse(row.value);
      return {
        ...DEFAULT_FOOTER_CONFIG,
        ...parsed,
        socialLinks: {
          ...DEFAULT_FOOTER_CONFIG.socialLinks,
          ...(parsed.socialLinks || {}),
        },
        customLinks: Array.isArray(parsed.customLinks) ? parsed.customLinks : [],
      };
    } catch {
      return { ...DEFAULT_FOOTER_CONFIG };
    }
  }

  /** Complete public homepage overview (zero auth, published content only, zero student/payment data). */
  @Get('overview')
  @UseGuards(OptionalAuthGuard)
  async overview(@CurrentUser() user?: AuthUser) {
    const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
    const [
      visibility,
      banners,
      categories,
      exams,
      engineeringCombos,
      popularCourses,
      popularTestSeries,
      freeMockTests,
      liveClasses,
      pypPapers,
      books,
      notes,
      currentAffairs,
      jobNotifications,
      selections,
      passPlans,
      statsRow,
    ] = await Promise.all([
      this.getVisibility(),
      this.db.query(
        `SELECT id, title, subtitle, cta_label AS "ctaLabel", image_url AS "imageUrl", link_url AS "linkUrl"
         FROM banners WHERE is_active = true ORDER BY position ASC LIMIT 6`,
      ),
      this.db.query(
        `SELECT ec.id, ec.name, ec.slug, ec.description, ec.icon,
                (SELECT count(*)::int FROM exams e
                 WHERE e.category_id = ec.id AND e.status = 'active' AND e.deleted_at IS NULL) AS "examsCount"
         FROM exam_categories ec
         WHERE ec.is_active = true AND ec.deleted_at IS NULL
         ORDER BY ec.sort_order ASC, ec.name ASC`,
      ),
      this.db.query(
        `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.logo_url AS "logoUrl",
                e.is_popular AS "isPopular", e.is_upcoming AS "isUpcoming", e.exam_date AS "examDate",
                e.requires_branch AS "requiresBranch",
                ec.name AS "categoryName", ec.slug AS "categorySlug",
                (SELECT coalesce(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name) ORDER BY ebm.sort_order, b.sort_order), '[]'::json)
                 FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
                 WHERE ebm.exam_id = e.id AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL) AS branches
         FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
         WHERE e.status = 'active' AND e.deleted_at IS NULL AND ec.is_active AND ec.deleted_at IS NULL
         ORDER BY e.is_popular DESC, ec.sort_order ASC, e.sort_order ASC, e.name ASC`,
      ),
      this.db.query(
        `SELECT e.id AS "examId", e.name AS "examName", e.slug AS "examSlug", e.short_name AS "examShort",
                b.id AS "branchId", b.code AS "branchCode", b.name AS "branchName"
         FROM exam_branch_map ebm
         JOIN exams e ON e.id = ebm.exam_id
         JOIN exam_branches b ON b.id = ebm.branch_id
         WHERE ebm.is_active AND b.is_active AND b.deleted_at IS NULL
           AND e.status = 'active' AND e.deleted_at IS NULL
           AND e.slug IN ('ssc-je', 'rrb-je', 'gate')
         ORDER BY CASE e.slug WHEN 'ssc-je' THEN 1 WHEN 'rrb-je' THEN 2 WHEN 'gate' THEN 3 ELSE 4 END,
                  ebm.sort_order ASC, b.sort_order ASC`,
      ),
      this.db.query(
        `SELECT c.id, c.title, c.description, c.thumbnail_url AS "thumbnailUrl",
                c.price_paise AS "pricePaise", c.original_price_paise AS "originalPricePaise",
                c.validity_days AS "validityDays", c.validity_label AS "validityLabel",
                CASE WHEN c.original_price_paise > c.price_paise AND c.original_price_paise > 0
                  THEN round(((c.original_price_paise - c.price_paise)::numeric / c.original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent",
                c.access_type AS "accessType",
                c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
                c.rating_avg AS "ratingAvg", c.rating_count AS "ratingCount",
                c.is_popular AS "isPopular",
                t.full_name AS "teacherName",
                e.name AS "examName", e.slug AS "examSlug", b.code AS "branchCode",
                COALESCE(e.languages, ARRAY['en','hi']::text[]) AS languages,
                (SELECT count(*)::int FROM course_lectures cl
                 WHERE cl.course_id = c.id AND cl.status = 'published' AND cl.deleted_at IS NULL) AS "recordedVideos",
                (SELECT count(*)::int FROM course_lectures cl
                 WHERE cl.course_id = c.id AND cl.status = 'published' AND cl.deleted_at IS NULL AND cl.access_type = 'free') AS "demoLecturesCount",
                (SELECT count(*)::int FROM live_classes lc JOIN batches bt ON bt.id = lc.batch_id WHERE bt.course_id = c.id) AS "liveClassesCount"
         FROM courses c
         LEFT JOIN users t ON t.id = c.teacher_id
         LEFT JOIN exams e ON e.id = c.exam_id
         LEFT JOIN exam_branches b ON b.id = c.branch_id
         WHERE c.is_published = true AND c.deleted_at IS NULL
         ORDER BY c.is_popular DESC, (CASE WHEN c.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, c.created_at DESC
         LIMIT 12`,
      ),
      this.db.query(
        `SELECT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
                ts.series_type AS "seriesType", ts.thumbnail_url AS "thumbnailUrl",
                ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
                ts.validity_days AS "validityDays", ts.validity_label AS "validityLabel",
                CASE WHEN ts.original_price_paise > ts.discount_price_paise AND ts.original_price_paise > 0
                  THEN round(((ts.original_price_paise - ts.discount_price_paise)::numeric / ts.original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent",
                ts.is_featured AS "isFeatured",
                COALESCE(
                  (SELECT array_agg(DISTINCT lang) FROM tests tx, unnest(tx.languages) AS lang WHERE tx.series_id = ts.id AND tx.is_published = true AND tx.deleted_at IS NULL),
                  e.languages,
                  ARRAY['en','hi']::text[]
                ) AS languages,
                e.name AS "examName", e.slug AS "examSlug", b.code AS "branchCode",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL) AS "totalTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.access_type,'free')) = 'free') AS "freeTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.access_type,'free')) <> 'free') AS "paidTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.test_type,'full_mock')) = 'full_mock') AS "fullMockTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.test_type,'')) = 'subject_wise') AS "subjectTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.test_type,'')) = 'chapter_wise') AS "chapterTests"
         FROM test_series ts
         LEFT JOIN exams e ON e.id = ts.exam_id
         LEFT JOIN exam_branches b ON b.id = ts.branch_id
         WHERE ts.is_published = true AND ts.deleted_at IS NULL
         ORDER BY ts.is_featured DESC, (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, ts.created_at DESC
         LIMIT 12`,
      ),
      this.db.query(
        `SELECT t.id, t.title, t.duration_min AS "durationMin",
                t.marks_per_question AS "marksPerQuestion", t.negative_marks AS "negativeMarks",
                ts.id AS "seriesId", ts.title AS "seriesTitle",
                e.name AS "examName", e.slug AS "examSlug", b.code AS "branchCode",
                (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount"
         FROM tests t
         JOIN test_series ts ON ts.id = t.series_id
         LEFT JOIN exams e ON e.id = COALESCE(t.exam_id, ts.exam_id)
         LEFT JOIN exam_branches b ON b.id = COALESCE(t.branch_id, ts.branch_id)
         WHERE t.is_published = true AND t.deleted_at IS NULL
           AND ts.is_published = true AND ts.deleted_at IS NULL
           AND lower(coalesce(t.access_type, 'free')) = 'free'
         ORDER BY (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, t.created_at DESC
         LIMIT 6`,
      ),
      this.db.query(
        `SELECT lc.id, lc.title, lc.starts_at AS "startsAt", lc.ends_at AS "endsAt",
                u.full_name AS "teacherName", c.id AS "courseId", c.title AS "courseTitle"
         FROM live_classes lc
         JOIN batches bt ON bt.id = lc.batch_id
         JOIN courses c ON c.id = bt.course_id
         LEFT JOIN users u ON u.id = lc.teacher_id
         WHERE c.is_published = true AND c.deleted_at IS NULL
         ORDER BY lc.starts_at DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT p.id, p.title, p.year, p.shift, p.is_memory_based AS "isMemoryBased",
                p.access_type AS "accessType", p.test_id AS "testId",
                e.name AS "examName", e.slug AS "examSlug"
         FROM pyp_papers p JOIN exams e ON e.id = p.exam_id
         WHERE p.status = 'published'
         ORDER BY p.year DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT id, title, author, description, cover_url AS "coverUrl",
                book_category AS "bookCategory", is_featured AS "isFeatured", badge_label AS "badgeLabel",
                language, pages, access_type AS "accessType",
                original_price_paise AS "originalPricePaise", price_paise AS "pricePaise",
                validity_label AS "validityLabel",
                CASE WHEN original_price_paise > price_paise AND original_price_paise > 0
                  THEN round(((original_price_paise - price_paise)::numeric / original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent"
         FROM books
         WHERE status = 'published' AND deleted_at IS NULL
         ORDER BY is_featured DESC, created_at DESC LIMIT 8`,
      ),
      this.db.query(
        `SELECT id, title, note_type AS "noteType", language, summary,
                thumbnail_url AS "thumbnailUrl", access_type AS "accessType"
         FROM study_notes
         WHERE status = 'published' AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT id, category, title, summary, published_on AS "publishedOn",
                thumbnail_url AS "thumbnailUrl", access_type AS "accessType",
                original_price_paise AS "originalPricePaise", price_paise AS "pricePaise",
                validity_days AS "validityDays", validity_label AS "validityLabel",
                CASE WHEN original_price_paise > price_paise AND original_price_paise > 0
                  THEN round(((original_price_paise - price_paise)::numeric / original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent"
         FROM current_affairs WHERE status = 'published' ORDER BY published_on DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT id, title, organization, vacancies, apply_end AS "applyEnd", official_url AS "officialUrl", status
         FROM job_notifications ORDER BY created_at DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT id, student_name AS "studentName", year, rank_label AS "rankLabel", post_name AS "postName", testimonial
         FROM selections WHERE status = 'published' AND consent_verified = true ORDER BY year DESC LIMIT 6`,
      ),
      this.getActivePassPlans(),
      isAdmin
        ? this.db.query(
            `SELECT
               (SELECT count(*)::int FROM exams WHERE status = 'active' AND deleted_at IS NULL) AS "examsCount",
               (SELECT count(*)::int FROM courses WHERE is_published = true AND deleted_at IS NULL) AS "coursesCount",
               (SELECT count(*)::int FROM test_series WHERE is_published = true AND deleted_at IS NULL) AS "testSeriesCount",
               (SELECT count(*)::int FROM tests WHERE is_published = true AND deleted_at IS NULL) AS "testsCount",
               (SELECT count(*)::int FROM books WHERE status = 'published' AND deleted_at IS NULL) AS "booksCount",
               (SELECT count(*)::int FROM test_attempts) AS "attemptsCount",
               (SELECT count(*)::int FROM selections WHERE status = 'published' AND consent_verified = true) AS "selectionsCount"`,
          )
        : Promise.resolve([]),
    ]);

    return {
      visibility,
      stats: isAdmin ? statsRow[0] || {} : null,
      banners,
      categories,
      exams,
      engineeringCombos,
      popularCourses,
      popularTestSeries,
      freeMockTests,
      liveClasses,
      pypPapers,
      books,
      notes,
      currentAffairs,
      jobNotifications,
      selections,
      passPlans,
    };
  }

  private async getActivePassPlans() {
    const plans = await this.db.query(
      `SELECT p.id, pv.id AS "planVersionId", p.name, p.description,
              p.is_recommended AS "isRecommended",
              pv.price_paise::bigint AS "pricePaise",
              pv.original_price_paise::bigint AS "originalPricePaise",
              pv.validity_days AS "validityDays", pv.device_limit AS "deviceLimit"
       FROM plans p
       JOIN plan_versions pv ON pv.plan_id = p.id AND pv.is_current = true
       WHERE p.status = 'active' AND p.deleted_at IS NULL
       ORDER BY p.sort_order ASC, pv.validity_days ASC`,
    );
    const pvIds = plans.map((p: any) => p.planVersionId);
    let benefitRows: any[] = [];
    if (pvIds.length) {
      benefitRows = await this.db.query(
        `SELECT pb.plan_version_id AS "planVersionId", b.key, b.label, b.description
         FROM plan_benefits pb JOIN benefits b ON b.id = pb.benefit_id
         WHERE pb.plan_version_id = ANY($1::uuid[])
         ORDER BY b.sort_order ASC`,
        [pvIds],
      );
    }
    const bMap = new Map<string, any[]>();
    for (const r of benefitRows) {
      const arr = bMap.get(r.planVersionId) || [];
      arr.push({ key: r.key, label: r.label, description: r.description });
      bMap.set(r.planVersionId, arr);
    }
    return plans.map((p: any) => {
      const price = Number(p.pricePaise);
      const orig = Number(p.originalPricePaise);
      return {
        ...p,
        pricePaise: price,
        originalPricePaise: orig,
        discountPercent: orig > price ? Math.round(((orig - price) / orig) * 100) : 0,
        benefits: bMap.get(p.planVersionId) || [],
      };
    });
  }

  /** Public Exam Directory */
  @Get('exams')
  async listExams(@Query('categorySlug') categorySlug?: string, @Query('q') q?: string) {
    const [categories, exams] = await Promise.all([
      this.db.query(
        `SELECT ec.id, ec.name, ec.slug, ec.description, ec.icon,
                (SELECT count(*)::int FROM exams e WHERE e.category_id = ec.id AND e.status = 'active' AND e.deleted_at IS NULL) AS "examsCount"
         FROM exam_categories ec
         WHERE ec.is_active = true AND ec.deleted_at IS NULL
         ORDER BY ec.sort_order ASC, ec.name ASC`,
      ),
      this.db.query(
        `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.logo_url AS "logoUrl",
                e.is_popular AS "isPopular", e.is_upcoming AS "isUpcoming", e.exam_date AS "examDate",
                e.requires_branch AS "requiresBranch",
                ec.name AS "categoryName", ec.slug AS "categorySlug",
                (SELECT coalesce(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name) ORDER BY ebm.sort_order, b.sort_order), '[]'::json)
                 FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
                 WHERE ebm.exam_id = e.id AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL) AS branches
         FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
         WHERE e.status = 'active' AND e.deleted_at IS NULL AND ec.is_active AND ec.deleted_at IS NULL
           AND ($1::text IS NULL OR ec.slug = $1)
           AND ($2::text IS NULL OR e.name ILIKE '%' || $2 || '%' OR coalesce(e.short_name,'') ILIKE '%' || $2 || '%' OR ec.name ILIKE '%' || $2 || '%')
         ORDER BY e.is_popular DESC, ec.sort_order ASC, e.sort_order ASC, e.name ASC`,
        [categorySlug || null, q?.trim() || null],
      ),
    ]);
    return { categories, exams };
  }

  /** Complete public exam detail page (/exams/[slug]?branch=CODE). */
  @Get('exams/:slug')
  async examDetail(@Param('slug') slug: string, @Query('branch') branchCode?: string) {
    const [exam] = await this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.languages,
              e.pattern, e.is_popular AS "isPopular", e.is_upcoming AS "isUpcoming", e.exam_date AS "examDate",
              e.requires_branch AS "requiresBranch", ec.name AS "categoryName", ec.slug AS "categorySlug"
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.slug = $1 AND e.status = 'active' AND e.deleted_at IS NULL`,
      [slug],
    );
    if (!exam) throw new NotFoundException('Exam not found');

    const branches = await this.db.query(
      `SELECT b.id, b.code, b.name, b.slug
       FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
       WHERE ebm.exam_id = $1 AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL
       ORDER BY ebm.sort_order ASC, b.sort_order ASC`,
      [exam.id],
    );
    const activeBranch = branchCode
      ? branches.find((b: any) => String(b.code).toLowerCase() === branchCode.toLowerCase()) || null
      : null;
    const branchId = activeBranch?.id || null;

    const [courses, testSeries, freeMocks, syllabus, pypPapers, notes, books] = await Promise.all([
      this.db.query(
        `SELECT DISTINCT c.id, c.title, c.description, c.thumbnail_url AS "thumbnailUrl",
                c.price_paise AS "pricePaise", c.original_price_paise AS "originalPricePaise",
                c.validity_days AS "validityDays", c.validity_label AS "validityLabel",
                CASE WHEN c.original_price_paise > c.price_paise AND c.original_price_paise > 0
                  THEN round(((c.original_price_paise - c.price_paise)::numeric / c.original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent",
                c.access_type AS "accessType",
                c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
                c.rating_avg AS "ratingAvg", t.full_name AS "teacherName", b.code AS "branchCode",
                (CASE WHEN c.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) AS "demoRank",
                (SELECT count(*)::int FROM course_lectures cl
                 WHERE cl.course_id = c.id AND cl.status = 'published' AND cl.deleted_at IS NULL AND cl.access_type = 'free') AS "demoLecturesCount"
         FROM courses c
         LEFT JOIN users t ON t.id = c.teacher_id
         LEFT JOIN exam_branches b ON b.id = c.branch_id
         LEFT JOIN content_exam_mappings m ON m.content_type = 'course' AND m.content_id = c.id
         WHERE c.is_published = true AND c.deleted_at IS NULL
           AND (
             (c.exam_id = $1 AND ($2::uuid IS NULL OR c.branch_id IS NULL OR c.branch_id = $2))
             OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2))
           )
         ORDER BY "demoRank" ASC, c.title ASC LIMIT 30`,
        [exam.id, branchId],
      ),
      this.db.query(
        `SELECT DISTINCT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
                ts.series_type AS "seriesType", ts.thumbnail_url AS "thumbnailUrl",
                ts.original_price_paise AS "originalPricePaise",
                ts.discount_price_paise AS "discountPricePaise", ts.validity_days AS "validityDays",
                ts.validity_label AS "validityLabel",
                CASE WHEN ts.original_price_paise > ts.discount_price_paise AND ts.original_price_paise > 0
                  THEN round(((ts.original_price_paise - ts.discount_price_paise)::numeric / ts.original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent",
                (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) AS "demoRank",
                COALESCE(
                  (SELECT array_agg(DISTINCT lang) FROM tests tx, unnest(tx.languages) AS lang WHERE tx.series_id = ts.id AND tx.is_published = true AND tx.deleted_at IS NULL),
                  ARRAY['en','hi']::text[]
                ) AS languages,
                b.code AS "branchCode",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL) AS "totalTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.access_type,'free')) = 'free') AS "freeTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.access_type,'free')) <> 'free') AS "paidTests"
         FROM test_series ts
         LEFT JOIN exam_branches b ON b.id = ts.branch_id
         LEFT JOIN content_exam_mappings m ON m.content_type = 'test_series' AND m.content_id = ts.id
         WHERE ts.is_published = true AND ts.deleted_at IS NULL
           AND (
             (ts.exam_id = $1 AND ($2::uuid IS NULL OR ts.branch_id IS NULL OR ts.branch_id = $2))
             OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2))
           )
         ORDER BY "demoRank" ASC, ts.title ASC LIMIT 30`,
        [exam.id, branchId],
      ),
      this.db.query(
        `SELECT DISTINCT t.id, t.title, t.duration_min AS "durationMin",
                t.marks_per_question AS "marksPerQuestion", t.negative_marks AS "negativeMarks",
                ts.title AS "seriesTitle", b.code AS "branchCode",
                (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount"
         FROM tests t
         JOIN test_series ts ON ts.id = t.series_id
         LEFT JOIN exam_branches b ON b.id = COALESCE(t.branch_id, ts.branch_id)
         LEFT JOIN content_exam_mappings m ON m.content_type = 'test_series' AND m.content_id = ts.id
         WHERE t.is_published = true AND t.deleted_at IS NULL
           AND ts.is_published = true AND ts.deleted_at IS NULL
           AND lower(coalesce(t.access_type, 'free')) = 'free'
           AND (
             (COALESCE(t.exam_id, ts.exam_id) = $1 AND ($2::uuid IS NULL OR COALESCE(t.branch_id, ts.branch_id) IS NULL OR COALESCE(t.branch_id, ts.branch_id) = $2))
             OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2))
           )
         ORDER BY t.title ASC LIMIT 20`,
        [exam.id, branchId],
      ),
      this.db.query(
        `SELECT DISTINCT s.id, s.name, s.code, sm.category_type AS "categoryType", sm.stage_label AS "stageLabel", sm.sort_order AS "sortOrder"
         FROM syllabus_mappings sm JOIN exam_subjects s ON s.id = sm.subject_id
         WHERE sm.exam_id = $1 AND sm.is_active
           AND ($2::uuid IS NULL OR sm.branch_id IS NULL OR sm.branch_id = $2)
         ORDER BY sm.sort_order ASC, s.name ASC`,
        [exam.id, branchId],
      ),
      this.db.query(
        `SELECT id, title, year, shift, is_memory_based AS "isMemoryBased", access_type AS "accessType", test_id AS "testId"
         FROM pyp_papers WHERE exam_id = $1 AND status = 'published' ORDER BY year DESC LIMIT 20`,
        [exam.id],
      ),
      this.db.query(
        `SELECT id, title, note_type AS "noteType", language, summary, access_type AS "accessType"
         FROM study_notes WHERE exam_id = $1 AND status = 'published' AND deleted_at IS NULL LIMIT 12`,
        [exam.id],
      ),
      this.db.query(
        `SELECT id, title, author, description, cover_url AS "coverUrl", pages, access_type AS "accessType", price_paise AS "pricePaise"
         FROM books WHERE exam_id = $1 AND status = 'published' AND deleted_at IS NULL LIMIT 12`,
        [exam.id],
      ),
    ]);

    return {
      exam,
      branches,
      activeBranch,
      syllabus,
      courses,
      testSeries,
      freeMocks,
      pypPapers,
      notes,
      books,
    };
  }

  /** Public Course Catalog */
  @Get('courses')
  listCourses(
    @Query('q') q?: string,
    @Query('examId') examId?: string,
    @Query('branchId') branchId?: string,
    @Query('access') access?: string,
    @Query('limit') limit?: string,
  ) {
    const cap = Math.min(Math.max(Number(limit) || 120, 1), 300);
    const accessFilter = access && access.toLowerCase() !== 'all' ? access.toLowerCase() : null;
    return this.db.query(
      `SELECT c.id, c.title, c.description, c.thumbnail_url AS "thumbnailUrl",
              c.price_paise AS "pricePaise", c.original_price_paise AS "originalPricePaise",
              c.validity_days AS "validityDays", c.validity_label AS "validityLabel",
              CASE WHEN c.original_price_paise > c.price_paise AND c.original_price_paise > 0
                THEN round(((c.original_price_paise - c.price_paise)::numeric / c.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              c.access_type AS "accessType",
              c.course_type AS "courseType", c.stage_label AS "stageLabel",
              c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
              c.rating_avg AS "ratingAvg", c.rating_count AS "ratingCount",
              c.is_popular AS "isPopular",
              t.full_name AS "teacherName",
              e.id AS "examId", e.name AS "examName", e.slug AS "examSlug",
              b.id AS "branchId", b.code AS "branchCode", b.name AS "branchName",
              s.name AS "subjectName",
              (SELECT count(*)::int FROM course_lectures cl
               WHERE cl.course_id = c.id AND cl.status = 'published' AND cl.deleted_at IS NULL AND cl.access_type = 'free') AS "demoLecturesCount"
       FROM courses c
       LEFT JOIN users t ON t.id = c.teacher_id
       LEFT JOIN exams e ON e.id = c.exam_id
       LEFT JOIN exam_branches b ON b.id = c.branch_id
       LEFT JOIN exam_subjects s ON s.id = c.subject_id
       WHERE c.is_published = true AND c.deleted_at IS NULL
         AND ($1::uuid IS NULL OR c.exam_id = $1::uuid)
         AND ($2::uuid IS NULL OR c.branch_id = $2::uuid)
         AND ($3::text IS NULL OR ($3 = 'free' AND c.price_paise = 0) OR ($3 = 'paid' AND c.price_paise > 0))
         AND ($4::text IS NULL OR c.title ILIKE '%' || $4 || '%' OR coalesce(c.description,'') ILIKE '%' || $4 || '%' OR coalesce(e.name,'') ILIKE '%' || $4 || '%' OR coalesce(s.name,'') ILIKE '%' || $4 || '%')
       ORDER BY c.is_popular DESC, (CASE WHEN c.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, c.created_at DESC
       LIMIT $5`,
      [examId || null, branchId || null, accessFilter, q?.trim() || null, cap],
    );
  }

  /** Complete public course detail page (NO paid video URLs exposed!). */
  @Get('courses/:id')
  async courseDetail(@Param('id', ParseUUIDPipe) id: string) {
    const [course] = await this.db.query(
      `SELECT c.id, c.title, c.description, c.thumbnail_url AS "thumbnailUrl",
              c.price_paise AS "pricePaise", c.original_price_paise AS "originalPricePaise",
              c.validity_days AS "validityDays", c.validity_label AS "validityLabel",
              CASE WHEN c.original_price_paise > c.price_paise AND c.original_price_paise > 0
                THEN round(((c.original_price_paise - c.price_paise)::numeric / c.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              c.access_type AS "accessType",
              c.course_type AS "courseType", c.stage_label AS "stageLabel",
              c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
              c.rating_avg AS "ratingAvg", c.rating_count AS "ratingCount",
              t.full_name AS "teacherName", tp.bio AS "teacherBio", tp.qualification AS "teacherQualification",
              e.id AS "examId", e.name AS "examName", e.slug AS "examSlug",
              b.code AS "branchCode", b.name AS "branchName",
              s.name AS "subjectName"
       FROM courses c
       LEFT JOIN users t ON t.id = c.teacher_id
       LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_id
       LEFT JOIN exams e ON e.id = c.exam_id
       LEFT JOIN exam_branches b ON b.id = c.branch_id
       LEFT JOIN exam_subjects s ON s.id = c.subject_id
       WHERE c.id = $1 AND c.is_published = true AND c.deleted_at IS NULL`,
      [id],
    );
    if (!course) throw new NotFoundException('Course not found');

    const [sections, lectures, liveClasses, courseTestSeries, studyNotes, currentAffairs] = await Promise.all([
      this.db.query(
        `SELECT id, title, description, sort_order AS "sortOrder"
         FROM course_sections
         WHERE course_id = $1 AND deleted_at IS NULL
         ORDER BY sort_order ASC, created_at ASC`,
        [id],
      ),
      this.db.query(
        `SELECT l.id, l.section_id AS "sectionId", l.title, l.description,
                l.thumbnail_url AS "thumbnailUrl", l.access_type AS "accessType",
                l.sort_order AS "sortOrder", l.practice_test_id AS "practiceTestId",
                (l.access_type = 'free') AS "isFreePreview",
                (l.attachment_pdf_url IS NOT NULL OR l.notes_url IS NOT NULL) AS "hasNotes",
                va.duration_sec AS "durationSec",
                (va.id IS NOT NULL AND (va.external_url IS NOT NULL OR va.hls_playback_url IS NOT NULL)) AS "hasVideo"
         FROM course_lectures l
         LEFT JOIN video_assets va ON va.id = l.video_asset_id AND va.deleted_at IS NULL
         WHERE l.course_id = $1 AND l.status = 'published' AND l.deleted_at IS NULL
         ORDER BY l.sort_order ASC, l.created_at ASC`,
        [id],
      ),
      this.db.query(
        `SELECT lc.id, lc.title, lc.description, lc.provider, lc.starts_at AS "startsAt",
                lc.ends_at AS "endsAt", lc.status, lc.access_type AS "accessType",
                u.full_name AS "teacherName"
         FROM live_classes lc
         LEFT JOIN batches b ON b.id = lc.batch_id
         LEFT JOIN users u ON u.id = lc.teacher_id
         WHERE coalesce(lc.course_id, b.course_id) = $1
         ORDER BY lc.starts_at DESC LIMIT 30`,
        [id],
      ),
      this.db.query(
        `SELECT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
                ts.default_total_marks AS "defaultTotalMarks",
                ts.default_negative_marks AS "defaultNegativeMarks",
                ts.original_price_paise AS "originalPricePaise",
                ts.discount_price_paise AS "discountPricePaise",
                ts.validity_label AS "validityLabel",
                ts.thumbnail_url AS "thumbnailUrl",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL) AS "totalTests",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.access_type,'free')) = 'free') AS "freeTests",
                (SELECT coalesce(json_agg(json_build_object(
                  'id', t.id, 'title', t.title, 'durationMin', t.duration_min,
                  'totalMarks', t.total_marks, 'marksPerQuestion', t.marks_per_question,
                  'negativeMarks', t.negative_marks, 'accessType', lower(coalesce(t.access_type,'free'))
                ) ORDER BY t.created_at ASC), '[]'::json)
                 FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL) AS tests
         FROM test_series ts
         WHERE ts.course_id = $1 AND ts.is_published = true AND ts.deleted_at IS NULL
         ORDER BY ts.created_at DESC LIMIT 20`,
        [id],
      ),
      this.db.query(
        `SELECT id, title, note_type AS "noteType", summary, pdf_url AS "pdfUrl",
                thumbnail_url AS "thumbnailUrl", access_type AS "accessType"
         FROM study_notes
         WHERE course_id = $1 AND status = 'published' AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 30`,
        [id],
      ),
      this.db.query(
        `SELECT id, category, title, summary, published_on AS "publishedOn",
                thumbnail_url AS "thumbnailUrl", access_type AS "accessType",
                original_price_paise AS "originalPricePaise", price_paise AS "pricePaise",
                validity_label AS "validityLabel"
         FROM current_affairs
         WHERE course_id = $1 AND status = 'published'
         ORDER BY published_on DESC, created_at DESC LIMIT 30`,
        [id],
      ),
    ]);

    const grouped = sections.map((sec: any) => ({
      ...sec,
      lectures: lectures.filter((l: any) => l.sectionId === sec.id),
    }));

    return {
      ...course,
      sections: grouped,
      liveClasses,
      testSeries: courseTestSeries,
      studyNotes,
      currentAffairs,
      demoLecturesCount: lectures.filter((l: any) => l.isFreePreview).length,
      totalLecturesCount: lectures.length,
    };
  }

  /** Plays a lecture video publicly ONLY IF marked free preview & published. */
  @Get('lectures/:lectureId/demo-playback')
  async demoPlayback(@Param('lectureId', ParseUUIDPipe) lectureId: string) {
    const [row] = await this.db.query(
      `SELECT l.id, l.title, l.description, l.access_type AS "accessType", l.status,
              c.is_published AS "coursePublished",
              va.external_url AS "externalUrl", va.hls_playback_url AS "hlsPlaybackUrl",
              va.thumbnail_url AS "thumbnailUrl", va.duration_sec AS "durationSec"
       FROM course_lectures l
       JOIN courses c ON c.id = l.course_id
       LEFT JOIN video_assets va ON va.id = l.video_asset_id AND va.deleted_at IS NULL
       WHERE l.id = $1 AND l.deleted_at IS NULL AND c.deleted_at IS NULL`,
      [lectureId],
    );
    if (!row || !row.coursePublished || row.status !== 'published') {
      throw new NotFoundException('Demo lecture not found');
    }
    if (row.accessType !== 'free') {
      throw new ForbiddenException('Please log in and enroll to watch this lecture.');
    }
    const playbackUrl = row.hlsPlaybackUrl || row.externalUrl || null;
    if (!playbackUrl) throw new NotFoundException('No video stream configured for this demo lecture.');
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      playbackUrl,
      thumbnailUrl: row.thumbnailUrl,
      durationSec: row.durationSec,
    };
  }

  /** Public Test Series catalog with total / free / paid test breakdowns. */
  @Get('test-series')
  listTestSeries(
    @Query('q') q?: string,
    @Query('examId') examId?: string,
    @Query('branchId') branchId?: string,
    @Query('access') access?: string,
    @Query('hideDemo') hideDemo?: string,
    @Query('limit') limit?: string,
  ) {
    const cap = Math.min(Math.max(Number(limit) || 150, 1), 300);
    const accessFilter = access && access.toUpperCase() !== 'ALL' ? access.toUpperCase() : null;
    const hideDemoBool = hideDemo === 'true' || hideDemo === '1';
    return this.db.query(
      `SELECT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
              ts.series_type AS "seriesType", ts.stage_label AS "stageLabel",
              ts.thumbnail_url AS "thumbnailUrl",
              COALESCE(
                (SELECT array_agg(DISTINCT lang) FROM tests tx, unnest(tx.languages) AS lang WHERE tx.series_id = ts.id AND tx.is_published = true AND tx.deleted_at IS NULL),
                e.languages,
                ARRAY['en','hi']::text[]
              ) AS languages,
              ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
              ts.validity_days AS "validityDays", ts.validity_label AS "validityLabel",
              CASE WHEN ts.original_price_paise > ts.discount_price_paise AND ts.original_price_paise > 0
                THEN round(((ts.original_price_paise - ts.discount_price_paise)::numeric / ts.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              ts.is_featured AS "isFeatured",
              e.id AS "examId", e.name AS "examName", e.slug AS "examSlug",
              b.code AS "branchCode", b.name AS "branchName",
              (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL) AS "totalTests",
              (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.access_type,'free')) = 'free') AS "freeTests",
              (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL AND lower(coalesce(t.access_type,'free')) <> 'free') AS "paidTests"
       FROM test_series ts
       LEFT JOIN exams e ON e.id = ts.exam_id
       LEFT JOIN exam_branches b ON b.id = ts.branch_id
       WHERE ts.is_published = true AND ts.deleted_at IS NULL
         AND ($1::uuid IS NULL OR ts.exam_id = $1::uuid)
         AND ($2::uuid IS NULL OR ts.branch_id = $2::uuid)
         AND ($3::text IS NULL OR UPPER(COALESCE(ts.access_type,'FREE')) = $3)
         AND ($4::text IS NULL OR ts.title ILIKE '%' || $4 || '%' OR coalesce(e.name,'') ILIKE '%' || $4 || '%' OR coalesce(b.code,'') ILIKE '%' || $4 || '%')
         AND ($5::boolean = false OR ts.title NOT ILIKE '[DEMO]%')
       ORDER BY ts.is_featured DESC, (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, ts.created_at DESC
       LIMIT $6`,
      [examId || null, branchId || null, accessFilter, q?.trim() || null, hideDemoBool, cap],
    );
  }

  /** Complete public Test Series detail page (/test-series/[id]). */
  @Get('test-series/:id')
  async testSeriesDetail(@Param('id', ParseUUIDPipe) id: string) {
    const [series] = await this.db.query(
      `SELECT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
              ts.series_type AS "seriesType", ts.stage_label AS "stageLabel",
              ts.thumbnail_url AS "thumbnailUrl",
              COALESCE(
                (SELECT array_agg(DISTINCT lang) FROM tests tx, unnest(tx.languages) AS lang WHERE tx.series_id = ts.id AND tx.is_published = true AND tx.deleted_at IS NULL),
                e.languages,
                ARRAY['en','hi']::text[]
              ) AS languages,
              ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
              ts.validity_days AS "validityDays", ts.validity_label AS "validityLabel",
              ts.default_total_marks AS "defaultTotalMarks",
              ts.default_negative_marks AS "defaultNegativeMarks",
              CASE WHEN ts.original_price_paise > ts.discount_price_paise AND ts.original_price_paise > 0
                THEN round(((ts.original_price_paise - ts.discount_price_paise)::numeric / ts.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              e.id AS "examId", e.name AS "examName", e.slug AS "examSlug",
              b.code AS "branchCode", b.name AS "branchName"
       FROM test_series ts
       LEFT JOIN exams e ON e.id = ts.exam_id
       LEFT JOIN exam_branches b ON b.id = ts.branch_id
       WHERE ts.id = $1 AND ts.is_published = true AND ts.deleted_at IS NULL`,
      [id],
    );
    if (!series) throw new NotFoundException('Test series not found');

    const tests = await this.db.query(
      `SELECT t.id, t.title, t.duration_min AS "durationMin",
              t.marks_per_question AS "marksPerQuestion", t.negative_marks AS "negativeMarks",
              LOWER(COALESCE(t.access_type, 'free')) AS "accessType",
              COALESCE(t.test_type, 'full_mock') AS "testType",
              t.paper_stage AS "paperStage", t.languages,
              (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount",
              COALESCE(t.total_marks, (SELECT coalesce(sum(COALESCE(q.marks, t.marks_per_question)), 0)::numeric FROM questions q WHERE q.test_id = t.id)) AS "totalMarks"
       FROM tests t
       WHERE t.series_id = $1 AND t.is_published = true AND t.deleted_at IS NULL
       ORDER BY t.created_at ASC`,
      [id],
    );

    const mappedTests = tests.map((t: any) => ({
      ...t,
      durationMin: Number(t.durationMin || 0),
      marksPerQuestion: Number(t.marksPerQuestion || 0),
      negativeMarks: Number(t.negativeMarks || 0),
      questionCount: Number(t.questionCount || 0),
      totalMarks: Number(t.totalMarks || 0) || Number(t.questionCount || 0) * Number(t.marksPerQuestion || 0),
    }));

    return {
      ...series,
      totalTests: mappedTests.length,
      freeTests: mappedTests.filter((t: any) => t.accessType === 'free').length,
      paidTests: mappedTests.filter((t: any) => t.accessType !== 'free').length,
      tests: mappedTests,
    };
  }

  /** Unified guest search across exams, courses, test series, subjects, teachers (public fields ONLY), books & notes. */
  @Get('search')
  async search(@Query('q') raw = '') {
    const q = raw.trim();
    if (q.length < 2) {
      return {
        exams: [],
        courses: [],
        testSeries: [],
        subjects: [],
        teachers: [],
        books: [],
        notes: [],
        currentAffairs: [],
      };
    }
    const like = `%${q}%`;
    const [exams, courses, testSeries, subjects, teachers, books, notes, currentAffairs] =
      await Promise.all([
        this.db.query(
          `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", ec.name AS "categoryName"
           FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
           WHERE e.status = 'active' AND e.deleted_at IS NULL AND (e.name ILIKE $1 OR coalesce(e.short_name,'') ILIKE $1 OR ec.name ILIKE $1)
           LIMIT 12`,
          [like],
        ),
        this.db.query(
          `SELECT c.id, c.title, c.price_paise AS "pricePaise", c.total_lectures AS "totalLectures",
                  e.name AS "examName", b.code AS "branchCode"
           FROM courses c LEFT JOIN exams e ON e.id = c.exam_id LEFT JOIN exam_branches b ON b.id = c.branch_id
           WHERE c.is_published = true AND c.deleted_at IS NULL AND (c.title ILIKE $1 OR coalesce(c.description,'') ILIKE $1)
           LIMIT 12`,
          [like],
        ),
        this.db.query(
          `SELECT ts.id, ts.title, ts.access_type AS "accessType", ts.discount_price_paise AS "discountPricePaise",
                  e.name AS "examName", b.code AS "branchCode",
                  (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published = true AND t.deleted_at IS NULL) AS "totalTests"
           FROM test_series ts LEFT JOIN exams e ON e.id = ts.exam_id LEFT JOIN exam_branches b ON b.id = ts.branch_id
           WHERE ts.is_published = true AND ts.deleted_at IS NULL AND (ts.title ILIKE $1 OR coalesce(ts.description,'') ILIKE $1)
           LIMIT 12`,
          [like],
        ),
        this.db.query(
          `SELECT id, name, code, subject_type AS "subjectType"
           FROM exam_subjects WHERE is_active = true AND deleted_at IS NULL AND (name ILIKE $1 OR coalesce(code,'') ILIKE $1)
           LIMIT 12`,
          [like],
        ),
        // Public teacher fields ONLY — strictly NEVER return email, mobile or password_hash!
        this.db.query(
          `SELECT u.id, u.full_name AS "fullName", tp.bio, tp.qualification
           FROM users u LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
           WHERE u.role = 'teacher' AND u.is_active = true
             AND (u.full_name ILIKE $1 OR coalesce(tp.bio,'') ILIKE $1)
           LIMIT 10`,
          [like],
        ),
        this.db.query(
          `SELECT id, title, author, access_type AS "accessType", price_paise AS "pricePaise"
           FROM books WHERE status = 'published' AND deleted_at IS NULL AND (title ILIKE $1 OR coalesce(author,'') ILIKE $1)
           LIMIT 10`,
          [like],
        ),
        this.db.query(
          `SELECT id, title, note_type AS "noteType", access_type AS "accessType"
           FROM study_notes WHERE status = 'published' AND deleted_at IS NULL AND (title ILIKE $1 OR coalesce(summary,'') ILIKE $1)
           LIMIT 10`,
          [like],
        ),
        this.db.query(
          `SELECT id, title, category, published_on AS "publishedOn"
           FROM current_affairs WHERE status = 'published' AND title ILIKE $1
           LIMIT 10`,
          [like],
        ),
      ]);

    return { exams, courses, testSeries, subjects, teachers, books, notes, currentAffairs };
  }

  /** Public Contact Us Inquiry Form (persisted in contact_inquiries table) */
  @Post('contact')
  async submitContact(@Body() d: any) {
    const fullName = String(d.fullName || '').trim();
    const email = String(d.email || '').trim().toLowerCase();
    const subject = String(d.subject || '').trim();
    const message = String(d.message || '').trim();
    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || message.length < 5) {
      throw new BadRequestException('Please provide valid name, email, subject, and message (min 5 chars).');
    }
    const [row] = await this.db.query(
      `INSERT INTO contact_inquiries (full_name, email, mobile, subject, message, order_ref, status)
       VALUES ($1,$2,$3,$4,$5,$6,'open')
       RETURNING id, status, created_at AS "createdAt"`,
      [fullName, email, d.mobile?.trim() || null, subject, message, d.orderRef?.trim() || null],
    );
    return { ok: true, inquiry: row };
  }

  /** Public Careers Application Form (persisted in career_applications table) */
  @Post('careers/apply')
  async submitCareer(@Body() d: any) {
    const fullName = String(d.fullName || '').trim();
    const email = String(d.email || '').trim().toLowerCase();
    const roleApplied = String(d.roleApplied || '').trim();
    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !roleApplied) {
      throw new BadRequestException('Name, valid email, and target role are required.');
    }
    const [row] = await this.db.query(
      `INSERT INTO career_applications (full_name, email, mobile, role_applied, experience_years, portfolio_url, message, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'new')
       RETURNING id, status, created_at AS "createdAt"`,
      [
        fullName,
        email,
        d.mobile?.trim() || null,
        roleApplied,
        Math.max(0, Number(d.experienceYears || 0)),
        d.portfolioUrl?.trim() || null,
        d.message?.trim() || null,
      ],
    );
    return { ok: true, application: row };
  }
}
