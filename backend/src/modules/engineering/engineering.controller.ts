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
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, OptionalAuthGuard } from '../../common/auth';
import { computeAccessStatus } from '../../common/validity';
import { EntitlementService } from '../../common/entitlement.service';

@Controller('engineering')
export class EngineeringController {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  /** Home payload for Engineering Exam Preparation across Web, Android & iOS (zero hardcoding). */
  @Get('overview')
  @UseGuards(OptionalAuthGuard)
  async overview(@CurrentUser() u?: AuthUser) {
    const [
      exams,
      branches,
      popularCourses,
      recommendedSeries,
      freeMocks,
      recentLectures,
      upcomingLive,
      featuredPackages,
      practiceCount,
    ] = await Promise.all([
      this.db.query(
        `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.pattern,
                ec.name AS "categoryName", ec.slug AS "categorySlug",
                (SELECT coalesce(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name, 'slug', b.slug) ORDER BY ebm.sort_order, b.sort_order), '[]'::json)
                 FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
                 WHERE ebm.exam_id = e.id AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL) AS branches,
                (SELECT count(*)::int FROM courses c WHERE c.exam_id = e.id AND c.is_published AND c.deleted_at IS NULL) AS "coursesCount",
                (SELECT count(*)::int FROM test_series ts WHERE ts.exam_id = e.id AND ts.is_published AND ts.deleted_at IS NULL) AS "testSeriesCount"
         FROM exams e
         JOIN exam_categories ec ON ec.id = e.category_id
         WHERE e.status = 'active' AND e.deleted_at IS NULL
           AND (ec.slug = 'engineering' OR EXISTS (SELECT 1 FROM exam_branch_map ebm WHERE ebm.exam_id = e.id))
         ORDER BY e.sort_order, e.name`,
      ),
      this.db.query(
        `SELECT id, code, name, slug, description, icon, sort_order AS "sortOrder"
         FROM exam_branches WHERE is_active = true AND deleted_at IS NULL ORDER BY sort_order, name`,
      ),
      this.db.query(
        `SELECT c.id, c.title, c.description, c.thumbnail_url AS "thumbnailUrl",
                c.course_type AS "courseType", c.stage_label AS "stageLabel",
                c.original_price_paise AS "originalPricePaise", c.price_paise AS "pricePaise",
                c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
                c.rating_avg AS "ratingAvg", c.rating_count AS "ratingCount",
                c.validity_days AS "validityDays", c.validity_label AS "validityLabel",
                CASE WHEN c.original_price_paise > c.price_paise AND c.original_price_paise > 0
                  THEN round(((c.original_price_paise - c.price_paise)::numeric / c.original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent",
                e.name AS "examName", e.short_name AS "examShort", e.slug AS "examSlug",
                b.code AS "branchCode", b.name AS "branchName",
                s.name AS "subjectName", t.full_name AS "teacherName"
         FROM courses c
         LEFT JOIN exams e ON e.id = c.exam_id
         LEFT JOIN exam_branches b ON b.id = c.branch_id
         LEFT JOIN exam_subjects s ON s.id = c.subject_id
         LEFT JOIN users t ON t.id = c.teacher_id
         WHERE c.is_published = true AND c.deleted_at IS NULL
         ORDER BY c.is_popular DESC, c.created_at DESC
         LIMIT 12`,
      ),
      this.db.query(
        `SELECT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
                ts.series_type AS "seriesType", ts.stage_label AS "stageLabel",
                ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
                ts.thumbnail_url AS "thumbnailUrl",
                ts.validity_days AS "validityDays", ts.validity_label AS "validityLabel",
                CASE WHEN ts.original_price_paise > ts.discount_price_paise AND ts.original_price_paise > 0
                  THEN round(((ts.original_price_paise - ts.discount_price_paise)::numeric / ts.original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent",
                e.name AS "examName", e.short_name AS "examShort", b.code AS "branchCode", b.name AS "branchName",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published AND t.deleted_at IS NULL) AS "testsCount"
         FROM test_series ts
         LEFT JOIN exams e ON e.id = ts.exam_id
         LEFT JOIN exam_branches b ON b.id = ts.branch_id
         WHERE ts.is_published = true AND ts.deleted_at IS NULL
         ORDER BY ts.is_featured DESC, ts.created_at DESC
         LIMIT 14`,
      ),
      this.db.query(
        `SELECT t.id, t.title, t.duration_min AS "durationMin", t.marks_per_question AS "marksPerQuestion",
                t.negative_marks AS "negativeMarks", t.paper_stage AS "paperStage",
                ts.title AS "seriesTitle", e.short_name AS "examShort", b.code AS "branchCode",
                (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount"
         FROM tests t
         JOIN test_series ts ON ts.id = t.series_id
         LEFT JOIN exams e ON e.id = COALESCE(t.exam_id, ts.exam_id)
         LEFT JOIN exam_branches b ON b.id = COALESCE(t.branch_id, ts.branch_id)
         WHERE t.is_published = true AND t.deleted_at IS NULL AND t.access_type = 'free'
           AND (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) > 0
         ORDER BY t.created_at DESC
         LIMIT 8`,
      ),
      this.db.query(
        `SELECT l.id, l.title, l.course_id AS "courseId", l.access_type AS "accessType",
                c.title AS "courseTitle", e.short_name AS "examShort", b.code AS "branchCode",
                v.duration_sec AS "durationSec", l.created_at AS "createdAt"
         FROM course_lectures l
         JOIN courses c ON c.id = l.course_id
         LEFT JOIN video_assets v ON v.id = l.video_asset_id AND v.deleted_at IS NULL
         LEFT JOIN exams e ON e.id = c.exam_id
         LEFT JOIN exam_branches b ON b.id = c.branch_id
         WHERE l.status = 'published' AND l.deleted_at IS NULL AND c.deleted_at IS NULL
         ORDER BY l.created_at DESC
         LIMIT 8`,
      ),
      this.db.query(
        `SELECT lc.id, lc.title, lc.starts_at AS "startsAt", lc.ends_at AS "endsAt",
                u.full_name AS "teacherName", b.name AS "batchName"
         FROM live_classes lc
         JOIN batches b ON b.id = lc.batch_id
         JOIN users u ON u.id = lc.teacher_id
         WHERE lc.starts_at >= now() - interval '2 hours'
         ORDER BY lc.starts_at ASC
         LIMIT 6`,
      ),
      this.db.query(
        `SELECT p.id, p.slug, p.name, p.description, p.package_type AS "packageType",
                p.thumbnail_url AS "thumbnailUrl",
                p.validity_days AS "validityDays", p.validity_label AS "validityLabel",
                p.original_price_paise AS "originalPricePaise",
                p.price_paise AS "pricePaise",
                CASE WHEN p.original_price_paise > p.price_paise AND p.original_price_paise > 0
                  THEN round(((p.original_price_paise - p.price_paise)::numeric / p.original_price_paise::numeric) * 100)::int
                  ELSE 0 END AS "discountPercent",
                e.short_name AS "examShort", b.code AS "branchCode",
                (SELECT count(*)::int FROM course_package_items pi WHERE pi.package_id = p.id) AS "itemsCount"
         FROM course_packages p
         LEFT JOIN exams e ON e.id = p.exam_id
         LEFT JOIN exam_branches b ON b.id = p.branch_id
         WHERE p.status = 'active' AND p.deleted_at IS NULL
         ORDER BY p.is_featured DESC, p.sort_order ASC
         LIMIT 8`,
      ),
      this.db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM question_bank WHERE status = 'published' AND deleted_at IS NULL`,
      ),
    ]);

    return {
      exams,
      branches,
      popularCourses,
      recommendedTestSeries: recommendedSeries,
      freeMocks,
      recentLectures,
      upcomingLiveClasses: upcomingLive,
      packages: featuredPackages,
      practiceQuestionsCount: practiceCount[0]?.n ?? 0,
      authenticated: Boolean(u),
    };
  }

  @Get('exams')
  listExams(@Query('categorySlug') categorySlug?: string) {
    return this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.pattern,
              ec.name AS "categoryName", ec.slug AS "categorySlug",
              (SELECT coalesce(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name, 'slug', b.slug) ORDER BY ebm.sort_order, b.sort_order), '[]'::json)
               FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
               WHERE ebm.exam_id = e.id AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL) AS branches
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.status = 'active' AND e.deleted_at IS NULL
         AND ($1::text IS NULL OR ec.slug = $1)
       ORDER BY e.sort_order, e.name`,
      [categorySlug || null],
    );
  }

  @Get('exams/:slug')
  async examDetail(@Param('slug') slug: string) {
    const [exam] = await this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.pattern,
              ec.name AS "categoryName", ec.slug AS "categorySlug"
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.slug = $1 AND e.deleted_at IS NULL`,
      [slug],
    );
    if (!exam) throw new NotFoundException('Exam not found');

    const [branches, courses, testSeries, packages, syllabus] = await Promise.all([
      this.db.query(
        `SELECT b.id, b.code, b.name, b.slug, b.description
         FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
         WHERE ebm.exam_id = $1 AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL
         ORDER BY ebm.sort_order, b.sort_order`,
        [exam.id],
      ),
      this.db.query(
        `SELECT c.id, c.title, c.course_type AS "courseType", c.stage_label AS "stageLabel",
                c.original_price_paise AS "originalPricePaise", c.price_paise AS "pricePaise",
                c.total_lectures AS "totalLectures", c.rating_avg AS "ratingAvg",
                b.code AS "branchCode", b.name AS "branchName", s.name AS "subjectName"
         FROM courses c
         LEFT JOIN exam_branches b ON b.id = c.branch_id
         LEFT JOIN exam_subjects s ON s.id = c.subject_id
         WHERE c.exam_id = $1 AND c.is_published AND c.deleted_at IS NULL
         ORDER BY c.is_popular DESC, c.created_at DESC`,
        [exam.id],
      ),
      this.db.query(
        `SELECT ts.id, ts.title, ts.series_type AS "seriesType", ts.stage_label AS "stageLabel",
                ts.access_type AS "accessType", ts.original_price_paise AS "originalPricePaise",
                ts.discount_price_paise AS "discountPricePaise",
                b.code AS "branchCode", b.name AS "branchName",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published AND t.deleted_at IS NULL) AS "testsCount"
         FROM test_series ts
         LEFT JOIN exam_branches b ON b.id = ts.branch_id
         WHERE ts.exam_id = $1 AND ts.is_published AND ts.deleted_at IS NULL
         ORDER BY ts.is_featured DESC, ts.title ASC`,
        [exam.id],
      ),
      this.db.query(
        `SELECT id, slug, name, description, package_type AS "packageType", validity_days AS "validityDays",
                original_price_paise AS "originalPricePaise", price_paise AS "pricePaise", branch_id AS "branchId"
         FROM course_packages WHERE exam_id = $1 AND status = 'active' AND deleted_at IS NULL
         ORDER BY sort_order, created_at DESC`,
        [exam.id],
      ),
      this.db.query(
        `SELECT sm.id, sm.branch_id AS "branchId", b.code AS "branchCode", sm.category_type AS "categoryType",
                sm.stage_label AS "stageLabel", sm.sort_order AS "sortOrder",
                s.id AS "subjectId", s.name AS "subjectName", s.code AS "subjectCode", s.subject_type AS "subjectType"
         FROM syllabus_mappings sm
         JOIN exam_subjects s ON s.id = sm.subject_id
         LEFT JOIN exam_branches b ON b.id = sm.branch_id
         WHERE sm.exam_id = $1 AND sm.is_active AND s.is_active AND s.deleted_at IS NULL
         ORDER BY sm.category_type, sm.sort_order, s.sort_order, s.name`,
        [exam.id],
      ),
    ]);

    return { exam, branches, syllabus, courses, testSeries, packages };
  }

  @Get('branches')
  listBranches() {
    return this.db.query(
      `SELECT id, code, name, slug, description, icon, sort_order AS "sortOrder"
       FROM exam_branches WHERE is_active = true AND deleted_at IS NULL ORDER BY sort_order, name`,
    );
  }

  /**
   * Returns ONLY the subjects mapped to the selected exam + branch (plus common/non-tech for that exam),
   * along with Chapter -> Topic tree nodes.
   */
  @Get('syllabus')
  async getSyllabus(
    @Query('examId') examId?: string,
    @Query('branchId') branchId?: string,
    @Query('subjectType') subjectType?: string,
  ) {
    const rows = await this.db.query(
      `SELECT DISTINCT sm.subject_id AS "subjectId", s.name, s.code, s.subject_type AS "subjectType",
              sm.category_type AS "categoryType", sm.stage_label AS "stageLabel",
              sm.branch_id AS "branchId", b.code AS "branchCode", sm.sort_order AS "sortOrder"
       FROM syllabus_mappings sm
       JOIN exam_subjects s ON s.id = sm.subject_id
       LEFT JOIN exam_branches b ON b.id = sm.branch_id
       WHERE sm.is_active AND s.is_active AND s.deleted_at IS NULL
         AND ($1::uuid IS NULL OR sm.exam_id = $1)
         AND ($2::uuid IS NULL OR sm.branch_id IS NULL OR sm.branch_id = $2)
         AND ($3::text IS NULL OR sm.category_type = $3 OR s.subject_type = $3)
       ORDER BY sm.sort_order, s.name`,
      [examId || null, branchId || null, subjectType || null],
    );

    const subjectIds = rows.map((r) => r.subjectId);
    let nodes: any[] = [];
    if (subjectIds.length) {
      nodes = await this.db.query(
        `SELECT id, subject_id AS "subjectId", parent_id AS "parentId", name, node_type AS "nodeType", sort_order AS "sortOrder"
         FROM topic_nodes WHERE subject_id = ANY($1::uuid[]) AND is_active AND deleted_at IS NULL
         ORDER BY sort_order, name`,
        [subjectIds],
      );
    }

    const bySubject = new Map<string, any[]>();
    const children = new Map<string, any[]>();
    for (const n of nodes) {
      if (n.parentId) {
        const arr = children.get(n.parentId) || [];
        arr.push(n);
        children.set(n.parentId, arr);
      } else {
        const arr = bySubject.get(n.subjectId) || [];
        arr.push(n);
        bySubject.set(n.subjectId, arr);
      }
    }

    return rows.map((r) => ({
      ...r,
      chapters: (bySubject.get(r.subjectId) || []).map((ch) => ({
        ...ch,
        topics: children.get(ch.id) || [],
      })),
    }));
  }

  @Get('courses')
  listCourses(
    @Query('examId') examId?: string,
    @Query('branchId') branchId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('courseType') courseType?: string,
    @Query('q') q?: string,
  ) {
    return this.db.query(
      `SELECT c.id, c.title, c.description, c.thumbnail_url AS "thumbnailUrl",
              c.course_type AS "courseType", c.stage_label AS "stageLabel",
              c.original_price_paise AS "originalPricePaise", c.price_paise AS "pricePaise",
              c.validity_days AS "validityDays", c.validity_label AS "validityLabel",
              CASE WHEN c.original_price_paise > c.price_paise AND c.original_price_paise > 0
                THEN round(((c.original_price_paise - c.price_paise)::numeric / c.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              c.access_type AS "accessType",
              c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
              c.rating_avg AS "ratingAvg", c.rating_count AS "ratingCount",
              e.id AS "examId", e.name AS "examName", e.short_name AS "examShort",
              b.id AS "branchId", b.code AS "branchCode", b.name AS "branchName",
              s.id AS "subjectId", s.name AS "subjectName",
              t.full_name AS "teacherName"
       FROM courses c
       LEFT JOIN exams e ON e.id = c.exam_id
       LEFT JOIN exam_branches b ON b.id = c.branch_id
       LEFT JOIN exam_subjects s ON s.id = c.subject_id
       LEFT JOIN users t ON t.id = c.teacher_id
       WHERE c.is_published = true AND c.deleted_at IS NULL
         AND ($1::uuid IS NULL OR c.exam_id = $1)
         AND ($2::uuid IS NULL OR c.branch_id = $2)
         AND ($3::uuid IS NULL OR c.subject_id = $3)
         AND ($4::text IS NULL OR c.course_type = $4)
         AND ($5::text IS NULL OR c.title ILIKE '%' || $5 || '%')
       ORDER BY c.is_popular DESC, c.created_at DESC`,
      [examId || null, branchId || null, subjectId || null, courseType || null, q || null],
    );
  }

  @Get('courses/:id')
  @UseGuards(OptionalAuthGuard)
  async courseDetail(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u?: AuthUser) {
    const [course] = await this.db.query(
      `SELECT c.id, c.title, c.description, c.thumbnail_url AS "thumbnailUrl",
              c.course_type AS "courseType", c.stage_label AS "stageLabel",
              c.original_price_paise AS "originalPricePaise", c.price_paise AS "pricePaise",
              c.validity_days AS "validityDays", c.validity_label AS "validityLabel",
              CASE WHEN c.original_price_paise > c.price_paise AND c.original_price_paise > 0
                THEN round(((c.original_price_paise - c.price_paise)::numeric / c.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              c.access_type AS "accessType",
              c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
              c.rating_avg AS "ratingAvg", c.rating_count AS "ratingCount",
              e.name AS "examName", e.slug AS "examSlug", e.short_name AS "examShort",
              b.name AS "branchName", b.code AS "branchCode",
              s.name AS "subjectName",
              t.full_name AS "teacherName", tp.bio AS "teacherBio", tp.qualification AS "teacherQualification"
       FROM courses c
       LEFT JOIN exams e ON e.id = c.exam_id
       LEFT JOIN exam_branches b ON b.id = c.branch_id
       LEFT JOIN exam_subjects s ON s.id = c.subject_id
       LEFT JOIN users t ON t.id = c.teacher_id
       LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_id
       WHERE c.id = $1 AND c.deleted_at IS NULL`,
      [id],
    );
    if (!course) throw new NotFoundException('Course not found');

    let unlocked = course.accessType === 'free' || Number(course.pricePaise) === 0;
    if (u && !unlocked) {
      if (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher') {
        unlocked = true;
      } else if (await this.entitlements.hasEntitlement(u.id, 'coaching.premium')) {
        unlocked = true;
      } else {
        const direct = await this.db.query(
          `SELECT 1 FROM course_enrollments WHERE user_id = $1 AND course_id = $2 AND enrollment_status = 'active'
           AND (access_expiry_date IS NULL OR access_expiry_date > now())`,
          [u.id, id],
        );
        const viaPkg = await this.db.query(
          `SELECT 1 FROM package_enrollments pe
           JOIN course_package_items pi ON pi.package_id = pe.package_id
           WHERE pe.user_id = $1 AND pe.status = 'active' AND pe.expires_at > now()
             AND pi.item_type = 'course' AND pi.item_id = $2`,
          [u.id, id],
        );
        unlocked = direct.length > 0 || viaPkg.length > 0;
      }
    }

    const [sections, lectures, reviews, packages] = await Promise.all([
      this.db.query(
        `SELECT cs.id, cs.title, cs.description, cs.sort_order AS "sortOrder",
                s.name AS "subjectName", ch.name AS "chapterName"
         FROM course_sections cs
         LEFT JOIN exam_subjects s ON s.id = cs.subject_id
         LEFT JOIN topic_nodes ch ON ch.id = cs.chapter_id
         WHERE cs.course_id = $1 AND cs.deleted_at IS NULL ORDER BY cs.sort_order, cs.created_at`,
        [id],
      ),
      this.db.query(
        `SELECT l.id, l.section_id AS "sectionId", l.title, l.description,
                l.access_type AS "accessType", l.allow_download AS "allowDownload",
                l.attachment_pdf_url AS "attachmentPdfUrl", l.notes_url AS "notesUrl",
                l.practice_test_id AS "practiceTestId", l.sort_order AS "sortOrder",
                v.duration_sec AS "durationSec",
                wh.position_sec AS "positionSec", wh.watched_percent AS "watchedPercent", wh.completed
         FROM course_lectures l
         LEFT JOIN video_assets v ON v.id = l.video_asset_id AND v.deleted_at IS NULL
         LEFT JOIN video_watch_history wh ON wh.lecture_id = l.id AND wh.user_id = $2
         WHERE l.course_id = $1 AND l.status = 'published' AND l.deleted_at IS NULL
         ORDER BY l.sort_order, l.created_at`,
        [id, u?.id || '00000000-0000-0000-0000-000000000000'],
      ),
      this.db.query(
        `SELECT cr.id, cr.rating, cr.review, cr.created_at AS "createdAt", u.full_name AS "studentName"
         FROM course_reviews cr JOIN users u ON u.id = cr.user_id
         WHERE cr.course_id = $1 AND cr.status = 'published'
         ORDER BY cr.created_at DESC LIMIT 30`,
        [id],
      ),
      this.db.query(
        `SELECT p.id, p.name, p.validity_days AS "validityDays", p.price_paise AS "pricePaise", p.original_price_paise AS "originalPricePaise"
         FROM course_packages p JOIN course_package_items pi ON pi.package_id = p.id
         WHERE pi.item_type = 'course' AND pi.item_id = $1 AND p.status = 'active' AND p.deleted_at IS NULL`,
        [id],
      ),
    ]);

    const secMap = new Map<string, any[]>();
    for (const l of lectures) {
      const arr = secMap.get(l.sectionId) || [];
      arr.push({ ...l, locked: !(unlocked || l.accessType === 'free') });
      secMap.set(l.sectionId, arr);
    }

    const completedCount = lectures.filter((l) => l.completed).length;

    return {
      course,
      unlocked,
      progress: {
        totalLectures: lectures.length,
        completedLectures: completedCount,
        percent: lectures.length ? Math.round((completedCount / lectures.length) * 100) : 0,
      },
      sections: sections.map((s) => ({ ...s, lectures: secMap.get(s.id) || [] })),
      reviews,
      packages,
    };
  }

  @Post('courses/:id/reviews')
  @UseGuards(AuthGuard)
  async submitReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: { rating: number; review?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const rating = Math.round(Number(d.rating));
    if (rating < 1 || rating > 5) throw new BadRequestException('Rating must be between 1 and 5');
    return this.db.tx(async (c) => {
      await c.query(
        `INSERT INTO course_reviews (course_id, user_id, rating, review)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (course_id, user_id) DO UPDATE SET rating = $3, review = $4, updated_at = now()`,
        [id, u.id, rating, (d.review || '').slice(0, 1000)],
      );
      const { rows: [agg] } = await c.query(
        `SELECT round(avg(rating)::numeric, 2) AS avg_rating, count(*)::int AS cnt FROM course_reviews WHERE course_id = $1 AND status = 'published'`,
        [id],
      );
      await c.query(`UPDATE courses SET rating_avg = $2, rating_count = $3 WHERE id = $1`, [id, agg.avg_rating || 0, agg.cnt || 0]);
      return { ok: true, ratingAvg: Number(agg.avg_rating || 0), ratingCount: Number(agg.cnt || 0) };
    });
  }

  @Get('test-series')
  listTestSeries(
    @Query('examId') examId?: string,
    @Query('branchId') branchId?: string,
    @Query('seriesType') seriesType?: string,
    @Query('q') q?: string,
  ) {
    return this.db.query(
      `SELECT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
              ts.series_type AS "seriesType", ts.stage_label AS "stageLabel",
              ts.thumbnail_url AS "thumbnailUrl",
              ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
              ts.validity_days AS "validityDays", ts.validity_label AS "validityLabel",
              CASE WHEN ts.original_price_paise > ts.discount_price_paise AND ts.original_price_paise > 0
                THEN round(((ts.original_price_paise - ts.discount_price_paise)::numeric / ts.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              e.id AS "examId", e.name AS "examName", e.short_name AS "examShort",
              b.id AS "branchId", b.code AS "branchCode", b.name AS "branchName",
              (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published AND t.deleted_at IS NULL) AS "testsCount"
       FROM test_series ts
       LEFT JOIN exams e ON e.id = ts.exam_id
       LEFT JOIN exam_branches b ON b.id = ts.branch_id
       WHERE ts.is_published = true AND ts.deleted_at IS NULL
         AND ($1::uuid IS NULL OR ts.exam_id = $1)
         AND ($2::uuid IS NULL OR ts.branch_id = $2)
         AND ($3::text IS NULL OR ts.series_type = $3)
         AND ($4::text IS NULL OR ts.title ILIKE '%' || $4 || '%')
       ORDER BY ts.is_featured DESC, ts.created_at DESC`,
      [examId || null, branchId || null, seriesType || null, q || null],
    );
  }

  /** Live published tests across all published test series (custom admin tests shown first). */
  @Get('tests')
  async listPublishedTests(
    @Query('examId') examId?: string,
    @Query('access') access?: string,
    @Query('q') q?: string,
    @Query('hideDemo') hideDemo?: string,
    @Query('limit') limit?: string,
  ) {
    const cap = Math.min(Math.max(Number(limit) || 200, 1), 500);
    const accessFilter = access && access.toUpperCase() !== 'ALL' ? access.toUpperCase() : null;
    const hideDemoBool = hideDemo === 'true' || hideDemo === '1';
    const rows = await this.db.query(
      `SELECT t.id, t.title, t.duration_min AS "durationMin",
              t.marks_per_question AS "marksPerQuestion", t.negative_marks AS "negativeMarks",
              UPPER(COALESCE(t.access_type, ts.access_type, 'FREE')) AS "accessType",
              t.paper_stage AS "paperStage",
              ts.id AS "seriesId", ts.title AS "seriesTitle",
              e.id AS "examId", e.name AS "examName", e.short_name AS "examShort",
              ec.name AS "categoryName",
              b.code AS "branchCode", b.name AS "branchName",
              (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount",
              (SELECT coalesce(sum(COALESCE(q.marks, t.marks_per_question)), 0)::numeric FROM questions q WHERE q.test_id = t.id) AS "totalMarks"
       FROM tests t
       JOIN test_series ts ON ts.id = t.series_id
       LEFT JOIN exams e ON e.id = COALESCE(t.exam_id, ts.exam_id)
       LEFT JOIN exam_categories ec ON ec.id = e.category_id
       LEFT JOIN exam_branches b ON b.id = COALESCE(t.branch_id, ts.branch_id)
       WHERE t.is_published = true AND t.deleted_at IS NULL
         AND ts.is_published = true AND ts.deleted_at IS NULL
         AND ($1::uuid IS NULL OR COALESCE(t.exam_id, ts.exam_id) = $1::uuid)
         AND ($2::text IS NULL OR UPPER(COALESCE(t.access_type, ts.access_type, 'FREE')) = $2)
         AND ($3::text IS NULL OR t.title ILIKE '%' || $3 || '%' OR ts.title ILIKE '%' || $3 || '%' OR COALESCE(e.name, '') ILIKE '%' || $3 || '%' OR COALESCE(b.code, '') ILIKE '%' || $3 || '%')
         AND ($4::boolean = false OR ts.title NOT ILIKE '[DEMO]%')
       ORDER BY (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, t.created_at DESC
       LIMIT $5`,
      [examId || null, accessFilter, q?.trim() || null, hideDemoBool, cap],
    );
    return rows.map((r: any) => ({
      ...r,
      durationMin: Number(r.durationMin || 0),
      marksPerQuestion: Number(r.marksPerQuestion || 0),
      negativeMarks: Number(r.negativeMarks || 0),
      questionCount: Number(r.questionCount || 0),
      totalMarks: Number(r.totalMarks || 0) || Number(r.questionCount || 0) * Number(r.marksPerQuestion || 0),
    }));
  }

  @Get('packages')
  async listPackages(@Query('examId') examId?: string, @Query('branchId') branchId?: string) {
    const pkgs = await this.db.query(
      `SELECT p.id, p.slug, p.name, p.description, p.package_type AS "packageType",
              p.validity_days AS "validityDays", p.original_price_paise AS "originalPricePaise",
              p.price_paise AS "pricePaise", p.is_featured AS "isFeatured",
              e.name AS "examName", e.short_name AS "examShort",
              b.code AS "branchCode", b.name AS "branchName"
       FROM course_packages p
       LEFT JOIN exams e ON e.id = p.exam_id
       LEFT JOIN exam_branches b ON b.id = p.branch_id
       WHERE p.status = 'active' AND p.deleted_at IS NULL
         AND ($1::uuid IS NULL OR p.exam_id = $1)
         AND ($2::uuid IS NULL OR p.branch_id = $2)
       ORDER BY p.is_featured DESC, p.sort_order ASC, p.created_at DESC`,
      [examId || null, branchId || null],
    );
    const ids = pkgs.map((p) => p.id);
    if (!ids.length) return [];
    const items = await this.db.query(
      `SELECT pi.package_id AS "packageId", pi.item_type AS "itemType", pi.item_id AS "itemId",
              COALESCE(c.title, ts.title) AS title
       FROM course_package_items pi
       LEFT JOIN courses c ON pi.item_type = 'course' AND c.id = pi.item_id
       LEFT JOIN test_series ts ON pi.item_type = 'test_series' AND ts.id = pi.item_id
       WHERE pi.package_id = ANY($1::uuid[])`,
      [ids],
    );
    const map = new Map<string, any[]>();
    for (const it of items) {
      const arr = map.get(it.packageId) || [];
      arr.push(it);
      map.set(it.packageId, arr);
    }
    return pkgs.map((p) => ({ ...p, items: map.get(p.id) || [] }));
  }

  @Post('packages/:id/orders')
  @UseGuards(AuthGuard)
  async createPackageOrder(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [pkg] = await this.db.query(
      `SELECT * FROM course_packages WHERE id = $1 AND status = 'active' AND deleted_at IS NULL`,
      [id],
    );
    if (!pkg) throw new NotFoundException('Package not found');
    const configured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    if (!configured) {
      throw new ServiceUnavailableException(
        'Payment gateway credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured yet. Real payment activation cannot run without them.',
      );
    }
    const [order] = await this.db.query(
      `INSERT INTO package_orders (user_id, package_id, original_amount_paise, discount_amount_paise, final_amount_paise, status)
       VALUES ($1,$2,$3,$4,$5,'created') RETURNING id, final_amount_paise AS "finalAmountPaise", status`,
      [u.id, id, pkg.original_price_paise, Math.max(0, Number(pkg.original_price_paise) - Number(pkg.price_paise)), pkg.price_paise],
    );
    return { orderId: order.id, packageName: pkg.name, finalAmountPaise: order.finalAmountPaise, status: order.status };
  }

  @Get('my-learning')
  @UseGuards(AuthGuard)
  async myLearning(@CurrentUser() u: AuthUser) {
    const [courses, packages, series, continueWatching] = await Promise.all([
      this.db.query(
        `SELECT c.id, c.title, c.thumbnail_url AS "thumbnailUrl", c.total_lectures AS "totalLectures",
                c.validity_days AS "validityDays",
                e.short_name AS "examShort", b.code AS "branchCode",
                ce.enrolled_at AS "purchasedAt", ce.access_start_date AS "activatedAt",
                ce.access_expiry_date AS "expiresAt", ce.enrollment_status AS status,
                (SELECT count(*)::int FROM video_watch_history wh JOIN course_lectures l ON l.id = wh.lecture_id
                 WHERE wh.user_id = $1 AND l.course_id = c.id AND wh.completed) AS "completedLectures"
         FROM course_enrollments ce
         JOIN courses c ON c.id = ce.course_id
         LEFT JOIN exams e ON e.id = c.exam_id
         LEFT JOIN exam_branches b ON b.id = c.branch_id
         WHERE ce.user_id = $1 ORDER BY ce.enrolled_at DESC`,
        [u.id],
      ),
      this.db.query(
        `SELECT p.id, p.name, p.validity_days AS "validityDays", pe.status,
                pe.created_at AS "purchasedAt", pe.starts_at AS "activatedAt", pe.starts_at AS "startsAt", pe.expires_at AS "expiresAt"
         FROM package_enrollments pe JOIN course_packages p ON p.id = pe.package_id
         WHERE pe.user_id = $1 ORDER BY pe.expires_at DESC`,
        [u.id],
      ),
      this.db.query(
        `SELECT ts.id, ts.title, ts.validity_days AS "validityDays",
                tse.enrollment_status AS status,
                tse.access_start_date AS "purchasedAt", tse.access_start_date AS "activatedAt",
                tse.access_expiry_date AS "expiresAt"
         FROM test_series_enrollments tse JOIN test_series ts ON ts.id = tse.test_series_id
         WHERE tse.student_id = $1 ORDER BY tse.access_start_date DESC`,
        [u.id],
      ),
      this.db.query(
        `SELECT wh.lecture_id AS "lectureId", l.title AS "lectureTitle", l.course_id AS "courseId",
                c.title AS "courseTitle", wh.position_sec AS "positionSec", wh.duration_sec AS "durationSec",
                wh.watched_percent AS "watchedPercent", wh.completed, wh.last_watched_at AS "lastWatchedAt"
         FROM video_watch_history wh
         JOIN course_lectures l ON l.id = wh.lecture_id
         JOIN courses c ON c.id = l.course_id
         WHERE wh.user_id = $1 ORDER BY wh.last_watched_at DESC LIMIT 12`,
        [u.id],
      ),
    ]);
    const enrich = (r: any) => ({
      ...r,
      ...computeAccessStatus(r.expiresAt, r.status),
    });
    return {
      courses: courses.map(enrich),
      packages: packages.map(enrich),
      testSeries: series.map(enrich),
      continueWatching,
    };
  }

  @Get('my-purchases')
  @UseGuards(AuthGuard)
  async myPurchases(@CurrentUser() u: AuthUser) {
    const [courseOrders, testSeriesOrders, packageOrders, passOrders] = await Promise.all([
      this.db.query(
        `SELECT o.id, 'course' AS type, c.title AS name, o.amount_paise AS "amountPaise", o.status, o.created_at AS "createdAt"
         FROM orders o JOIN courses c ON c.id = o.course_id WHERE o.user_id = $1 ORDER BY o.created_at DESC LIMIT 50`,
        [u.id],
      ),
      this.db.query(
        `SELECT o.id, 'test_series' AS type, ts.title AS name, o.final_amount_paise AS "amountPaise", o.payment_status AS status, o.created_at AS "createdAt"
         FROM test_series_orders o JOIN test_series ts ON ts.id = o.test_series_id WHERE o.student_id = $1 ORDER BY o.created_at DESC LIMIT 50`,
        [u.id],
      ),
      this.db.query(
        `SELECT o.id, 'package' AS type, p.name, o.final_amount_paise AS "amountPaise", o.status, o.created_at AS "createdAt"
         FROM package_orders o JOIN course_packages p ON p.id = o.package_id WHERE o.user_id = $1 ORDER BY o.created_at DESC LIMIT 50`,
        [u.id],
      ),
      this.db.query(
        `SELECT o.id, 'pass' AS type, pl.name, o.total_paise AS "amountPaise", o.status, o.created_at AS "createdAt"
         FROM pass_orders o JOIN plan_versions pv ON pv.id = o.plan_version_id JOIN plans pl ON pl.id = pv.plan_id
         WHERE o.user_id = $1 ORDER BY o.created_at DESC LIMIT 50`,
        [u.id],
      ),
    ]);
    return { orders: [...passOrders, ...packageOrders, ...courseOrders, ...testSeriesOrders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) };
  }

  @Get('downloads')
  @UseGuards(AuthGuard)
  async downloads(@CurrentUser() u: AuthUser) {
    const [saved, freeNotes, freeBooks] = await Promise.all([
      this.db.query(
        `SELECT id, resource_type AS "resourceType", resource_id AS "resourceId", title, url, created_at AS "createdAt"
         FROM student_downloads WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [u.id],
      ),
      this.db.query(
        `SELECT id, 'pdf_note' AS "resourceType", title, pdf_url AS url, note_type AS meta
         FROM study_notes WHERE status = 'published' AND deleted_at IS NULL AND access_type = 'free' AND pdf_url IS NOT NULL LIMIT 30`,
      ),
      this.db.query(
        `SELECT id, 'book' AS "resourceType", title, pdf_url AS url, author AS meta
         FROM books WHERE status = 'published' AND deleted_at IS NULL AND access_type = 'free' AND allow_download = true AND pdf_url IS NOT NULL LIMIT 30`,
      ),
    ]);
    return { saved, availableResources: [...freeNotes, ...freeBooks] };
  }

  @Post('downloads')
  @UseGuards(AuthGuard)
  async saveDownload(
    @Body() d: { resourceType: string; resourceId?: string; title: string; url: string },
    @CurrentUser() u: AuthUser,
  ) {
    if (!d.title || !d.url) throw new BadRequestException('title and url are required');
    if (!/^https?:\/\//i.test(d.url)) throw new ForbiddenException('Only HTTPS/HTTP resource URLs are allowed');
    const [row] = await this.db.query(
      `INSERT INTO student_downloads (user_id, resource_type, resource_id, title, url)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, title, url, resource_type AS "resourceType", created_at AS "createdAt"`,
      [u.id, d.resourceType || 'pdf_note', d.resourceId || null, d.title.slice(0, 200), d.url],
    );
    return row;
  }
}
