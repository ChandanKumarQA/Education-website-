import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { parseQuestionCsv } from '../catalogue/csv-import';
import { validateExternalVideoUrl, VideoStorageService } from './video-storage.service';

const ALLOWED_VIDEO_STATUSES = new Set([
  'pending',
  'uploading',
  'processing',
  'ready',
  'failed',
  'published',
  'unpublished',
]);

@Controller('admin/cms')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin', 'content_manager')
export class CmsAdminController {
  constructor(private db: DbService, private storage: VideoStorageService) {}

  private audit(
    u: AuthUser,
    action: string,
    entity: string,
    entityId?: string,
    afterData?: any,
    beforeData?: any,
  ) {
    return this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, before_data, after_data)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)`,
      [
        u.id,
        action,
        entity,
        entityId ?? null,
        beforeData ? JSON.stringify(beforeData) : null,
        afterData ? JSON.stringify(afterData) : null,
      ],
    );
  }

  // =========================================================
  // A. TEST SERIES, TESTS, SECTIONS & QUESTIONS CMS
  // =========================================================

  @Get('test-series')
  listTestSeries(@Query('search') search?: string, @Query('examId') examId?: string) {
    return this.db.query(
      `SELECT ts.id, ts.title, ts.description, ts.category, ts.access_type AS "accessType",
              ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
              ts.thumbnail_url AS "thumbnailUrl", ts.exam_id AS "examId", ts.branch_id AS "branchId",
              ts.subject_id AS "subjectId", ts.category_id AS "categoryId", ts.validity_days AS "validityDays",
              ts.is_published AS "isPublished", ts.status,
              ts.scheduled_publish_at AS "scheduledPublishAt", ts.created_at AS "createdAt",
              e.name AS "examName", ec.name AS "categoryName",
              b.code AS "branchCode", b.name AS "branchName",
              s.name AS "subjectName",
              (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.deleted_at IS NULL) AS "testsCount",
              (SELECT count(*)::int FROM test_attempts a JOIN tests t ON t.id = a.test_id WHERE t.series_id = ts.id) AS "attemptsCount"
       FROM test_series ts
       LEFT JOIN exams e ON e.id = ts.exam_id
       LEFT JOIN exam_categories ec ON ec.id = e.category_id
       LEFT JOIN exam_branches b ON b.id = ts.branch_id
       LEFT JOIN exam_subjects s ON s.id = ts.subject_id
       WHERE ts.deleted_at IS NULL
         AND ($1::text IS NULL OR ts.title ILIKE '%' || $1 || '%' OR COALESCE(e.name, '') ILIKE '%' || $1 || '%')
         AND ($2::uuid IS NULL OR ts.exam_id = $2::uuid)
       ORDER BY (CASE WHEN ts.title ILIKE '[DEMO]%' THEN 1 ELSE 0 END) ASC, ts.created_at DESC`,
      [search?.trim() || null, examId || null],
    );
  }

  @Post('test-series')
  async createTestSeries(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.title?.trim()) throw new BadRequestException('Title is required');
    const isPub = d.status === 'published' || Boolean(d.isPublished);
    const examId = d.examId || null;
    const branchId = examId ? (d.branchId || null) : null;
    const row = await this.db.tx(async (c) => {
      const { rows: [created] } = await c.query(
        `INSERT INTO test_series
         (title, description, exam_id, branch_id, subject_id, category_id, category, access_type,
          original_price_paise, discount_price_paise, thumbnail_url, validity_days,
          is_published, status, scheduled_publish_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING id, title, exam_id AS "examId", branch_id AS "branchId", status, is_published AS "isPublished"`,
        [
          d.title.trim(),
          d.description || '',
          examId,
          branchId,
          d.subjectId || null,
          d.categoryId || null,
          d.category || (d.accessType === 'FREE' ? 'free' : 'paid'),
          d.accessType || 'FREE',
          Number(d.originalPricePaise || 0),
          Number(d.discountPricePaise ?? d.originalPricePaise ?? 0),
          d.thumbnailUrl || null,
          d.validityDays ? Number(d.validityDays) : 365,
          isPub,
          d.status || (isPub ? 'published' : 'draft'),
          d.scheduledPublishAt || null,
          u.id,
        ],
      );
      if (examId) {
        await c.query(
          `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
           VALUES ('test_series', $1, $2, $3)
           ON CONFLICT DO NOTHING`,
          [created.id, examId, branchId],
        );
      }
      return created;
    });
    await this.audit(u, 'test_series.create', 'test_series', row.id, d);
    return row;
  }

  @Patch('test-series/:id')
  async updateTestSeries(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [before] = await this.db.query(`SELECT * FROM test_series WHERE id = $1 AND deleted_at IS NULL`, [id]);
    if (!before) throw new NotFoundException('Test series not found');
    const isPub = d.status === 'published' ? true : d.status === 'draft' || d.status === 'unpublished' || d.status === 'scheduled' ? false : d.isPublished ?? before.is_published;
    const hasExamChange = 'examId' in d;
    const hasBranchChange = 'branchId' in d;
    const nextExamId = hasExamChange ? (d.examId || null) : before.exam_id;
    const nextBranchId = !nextExamId
      ? null
      : hasBranchChange
        ? (d.branchId || null)
        : (hasExamChange && d.examId !== before.exam_id ? null : before.branch_id);

    const row = await this.db.tx(async (c) => {
      const { rows: [updated] } = await c.query(
        `UPDATE test_series SET
           title = COALESCE($2, title),
           description = COALESCE($3, description),
           exam_id = $4,
           branch_id = $5,
           subject_id = COALESCE($6, subject_id),
           category_id = COALESCE($7, category_id),
           access_type = COALESCE($8, access_type),
           original_price_paise = COALESCE($9, original_price_paise),
           discount_price_paise = COALESCE($10, discount_price_paise),
           thumbnail_url = COALESCE($11, thumbnail_url),
           status = COALESCE($12, status),
           is_published = $13,
           scheduled_publish_at = COALESCE($14, scheduled_publish_at),
           updated_at = now()
         WHERE id = $1
         RETURNING id, title, exam_id AS "examId", branch_id AS "branchId", status, is_published AS "isPublished"`,
        [
          id,
          d.title ?? null,
          d.description ?? null,
          nextExamId,
          nextBranchId,
          d.subjectId ?? null,
          d.categoryId ?? null,
          d.accessType ?? null,
          d.originalPricePaise != null ? Number(d.originalPricePaise) : null,
          d.discountPricePaise != null ? Number(d.discountPricePaise) : null,
          d.thumbnailUrl ?? null,
          d.status ?? null,
          isPub,
          d.scheduledPublishAt ?? null,
        ],
      );

      if (hasExamChange || hasBranchChange) {
        if (before.exam_id && (before.exam_id !== nextExamId || before.branch_id !== nextBranchId)) {
          await c.query(
            `DELETE FROM content_exam_mappings
             WHERE content_type = 'test_series' AND content_id = $1
               AND exam_id = $2 AND branch_id IS NOT DISTINCT FROM $3`,
            [id, before.exam_id, before.branch_id],
          );
        }
        if (nextExamId) {
          await c.query(
            `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
             VALUES ('test_series', $1, $2, $3)
             ON CONFLICT DO NOTHING`,
            [id, nextExamId, nextBranchId],
          );
        }
        await c.query(
          `UPDATE tests SET exam_id = $2, branch_id = $3 WHERE series_id = $1 AND deleted_at IS NULL`,
          [id, nextExamId, nextBranchId],
        );
      }
      return updated;
    });
    await this.audit(u, 'test_series.update', 'test_series', id, row, before);
    return row;
  }

  @Post('test-series/:id/duplicate')
  async duplicateTestSeries(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    return this.db.tx(async (c) => {
      const { rows: [src] } = await c.query(`SELECT * FROM test_series WHERE id = $1 AND deleted_at IS NULL`, [id]);
      if (!src) throw new NotFoundException('Test series not found');
      const { rows: [copy] } = await c.query(
        `INSERT INTO test_series
         (title, description, exam_id, branch_id, subject_id, category_id, category, access_type,
          original_price_paise, discount_price_paise, thumbnail_url, validity_days, is_published, status, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,false,'draft',$13)
         RETURNING id, title, status`,
        [
          `${src.title} (Copy)`,
          src.description,
          src.exam_id,
          src.branch_id,
          src.subject_id,
          src.category_id,
          src.category,
          src.access_type,
          src.original_price_paise,
          src.discount_price_paise,
          src.thumbnail_url,
          src.validity_days,
          u.id,
        ],
      );
      if (src.exam_id) {
        await c.query(
          `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
           VALUES ('test_series', $1, $2, $3)
           ON CONFLICT DO NOTHING`,
          [copy.id, src.exam_id, src.branch_id || null],
        );
      }
      const { rows: tests } = await c.query(`SELECT * FROM tests WHERE series_id = $1 AND deleted_at IS NULL`, [id]);
      for (const t of tests) {
        const { rows: [tc] } = await c.query(
          `INSERT INTO tests
           (series_id, exam_id, branch_id, title, duration_min, marks_per_question, negative_marks, access_type, test_type, instructions, is_published, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,false,'draft') RETURNING id`,
          [copy.id, t.exam_id, t.branch_id, t.title, t.duration_min, t.marks_per_question, t.negative_marks, t.access_type, t.test_type, t.instructions],
        );
        const { rows: qs } = await c.query(`SELECT * FROM questions WHERE test_id = $1`, [t.id]);
        for (const q of qs) {
          const { rows: [qc] } = await c.query(
            `INSERT INTO questions (test_id, subject_id, chapter_id, body, explanation, question_type, marks, negative_marks, numerical_answer, numerical_tolerance, partial_credit, created_by)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
            [tc.id, q.subject_id, q.chapter_id, q.body, q.explanation, q.question_type || 'single_mcq', q.marks, q.negative_marks, q.numerical_answer, q.numerical_tolerance ?? 0.01, q.partial_credit ?? false, u.id],
          );
          const { rows: opts } = await c.query(`SELECT body, is_correct FROM question_options WHERE question_id = $1`, [q.id]);
          for (const o of opts) {
            await c.query(`INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`, [qc.id, o.body, o.is_correct]);
          }
        }
      }
      await this.audit(u, 'test_series.duplicate', 'test_series', copy.id, { sourceId: id });
      return copy;
    });
  }

  @Delete('test-series/:id')
  async deleteTestSeries(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE test_series SET deleted_at = now(), is_published = false, status = 'unpublished' WHERE id = $1`, [id]);
    await this.audit(u, 'test_series.delete', 'test_series', id);
    return { ok: true };
  }

  @Get('test-series/:id/tests')
  listSeriesTests(@Param('id', ParseUUIDPipe) id: string) {
    return this.db.query(
      `SELECT t.id, t.title, t.duration_min AS "durationMin", t.marks_per_question AS "marksPerQuestion",
              t.negative_marks AS "negativeMarks", t.access_type AS "accessType", t.test_type AS "testType",
              t.is_published AS "isPublished", t.status, t.starts_at AS "startsAt", t.ends_at AS "endsAt",
              t.scheduled_publish_at AS "scheduledPublishAt", t.instructions,
              (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount",
              (SELECT count(*)::int FROM test_attempts a WHERE a.test_id = t.id AND a.status <> 'in_progress') AS "attemptsCount",
              (SELECT round(avg(a.score),2) FROM test_attempts a WHERE a.test_id = t.id AND a.status <> 'in_progress') AS "avgScore"
       FROM tests t
       WHERE t.series_id = $1 AND t.deleted_at IS NULL
       ORDER BY t.created_at ASC`,
      [id],
    );
  }

  @Post('test-series/:id/tests')
  async createTestInSeries(@Param('id', ParseUUIDPipe) seriesId: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.title?.trim()) throw new BadRequestException('Test title is required');
    const [series] = await this.db.query(
      `SELECT id, exam_id, branch_id FROM test_series WHERE id = $1 AND deleted_at IS NULL`,
      [seriesId],
    );
    if (!series) throw new NotFoundException('Test series not found');
    const isPub = d.status === 'published' || Boolean(d.isPublished);
    const [row] = await this.db.query(
      `INSERT INTO tests
       (series_id, exam_id, branch_id, title, duration_min, marks_per_question, negative_marks, access_type,
        test_type, instructions, starts_at, ends_at, scheduled_publish_at, is_published, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING id, title, status, is_published AS "isPublished"`,
      [
        seriesId,
        series.exam_id || null,
        series.branch_id || null,
        d.title.trim(),
        Number(d.durationMin || 60),
        Number(d.marksPerQuestion ?? 2),
        Number(d.negativeMarks ?? 0.5),
        d.accessType || 'free',
        d.testType || 'full_mock',
        d.instructions || null,
        d.startsAt || null,
        d.endsAt || null,
        d.scheduledPublishAt || null,
        isPub,
        d.status || (isPub ? 'published' : 'draft'),
      ],
    );
    await this.audit(u, 'test.create', 'tests', row.id, d);
    return row;
  }

  @Patch('tests/:id')
  async updateTest(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [cur] = await this.db.query(`SELECT * FROM tests WHERE id = $1 AND deleted_at IS NULL`, [id]);
    if (!cur) throw new NotFoundException('Test not found');
    const isPub = d.status === 'published' ? true : d.status === 'draft' || d.status === 'unpublished' || d.status === 'scheduled' ? false : d.isPublished ?? cur.is_published;
    const [row] = await this.db.query(
      `UPDATE tests SET
         title = COALESCE($2, title),
         duration_min = COALESCE($3, duration_min),
         marks_per_question = COALESCE($4, marks_per_question),
         negative_marks = COALESCE($5, negative_marks),
         access_type = COALESCE($6, access_type),
         instructions = COALESCE($7, instructions),
         starts_at = COALESCE($8, starts_at),
         ends_at = COALESCE($9, ends_at),
         scheduled_publish_at = COALESCE($10, scheduled_publish_at),
         status = COALESCE($11, status),
         is_published = $12,
         updated_at = now()
       WHERE id = $1
       RETURNING id, title, status, is_published AS "isPublished"`,
      [
        id,
        d.title ?? null,
        d.durationMin != null ? Number(d.durationMin) : null,
        d.marksPerQuestion != null ? Number(d.marksPerQuestion) : null,
        d.negativeMarks != null ? Number(d.negativeMarks) : null,
        d.accessType ?? null,
        d.instructions ?? null,
        d.startsAt ?? null,
        d.endsAt ?? null,
        d.scheduledPublishAt ?? null,
        d.status ?? null,
        isPub,
      ],
    );
    await this.audit(u, 'test.update', 'tests', id, row, cur);
    return row;
  }

  @Delete('tests/:id')
  async deleteTest(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE tests SET deleted_at = now(), is_published = false, status = 'unpublished' WHERE id = $1`, [id]);
    await this.audit(u, 'test.delete', 'tests', id);
    return { ok: true };
  }

  @Get('tests/:id/preview')
  async previewTest(@Param('id', ParseUUIDPipe) id: string) {
    const [test] = await this.db.query(
      `SELECT id, title, duration_min AS "durationMin", marks_per_question AS "marksPerQuestion",
              negative_marks AS "negativeMarks", access_type AS "accessType", status, is_published AS "isPublished"
       FROM tests WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    if (!test) throw new NotFoundException('Test not found');
    const questions = await this.db.query(
      `SELECT q.id, q.body, q.explanation, q.question_type AS "questionType",
              q.marks, q.negative_marks AS "negativeMarks",
              q.numerical_answer AS "numericalAnswer", q.numerical_tolerance AS "numericalTolerance",
              (SELECT json_agg(json_build_object('id', o.id, 'body', o.body, 'isCorrect', o.is_correct))
               FROM question_options o WHERE o.question_id = q.id) AS options
       FROM questions q WHERE q.test_id = $1 ORDER BY q.sort_order ASC, q.created_at ASC`,
      [id],
    );
    const sections = await this.db.query(
      `SELECT id, name, duration_sec AS "durationSec", cutoff_marks AS "cutoffMarks", sort_order AS "sortOrder"
       FROM test_sections WHERE test_id = $1 ORDER BY sort_order ASC`,
      [id],
    );
    return { test, sections, questions };
  }

  @Post('tests/:id/sections')
  async addTestSection(@Param('id', ParseUUIDPipe) id: string, @Body() d: any) {
    const [row] = await this.db.query(
      `INSERT INTO test_sections (test_id, name, duration_sec, cutoff_marks, sort_order)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, name`,
      [id, d.name, d.durationSec || null, d.cutoffMarks || null, Number(d.sortOrder || 0)],
    );
    return row;
  }

  @Post('tests/:id/questions')
  async addQuestionToTest(@Param('id', ParseUUIDPipe) testId: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    if (!Array.isArray(d.options) || d.options.length < 2) {
      throw new BadRequestException('At least 2 options are required');
    }
    if (d.options.filter((o: any) => o.isCorrect).length !== 1) {
      throw new BadRequestException('Exactly one correct option is required');
    }
    return this.db.tx(async (c) => {
      const { rows: [q] } = await c.query(
        `INSERT INTO questions (test_id, body, explanation, created_by) VALUES ($1,$2,$3,$4) RETURNING id, body`,
        [testId, d.body, d.explanation || '', u.id],
      );
      for (const o of d.options) {
        await c.query(
          `INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`,
          [q.id, o.body, Boolean(o.isCorrect)],
        );
      }
      await this.audit(u, 'test.question_add', 'questions', q.id, { testId });
      return q;
    });
  }

  @Post('tests/:id/questions/from-bank')
  async attachFromBank(
    @Param('id', ParseUUIDPipe) testId: string,
    @Body() d: { questionBankIds: string[] },
    @CurrentUser() u: AuthUser,
  ) {
    let added = 0;
    for (const qbId of d.questionBankIds || []) {
      const [qb] = await this.db.query(
        `SELECT qv.content, qv.answer, qv.explanation
         FROM question_bank qb
         JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
         WHERE qb.id = $1`,
        [qbId],
      );
      if (!qb) continue;
      const en = qb.content?.en || qb.content || {};
      const opts: string[] = en.options || [];
      if (opts.length < 2) continue;
      const ansLetter = String(qb.answer?.value || 'A').toUpperCase();
      const ansIdx = ansLetter.charCodeAt(0) - 65;

      await this.db.tx(async (c) => {
        const { rows: [q] } = await c.query(
          `INSERT INTO questions (test_id, body, explanation, created_by) VALUES ($1,$2,$3,$4) RETURNING id`,
          [testId, en.stem || 'Question', qb.explanation?.en || '', u.id],
        );
        for (let i = 0; i < opts.length; i++) {
          await c.query(
            `INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`,
            [q.id, opts[i], i === ansIdx],
          );
        }
      });
      added++;
    }
    await this.audit(u, 'test.attach_bank_questions', 'tests', testId, { added });
    return { ok: true, added };
  }

  @Post('tests/:id/questions/import-csv')
  async importQuestionsToTest(
    @Param('id', ParseUUIDPipe) testId: string,
    @Body() d: { csvText: string },
    @CurrentUser() u: AuthUser,
  ) {
    const parsed = parseQuestionCsv(d.csvText || '');
    let imported = 0;
    for (const r of parsed.validRows) {
      const ansIdx = r.correctAnswer.trim().toUpperCase().charCodeAt(0) - 65;
      await this.db.tx(async (c) => {
        const { rows: [q] } = await c.query(
          `INSERT INTO questions (test_id, body, explanation, created_by) VALUES ($1,$2,$3,$4) RETURNING id`,
          [testId, r.stemEn, r.explanationEn, u.id],
        );
        for (let i = 0; i < r.optionsEn.length; i++) {
          await c.query(
            `INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`,
            [q.id, r.optionsEn[i], i === ansIdx],
          );
        }
      });
      imported++;
    }
    await this.audit(u, 'test.csv_import', 'tests', testId, { imported, failed: parsed.errors.length });
    return { totalRows: parsed.totalRows, importedRows: imported, errors: parsed.errors };
  }

  @Get('tests/:id/attempts')
  testAttempts(@Param('id', ParseUUIDPipe) id: string) {
    return this.db.query(
      `SELECT a.id, u.full_name AS "studentName", u.email, a.status, a.score, a.accuracy,
              a.correct_count AS "correctCount", a.wrong_count AS "wrongCount",
              a.rank, a.percentile, a.time_spent_sec AS "timeSpentSec", a.submitted_at AS "submittedAt"
       FROM test_attempts a JOIN users u ON u.id = a.user_id
       WHERE a.test_id = $1 ORDER BY a.score DESC NULLS LAST, a.started_at DESC LIMIT 200`,
      [id],
    );
  }

  // =========================================================
  // B. COURSES -> SECTIONS -> LECTURES -> CLOUD VIDEO PIPELINE
  // =========================================================

  @Get('video-provider/status')
  providerStatus() {
    return this.storage.getProviderStatus();
  }

  @Get('courses')
  listCourses() {
    return this.db.query(
      `SELECT c.id, c.title, c.description, c.price_paise AS "pricePaise", c.thumbnail_url AS "thumbnailUrl",
              c.exam_id AS "examId", c.subject_id AS "subjectId", c.teacher_id AS "teacherId",
              c.access_type AS "accessType", c.status, c.is_published AS "isPublished",
              e.name AS "examName", s.name AS "subjectName", t.full_name AS "teacherName",
              (SELECT count(*)::int FROM course_sections cs WHERE cs.course_id = c.id AND cs.deleted_at IS NULL) AS "sectionsCount",
              (SELECT count(*)::int FROM course_lectures cl WHERE cl.course_id = c.id AND cl.deleted_at IS NULL) AS "lecturesCount"
       FROM courses c
       LEFT JOIN exams e ON e.id = c.exam_id
       LEFT JOIN exam_subjects s ON s.id = c.subject_id
       LEFT JOIN users t ON t.id = c.teacher_id
       WHERE c.deleted_at IS NULL
       ORDER BY c.created_at DESC`,
    );
  }

  @Post('courses')
  async createCourse(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.title?.trim()) throw new BadRequestException('Course title is required');
    const isPub = d.status === 'published' || Boolean(d.isPublished);
    const [row] = await this.db.query(
      `INSERT INTO courses (title, description, price_paise, thumbnail_url, exam_id, subject_id, teacher_id, access_type, status, is_published, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, title, status, is_published AS "isPublished"`,
      [
        d.title.trim(),
        d.description || '',
        Number(d.pricePaise || 0),
        d.thumbnailUrl || null,
        d.examId || null,
        d.subjectId || null,
        d.teacherId || null,
        d.accessType || 'paid',
        d.status || (isPub ? 'published' : 'draft'),
        isPub,
        u.id,
      ],
    );
    await this.audit(u, 'course.create', 'courses', row.id, d);
    return row;
  }

  @Get('courses/:courseId/tree')
  async courseTree(@Param('courseId', ParseUUIDPipe) courseId: string) {
    const sections = await this.db.query(
      `SELECT id, title, description, subject_id AS "subjectId", sort_order AS "sortOrder"
       FROM course_sections WHERE course_id = $1 AND deleted_at IS NULL ORDER BY sort_order, created_at`,
      [courseId],
    );
    const lectures = await this.db.query(
      `SELECT l.id, l.section_id AS "sectionId", l.title, l.description, l.thumbnail_url AS "thumbnailUrl",
              l.attachment_pdf_url AS "attachmentPdfUrl", l.sort_order AS "sortOrder",
              l.access_type AS "accessType", l.allow_download AS "allowDownload", l.status,
              l.teacher_id AS "teacherId", u.full_name AS "teacherName",
              v.id AS "videoAssetId", v.source_type AS "sourceType", v.provider,
              v.external_url AS "externalUrl", v.hls_playback_url AS "hlsPlaybackUrl",
              v.duration_sec AS "durationSec", v.upload_progress AS "uploadProgress",
              v.processing_progress AS "processingProgress", v.status AS "videoStatus",
              v.error_message AS "errorMessage", v.resolutions, v.original_filename AS "originalFilename",
              v.file_size_bytes AS "fileSizeBytes"
       FROM course_lectures l
       LEFT JOIN video_assets v ON v.id = l.video_asset_id AND v.deleted_at IS NULL
       LEFT JOIN users u ON u.id = l.teacher_id
       WHERE l.course_id = $1 AND l.deleted_at IS NULL
       ORDER BY l.sort_order, l.created_at`,
      [courseId],
    );
    const map = new Map<string, any[]>();
    for (const l of lectures) {
      const arr = map.get(l.sectionId) || [];
      arr.push(l);
      map.set(l.sectionId, arr);
    }
    return sections.map((s) => ({ ...s, lectures: map.get(s.id) || [] }));
  }

  @Post('courses/:courseId/sections')
  async createSection(@Param('courseId', ParseUUIDPipe) courseId: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `INSERT INTO course_sections (course_id, subject_id, title, description, sort_order)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, title, sort_order AS "sortOrder"`,
      [courseId, d.subjectId || null, d.title.trim(), d.description || null, Number(d.sortOrder || 0)],
    );
    await this.audit(u, 'section.create', 'course_sections', row.id, { courseId, title: d.title });
    return row;
  }

  @Post('sections/:sectionId/lectures')
  async createLecture(@Param('sectionId', ParseUUIDPipe) sectionId: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [sec] = await this.db.query(`SELECT course_id FROM course_sections WHERE id = $1`, [sectionId]);
    if (!sec) throw new NotFoundException('Section not found');
    const [row] = await this.db.query(
      `INSERT INTO course_lectures
       (course_id, section_id, video_asset_id, teacher_id, title, description, thumbnail_url, attachment_pdf_url, sort_order, access_type, allow_download, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING id, title, status`,
      [
        sec.course_id,
        sectionId,
        d.videoAssetId || null,
        d.teacherId || null,
        d.title.trim(),
        d.description || null,
        d.thumbnailUrl || null,
        d.attachmentPdfUrl || null,
        Number(d.sortOrder || 0),
        d.accessType || 'premium',
        Boolean(d.allowDownload),
        d.status || 'draft',
      ],
    );
    await this.audit(u, 'lecture.create', 'course_lectures', row.id, d);
    return row;
  }

  @Patch('lectures/:id')
  async updateLecture(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [before] = await this.db.query(`SELECT * FROM course_lectures WHERE id = $1 AND deleted_at IS NULL`, [id]);
    if (!before) throw new NotFoundException('Lecture not found');
    const [row] = await this.db.query(
      `UPDATE course_lectures SET
         title = COALESCE($2, title),
         description = COALESCE($3, description),
         teacher_id = COALESCE($4, teacher_id),
         video_asset_id = COALESCE($5, video_asset_id),
         thumbnail_url = COALESCE($6, thumbnail_url),
         attachment_pdf_url = COALESCE($7, attachment_pdf_url),
         sort_order = COALESCE($8, sort_order),
         access_type = COALESCE($9, access_type),
         allow_download = COALESCE($10, allow_download),
         status = COALESCE($11, status),
         updated_at = now()
       WHERE id = $1
       RETURNING id, title, status`,
      [
        id,
        d.title ?? null,
        d.description ?? null,
        d.teacherId ?? null,
        d.videoAssetId ?? null,
        d.thumbnailUrl ?? null,
        d.attachmentPdfUrl ?? null,
        d.sortOrder != null ? Number(d.sortOrder) : null,
        d.accessType ?? null,
        d.allowDownload != null ? Boolean(d.allowDownload) : null,
        d.status ?? null,
      ],
    );
    await this.audit(u, 'lecture.update', 'course_lectures', id, row, before);
    return row;
  }

  @Delete('lectures/:id')
  async deleteLecture(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE course_lectures SET deleted_at = now(), status = 'unpublished' WHERE id = $1`, [id]);
    await this.audit(u, 'lecture.delete', 'course_lectures', id);
    return { ok: true };
  }

  // Video asset cloud direct upload & metadata lifecycle
  @Get('videos')
  listVideos() {
    return this.db.query(
      `SELECT id, title, source_type AS "sourceType", provider, storage_key AS "storageKey",
              external_url AS "externalUrl", hls_playback_url AS "hlsPlaybackUrl",
              thumbnail_url AS "thumbnailUrl", original_filename AS "originalFilename",
              file_size_bytes AS "fileSizeBytes", duration_sec AS "durationSec",
              upload_progress AS "uploadProgress", processing_progress AS "processingProgress",
              status, error_message AS "errorMessage", resolutions, created_at AS "createdAt"
       FROM video_assets WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 200`,
    );
  }

  @Post('videos/init-upload')
  async initVideoUpload(
    @Body() d: { title: string; filename: string; mimeType: string; fileSizeBytes: number; lectureId?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const upload = await this.storage.initVideoUpload(d);
    const [asset] = await this.db.query(
      `INSERT INTO video_assets
       (title, source_type, provider, storage_key, provider_asset_id, original_filename, mime_type, file_size_bytes, status, created_by)
       VALUES ($1,'upload',$2,$3,$4,$5,$6,$7,'pending',$8)
       RETURNING id, status`,
      [d.title, upload.provider, upload.storageKey, upload.providerAssetId, d.filename, d.mimeType, d.fileSizeBytes, u.id],
    );
    if (d.lectureId) {
      await this.db.query(`UPDATE course_lectures SET video_asset_id = $2, updated_at = now() WHERE id = $1`, [d.lectureId, asset.id]);
    }
    await this.audit(u, 'video.init_upload', 'video_assets', asset.id, { provider: upload.provider, filename: d.filename });
    return { assetId: asset.id, ...upload };
  }

  @Post('videos/external')
  async addExternalVideo(
    @Body() d: { title: string; url: string; thumbnailUrl?: string; durationSec?: number; lectureId?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const check = validateExternalVideoUrl(d.url || '');
    if (!check.ok) throw new BadRequestException(check.error);
    const [asset] = await this.db.query(
      `INSERT INTO video_assets
       (title, source_type, provider, external_url, hls_playback_url, thumbnail_url, duration_sec, upload_progress, processing_progress, status, created_by)
       VALUES ($1,'external','external',$2,$3,$4,$5,100,100,'ready',$6)
       RETURNING id, title, status, external_url AS "externalUrl"`,
      [
        d.title.trim(),
        check.normalizedUrl,
        check.embedType === 'hls' ? check.normalizedUrl : null,
        d.thumbnailUrl || null,
        d.durationSec ? Number(d.durationSec) : null,
        u.id,
      ],
    );
    if (d.lectureId) {
      await this.db.query(`UPDATE course_lectures SET video_asset_id = $2, updated_at = now() WHERE id = $1`, [d.lectureId, asset.id]);
    }
    await this.audit(u, 'video.external_add', 'video_assets', asset.id, { url: check.normalizedUrl });
    return { ...asset, embedType: check.embedType };
  }

  @Patch('videos/:id/status')
  async updateVideoStatus(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    if (d.status && !ALLOWED_VIDEO_STATUSES.has(d.status)) {
      throw new BadRequestException(`Invalid status. Allowed: ${[...ALLOWED_VIDEO_STATUSES].join(', ')}`);
    }
    const [row] = await this.db.query(
      `UPDATE video_assets SET
         status = COALESCE($2, status),
         upload_progress = COALESCE($3, upload_progress),
         processing_progress = COALESCE($4, processing_progress),
         duration_sec = COALESCE($5, duration_sec),
         hls_playback_url = COALESCE($6, hls_playback_url),
         thumbnail_url = COALESCE($7, thumbnail_url),
         resolutions = COALESCE($8::jsonb, resolutions),
         error_message = COALESCE($9, error_message),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, status, upload_progress AS "uploadProgress", processing_progress AS "processingProgress"`,
      [
        id,
        d.status ?? null,
        d.uploadProgress != null ? Number(d.uploadProgress) : null,
        d.processingProgress != null ? Number(d.processingProgress) : null,
        d.durationSec != null ? Number(d.durationSec) : null,
        d.hlsPlaybackUrl ?? null,
        d.thumbnailUrl ?? null,
        d.resolutions ? JSON.stringify(d.resolutions) : null,
        d.errorMessage ?? null,
      ],
    );
    if (!row) throw new NotFoundException('Video asset not found');
    await this.audit(u, 'video.status_update', 'video_assets', id, row);
    return row;
  }

  @Delete('videos/:id')
  async deleteVideo(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE video_assets SET deleted_at = now(), status = 'unpublished' WHERE id = $1`, [id]);
    await this.db.query(`UPDATE course_lectures SET video_asset_id = NULL WHERE video_asset_id = $1`, [id]);
    await this.audit(u, 'video.delete', 'video_assets', id);
    return { ok: true };
  }

  @Post('media/signed-upload')
  async signedMediaUpload(
    @Body() d: { purpose: 'thumbnail' | 'pdf' | 'book'; filename: string; mimeType: string; fileSizeBytes: number },
    @CurrentUser() u: AuthUser,
  ) {
    const signed = this.storage.initMediaUpload(d);
    await this.db.query(
      `INSERT INTO media_uploads (object_key, purpose, original_filename, mime_type, file_size_bytes, public_url, uploaded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [signed.objectKey, d.purpose, d.filename, d.mimeType, d.fileSizeBytes, signed.publicUrl, u.id],
    );
    await this.audit(u, 'media.signed_upload', 'media_uploads', signed.objectKey, { purpose: d.purpose });
    return signed;
  }

  // =========================================================
  // C. STUDY NOTES & BOOKS / PDFs CMS
  // =========================================================

  @Patch('notes/:id')
  async updateNote(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE study_notes SET
         title = COALESCE($2, title),
         summary = COALESCE($3, summary),
         body = COALESCE($4, body),
         pdf_url = COALESCE($5, pdf_url),
         access_type = COALESCE($6, access_type),
         status = COALESCE($7, status),
         revised_at = now(), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL RETURNING id, title, status`,
      [id, d.title ?? null, d.summary ?? null, d.body ?? null, d.pdfUrl ?? null, d.accessType ?? null, d.status ?? null],
    );
    if (!row) throw new NotFoundException('Note not found');
    await this.audit(u, 'note.update', 'study_notes', id, row);
    return row;
  }

  @Delete('notes/:id')
  async deleteNote(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE study_notes SET deleted_at = now(), status = 'unpublished' WHERE id = $1`, [id]);
    await this.audit(u, 'note.delete', 'study_notes', id);
    return { ok: true };
  }

  @Patch('books/:id')
  async updateBook(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE books SET
         title = COALESCE($2, title),
         author = COALESCE($3, author),
         description = COALESCE($4, description),
         pages = COALESCE($5, pages),
         pdf_url = COALESCE($6, pdf_url),
         access_type = COALESCE($7, access_type),
         allow_download = COALESCE($8, allow_download),
         status = COALESCE($9, status),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL RETURNING id, title, status`,
      [
        id,
        d.title ?? null,
        d.author ?? null,
        d.description ?? null,
        d.pages != null ? Number(d.pages) : null,
        d.pdfUrl ?? null,
        d.accessType ?? null,
        d.allowDownload != null ? Boolean(d.allowDownload) : null,
        d.status ?? null,
      ],
    );
    if (!row) throw new NotFoundException('Book not found');
    await this.audit(u, 'book.update', 'books', id, row);
    return row;
  }

  @Delete('books/:id')
  async deleteBook(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE books SET deleted_at = now(), status = 'unpublished' WHERE id = $1`, [id]);
    await this.audit(u, 'book.delete', 'books', id);
    return { ok: true };
  }
}
