import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser } from '../../common/auth';

@Controller('exam-selection')
export class ExamSelectionController {
  constructor(private db: DbService) {}

  @Get('categories')
  listCategories() {
    return this.db.query(
      `SELECT ec.id, ec.name, ec.slug, ec.description, ec.icon, ec.banner_url AS "bannerUrl", ec.sort_order AS "sortOrder",
              (SELECT count(*)::int FROM exams e WHERE e.category_id = ec.id AND e.status = 'active' AND e.deleted_at IS NULL) AS "examsCount"
       FROM exam_categories ec
       WHERE ec.is_active = true AND ec.deleted_at IS NULL
       ORDER BY ec.sort_order ASC, ec.name ASC`,
    );
  }

  @Get('exams')
  listExams(@Query('categoryId') categoryId?: string, @Query('q') q?: string) {
    return this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.logo_url AS "logoUrl",
              e.banner_url AS "bannerUrl", e.requires_branch AS "requiresBranch", e.is_popular AS "isPopular",
              e.category_id AS "categoryId", ec.name AS "categoryName", ec.slug AS "categorySlug",
              (SELECT coalesce(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name, 'slug', b.slug) ORDER BY ebm.sort_order, b.sort_order), '[]'::json)
               FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
               WHERE ebm.exam_id = e.id AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL) AS branches
       FROM exams e
       JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.status = 'active' AND e.deleted_at IS NULL AND ec.is_active AND ec.deleted_at IS NULL
         AND ($1::uuid IS NULL OR e.category_id = $1)
         AND ($2::text IS NULL OR e.name ILIKE '%' || $2 || '%' OR e.short_name ILIKE '%' || $2 || '%' OR ec.name ILIKE '%' || $2 || '%')
       ORDER BY e.is_popular DESC, ec.sort_order ASC, e.sort_order ASC, e.name ASC`,
      [categoryId || null, q?.trim() || null],
    );
  }

  @Get('exams/:examId/branches')
  examBranches(@Param('examId', ParseUUIDPipe) examId: string) {
    return this.db.query(
      `SELECT b.id, b.code, b.name, b.slug, b.description, b.icon
       FROM exam_branch_map ebm
       JOIN exam_branches b ON b.id = ebm.branch_id
       WHERE ebm.exam_id = $1 AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL
       ORDER BY ebm.sort_order ASC, b.sort_order ASC`,
      [examId],
    );
  }

  @Get('popular')
  popularExams() {
    return this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.requires_branch AS "requiresBranch",
              e.category_id AS "categoryId", ec.name AS "categoryName",
              (SELECT coalesce(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name) ORDER BY ebm.sort_order, b.sort_order), '[]'::json)
               FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
               WHERE ebm.exam_id = e.id AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL) AS branches
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.status = 'active' AND e.deleted_at IS NULL AND e.is_popular = true
       ORDER BY e.sort_order ASC, e.name ASC
       LIMIT 10`,
    );
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async getMySelection(@CurrentUser() u: AuthUser) {
    const [pref] = await this.db.query(
      `SELECT primary_exam_id AS "primaryExamId", primary_branch_id AS "primaryBranchId",
              has_completed_onboarding AS "hasCompletedOnboarding"
       FROM student_exam_preferences WHERE user_id = $1`,
      [u.id],
    );
    const selectedExams = await this.db.query(
      `SELECT sse.id, sse.exam_id AS "examId", e.name AS "examName", e.slug AS "examSlug",
              e.short_name AS "examShort", e.category_id AS "categoryId", ec.name AS "categoryName",
              sse.branch_id AS "branchId", b.code AS "branchCode", b.name AS "branchName",
              sse.is_primary AS "isPrimary", sse.last_selected_at AS "lastSelectedAt"
       FROM student_selected_exams sse
       JOIN exams e ON e.id = sse.exam_id
       JOIN exam_categories ec ON ec.id = e.category_id
       LEFT JOIN exam_branches b ON b.id = sse.branch_id
       WHERE sse.user_id = $1
       ORDER BY sse.is_primary DESC, sse.last_selected_at DESC`,
      [u.id],
    );
    const primary = selectedExams.find((s) => s.isPrimary) || selectedExams[0] || null;
    return {
      hasSelection: Boolean(primary),
      hasCompletedOnboarding: Boolean(pref?.hasCompletedOnboarding && primary),
      primaryExam: primary,
      selectedExams,
      recentlySelected: [...selectedExams].sort(
        (a, b) => new Date(b.lastSelectedAt).getTime() - new Date(a.lastSelectedAt).getTime(),
      ),
    };
  }

  @Post('me/select')
  @UseGuards(AuthGuard)
  async selectExam(
    @CurrentUser() u: AuthUser,
    @Body() d: { examId: string; branchId?: string | null; setAsPrimary?: boolean },
  ) {
    if (!d.examId) throw new BadRequestException('examId is required');
    const [exam] = await this.db.query(
      `SELECT id, name, requires_branch FROM exams WHERE id = $1 AND status = 'active' AND deleted_at IS NULL`,
      [d.examId],
    );
    if (!exam) throw new NotFoundException('Exam not found');

    const branches = await this.db.query(
      `SELECT branch_id FROM exam_branch_map WHERE exam_id = $1 AND is_active = true`,
      [d.examId],
    );
    let branchId: string | null = d.branchId || null;
    if (exam.requires_branch && branches.length > 0) {
      if (!branchId) throw new BadRequestException(`Please select an engineering branch for ${exam.name}`);
      if (!branches.some((b) => b.branch_id === branchId)) {
        throw new BadRequestException('Selected branch is not applicable to this exam');
      }
    } else if (!branches.length) {
      branchId = null;
    }

    const setAsPrimary = d.setAsPrimary !== false;

    await this.db.tx(async (c) => {
      if (setAsPrimary) {
        await c.query(`UPDATE student_selected_exams SET is_primary = false WHERE user_id = $1`, [u.id]);
      }

      const existing = await c.query(
        `SELECT id FROM student_selected_exams
         WHERE user_id = $1 AND exam_id = $2
           AND COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE($3::uuid, '00000000-0000-0000-0000-000000000000'::uuid)`,
        [u.id, d.examId, branchId],
      );

      if (existing.rows.length) {
        await c.query(
          `UPDATE student_selected_exams
           SET is_primary = CASE WHEN $2 THEN true ELSE is_primary END, last_selected_at = now()
           WHERE id = $1`,
          [existing.rows[0].id, setAsPrimary],
        );
      } else {
        await c.query(
          `INSERT INTO student_selected_exams (user_id, exam_id, branch_id, is_primary, last_selected_at)
           VALUES ($1,$2,$3,$4,now())`,
          [u.id, d.examId, branchId, setAsPrimary],
        );
      }

      if (setAsPrimary) {
        await c.query(
          `INSERT INTO student_exam_preferences (user_id, primary_exam_id, primary_branch_id, has_completed_onboarding, updated_at)
           VALUES ($1,$2,$3,true,now())
           ON CONFLICT (user_id) DO UPDATE
             SET primary_exam_id = EXCLUDED.primary_exam_id,
                 primary_branch_id = EXCLUDED.primary_branch_id,
                 has_completed_onboarding = true,
                 updated_at = now()`,
          [u.id, d.examId, branchId],
        );
      }
    });

    return this.getMySelection(u);
  }

  @Put('me/switch')
  @UseGuards(AuthGuard)
  async switchPrimary(@CurrentUser() u: AuthUser, @Body() d: { selectionId: string }) {
    const [row] = await this.db.query(
      `SELECT id, exam_id, branch_id FROM student_selected_exams WHERE id = $1 AND user_id = $2`,
      [d.selectionId, u.id],
    );
    if (!row) throw new NotFoundException('Saved exam selection not found');

    await this.db.tx(async (c) => {
      await c.query(`UPDATE student_selected_exams SET is_primary = false WHERE user_id = $1`, [u.id]);
      await c.query(`UPDATE student_selected_exams SET is_primary = true, last_selected_at = now() WHERE id = $1`, [row.id]);
      await c.query(
        `INSERT INTO student_exam_preferences (user_id, primary_exam_id, primary_branch_id, has_completed_onboarding, updated_at)
         VALUES ($1,$2,$3,true,now())
         ON CONFLICT (user_id) DO UPDATE
           SET primary_exam_id = EXCLUDED.primary_exam_id,
               primary_branch_id = EXCLUDED.primary_branch_id,
               has_completed_onboarding = true,
               updated_at = now()`,
        [u.id, row.exam_id, row.branch_id],
      );
    });

    return this.getMySelection(u);
  }

  @Delete('me/exams/:selectionId')
  @UseGuards(AuthGuard)
  async removeExam(@CurrentUser() u: AuthUser, @Param('selectionId', ParseUUIDPipe) selectionId: string) {
    await this.db.tx(async (c) => {
      const { rows: [removed] } = await c.query(
        `DELETE FROM student_selected_exams WHERE id = $1 AND user_id = $2 RETURNING id, is_primary`,
        [selectionId, u.id],
      );
      if (!removed) throw new NotFoundException('Saved exam selection not found');

      if (removed.is_primary) {
        const { rows: [next] } = await c.query(
          `SELECT id, exam_id, branch_id FROM student_selected_exams WHERE user_id = $1 ORDER BY last_selected_at DESC LIMIT 1`,
          [u.id],
        );
        if (next) {
          await c.query(`UPDATE student_selected_exams SET is_primary = true WHERE id = $1`, [next.id]);
          await c.query(
            `UPDATE student_exam_preferences SET primary_exam_id = $2, primary_branch_id = $3, updated_at = now() WHERE user_id = $1`,
            [u.id, next.exam_id, next.branch_id],
          );
        } else {
          await c.query(
            `UPDATE student_exam_preferences SET primary_exam_id = NULL, primary_branch_id = NULL, has_completed_onboarding = false, updated_at = now() WHERE user_id = $1`,
            [u.id],
          );
        }
      }
    });
    return this.getMySelection(u);
  }

  /**
   * STRICT Personalized Student Dashboard:
   * Returns ONLY courses, test series, mocks, lectures, notes, books, PYPs & syllabus mapped to the active exam + branch!
   */
  @Get('me/dashboard')
  @UseGuards(AuthGuard)
  async personalizedDashboard(
    @CurrentUser() u: AuthUser,
    @Query('examId') qExamId?: string,
    @Query('branchId') qBranchId?: string,
  ) {
    const sel = await this.getMySelection(u);
    const activeExamId = qExamId || sel.primaryExam?.examId || null;
    const activeBranchId = qExamId ? (qBranchId || null) : (sel.primaryExam?.branchId || null);

    if (!activeExamId) {
      return { hasSelection: false, activeSelection: null, selectedExams: sel.selectedExams };
    }

    const [activeExam] = await this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description,
              ec.name AS "categoryName", ec.slug AS "categorySlug",
              b.id AS "branchId", b.code AS "branchCode", b.name AS "branchName"
       FROM exams e
       JOIN exam_categories ec ON ec.id = e.category_id
       LEFT JOIN exam_branches b ON b.id = $2::uuid
       WHERE e.id = $1`,
      [activeExamId, activeBranchId],
    );

    const [courses, testSeries, freeMocks, pypPapers, lectures, notes, books, syllabus, packages] = await Promise.all([
      this.db.query(
        `SELECT DISTINCT c.id, c.title, c.description, c.course_type AS "courseType", c.stage_label AS "stageLabel",
                c.original_price_paise AS "originalPricePaise", c.price_paise AS "pricePaise",
                c.total_lectures AS "totalLectures", c.total_duration_sec AS "totalDurationSec",
                c.rating_avg AS "ratingAvg", c.rating_count AS "ratingCount",
                t.full_name AS "teacherName", b.code AS "branchCode"
         FROM courses c
         LEFT JOIN users t ON t.id = c.teacher_id
         LEFT JOIN exam_branches b ON b.id = c.branch_id
         LEFT JOIN content_exam_mappings m ON m.content_type = 'course' AND m.content_id = c.id
         WHERE c.is_published = true AND c.deleted_at IS NULL
           AND (
             (c.exam_id = $1 AND ($2::uuid IS NULL OR c.branch_id IS NULL OR c.branch_id = $2))
             OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2))
           )
         ORDER BY c.title ASC`,
        [activeExamId, activeBranchId],
      ),
      this.db.query(
        `SELECT DISTINCT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
                ts.series_type AS "seriesType", ts.stage_label AS "stageLabel",
                ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
                b.code AS "branchCode",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published AND t.deleted_at IS NULL) AS "testsCount"
         FROM test_series ts
         LEFT JOIN exam_branches b ON b.id = ts.branch_id
         LEFT JOIN content_exam_mappings m ON m.content_type = 'test_series' AND m.content_id = ts.id
         WHERE ts.is_published = true AND ts.deleted_at IS NULL
           AND (
             (ts.exam_id = $1 AND ($2::uuid IS NULL OR ts.branch_id IS NULL OR ts.branch_id = $2))
             OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2))
           )
         ORDER BY ts.title ASC`,
        [activeExamId, activeBranchId],
      ),
      this.db.query(
        `SELECT t.id, t.title, t.duration_min AS "durationMin", t.marks_per_question AS "marksPerQuestion",
                t.negative_marks AS "negativeMarks", t.paper_stage AS "paperStage",
                (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount"
         FROM tests t
         JOIN test_series ts ON ts.id = t.series_id
         WHERE t.is_published = true AND t.deleted_at IS NULL AND t.access_type = 'free'
           AND COALESCE(t.exam_id, ts.exam_id) = $1
           AND ($2::uuid IS NULL OR COALESCE(t.branch_id, ts.branch_id) IS NULL OR COALESCE(t.branch_id, ts.branch_id) = $2)
           AND (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) > 0
         ORDER BY t.created_at DESC`,
        [activeExamId, activeBranchId],
      ),
      this.db.query(
        `SELECT id, test_id AS "testId", title, year, shift, is_memory_based AS "isMemoryBased", access_type AS "accessType"
         FROM pyp_papers WHERE exam_id = $1 AND status = 'published' ORDER BY year DESC LIMIT 20`,
        [activeExamId],
      ),
      this.db.query(
        `SELECT DISTINCT l.id, l.title, l.description, l.course_id AS "courseId", c.title AS "courseTitle",
                COALESCE(l.thumbnail_url, v.thumbnail_url) AS "thumbnailUrl",
                l.access_type AS "accessType", v.duration_sec AS "durationSec",
                u.full_name AS "teacherName", l.sort_order AS "sortOrder"
         FROM course_lectures l
         JOIN courses c ON c.id = l.course_id
         LEFT JOIN video_assets v ON v.id = l.video_asset_id AND v.deleted_at IS NULL
         LEFT JOIN users u ON u.id = l.teacher_id
         LEFT JOIN content_exam_mappings m ON m.content_type = 'lecture' AND m.content_id = l.id
         WHERE l.status = 'published' AND l.deleted_at IS NULL AND c.deleted_at IS NULL
           AND (
             (c.exam_id = $1 AND ($2::uuid IS NULL OR c.branch_id IS NULL OR c.branch_id = $2))
             OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2))
           )
         ORDER BY l.sort_order ASC, l.title ASC LIMIT 24`,
        [activeExamId, activeBranchId],
      ),
      this.db.query(
        `SELECT DISTINCT sn.id, sn.title, sn.note_type AS "noteType", sn.summary, sn.pdf_url AS "pdfUrl", sn.access_type AS "accessType"
         FROM study_notes sn
         LEFT JOIN content_exam_mappings m ON m.content_type = 'study_note' AND m.content_id = sn.id
         WHERE sn.status = 'published' AND sn.deleted_at IS NULL
           AND (sn.exam_id = $1 OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2)))
         ORDER BY sn.title ASC LIMIT 20`,
        [activeExamId, activeBranchId],
      ),
      this.db.query(
        `SELECT DISTINCT bk.id, bk.title, bk.author, bk.pages, bk.pdf_url AS "pdfUrl", bk.access_type AS "accessType"
         FROM books bk
         LEFT JOIN content_exam_mappings m ON m.content_type = 'book' AND m.content_id = bk.id
         WHERE bk.status = 'published' AND bk.deleted_at IS NULL
           AND (bk.exam_id = $1 OR (m.exam_id = $1 AND ($2::uuid IS NULL OR m.branch_id IS NULL OR m.branch_id = $2)))
         ORDER BY bk.title ASC LIMIT 20`,
        [activeExamId, activeBranchId],
      ),
      this.db.query(
        `SELECT DISTINCT sm.subject_id AS "subjectId", s.name, s.code, sm.category_type AS "categoryType",
                sm.stage_label AS "stageLabel", sm.sort_order AS "sortOrder"
         FROM syllabus_mappings sm JOIN exam_subjects s ON s.id = sm.subject_id
         WHERE sm.exam_id = $1 AND sm.is_active AND s.is_active AND s.deleted_at IS NULL
           AND ($2::uuid IS NULL OR sm.branch_id IS NULL OR sm.branch_id = $2)
         ORDER BY sm.category_type, sm.sort_order, s.name`,
        [activeExamId, activeBranchId],
      ),
      this.db.query(
        `SELECT id, name, validity_days AS "validityDays", original_price_paise AS "originalPricePaise", price_paise AS "pricePaise"
         FROM course_packages
         WHERE status = 'active' AND deleted_at IS NULL AND exam_id = $1
           AND ($2::uuid IS NULL OR branch_id IS NULL OR branch_id = $2)
         ORDER BY sort_order ASC`,
        [activeExamId, activeBranchId],
      ),
    ]);

    return {
      hasSelection: true,
      activeSelection: activeExam,
      selectedExams: sel.selectedExams,
      courses,
      testSeries,
      freeMocks,
      pypPapers,
      lectures,
      notes,
      books,
      syllabus,
      packages,
    };
  }
}
