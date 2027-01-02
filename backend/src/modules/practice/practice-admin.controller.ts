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
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { DbService } from '../../database/db.service';
import { parseQuestionCsv } from '../catalogue/csv-import';

function slugify(s: string) {
  return String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Controller('admin/practice')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin', 'content_manager', 'question_reviewer', 'teacher')
export class PracticeAdminController {
  constructor(private db: DbService) {}

  @Get('meta')
  async meta() {
    const [categories, exams, branches, subjects, topics] = await Promise.all([
      this.db.query(`SELECT id, name, slug FROM exam_categories WHERE is_active = true ORDER BY sort_order, name`),
      this.db.query(`SELECT id, name, slug, category_id AS "categoryId", requires_branch AS "requiresBranch" FROM exams WHERE deleted_at IS NULL ORDER BY name`),
      this.db.query(`SELECT id, code, name FROM exam_branches WHERE is_active = true ORDER BY sort_order, name`),
      this.db.query(`SELECT id, name, code, COALESCE(slug, lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))) AS slug FROM exam_subjects ORDER BY sort_order, name`),
      this.db.query(`SELECT id, subject_id AS "subjectId", parent_id AS "parentId", name, node_type AS "nodeType" FROM topic_nodes ORDER BY sort_order, name LIMIT 1000`),
    ]);
    return { categories, exams, branches, subjects, topics };
  }

  @Get('sets')
  listSets(@Query('examId') examId?: string, @Query('search') search?: string) {
    return this.db.query(
      `SELECT ps.id, ps.slug, ps.title, ps.set_type AS "setType", ps.pyq_year AS "pyqYear", ps.pyq_shift AS "pyqShift",
              ps.exam_id AS "examId", e.name AS "examName", ps.branch_id AS "branchId", b.code AS "branchCode",
              ps.subject_id AS "subjectId", s.name AS "subjectName", ps.chapter_id AS "chapterId", tn.name AS "chapterName",
              ps.difficulty, ps.duration_min AS "durationMin", ps.marks_per_question AS "marksPerQuestion",
              ps.negative_marks AS "negativeMarks", ps.access_type AS "accessType", ps.is_demo AS "isDemo",
              ps.status, ps.scheduled_publish_at AS "scheduledPublishAt",
              (SELECT count(*)::int FROM practice_set_questions psq WHERE psq.practice_set_id = ps.id) AS "questionsCount",
              ps.created_at AS "createdAt"
       FROM practice_sets ps
       JOIN exams e ON e.id = ps.exam_id
       LEFT JOIN exam_branches b ON b.id = ps.branch_id
       LEFT JOIN exam_subjects s ON s.id = ps.subject_id
       LEFT JOIN topic_nodes tn ON tn.id = ps.chapter_id
       WHERE ps.deleted_at IS NULL
         AND ($1::uuid IS NULL OR ps.exam_id = $1::uuid)
         AND ($2::text IS NULL OR ps.title ILIKE '%' || $2 || '%' OR e.name ILIKE '%' || $2 || '%')
       ORDER BY ps.created_at DESC LIMIT 250`,
      [examId || null, search?.trim() || null],
    );
  }

  @Post('sets')
  async createSet(@Body() d: any, @CurrentUser() u: AuthUser) {
    const title = String(d.title || '').trim();
    if (!title || !d.examId) throw new BadRequestException('Title and Exam are required');
    const slug = `${slugify(d.slug || title)}-${Date.now().toString(36).slice(-4)}`;
    const [row] = await this.db.query(
      `INSERT INTO practice_sets (
         exam_id, branch_id, subject_id, chapter_id, topic_id, slug, title, description,
         set_type, pyq_year, pyq_shift, difficulty, duration_min, marks_per_question, negative_marks,
         access_type, is_demo, status, scheduled_publish_at, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
       RETURNING id, slug, title, status`,
      [
        d.examId, d.branchId || null, d.subjectId || null, d.chapterId || null, d.topicId || null,
        slug, title, d.description || null,
        d.setType || 'chapter', d.pyqYear ? Number(d.pyqYear) : null, d.pyqShift || null,
        Math.min(3, Math.max(1, Number(d.difficulty || 2))),
        Math.max(1, Number(d.durationMin || 20)),
        Number(d.marksPerQuestion ?? 2),
        Number(d.negativeMarks ?? 0.5),
        d.accessType === 'premium' ? 'premium' : 'free',
        Boolean(d.isDemo),
        ['draft', 'published', 'unpublished'].includes(d.status) ? d.status : 'published',
        d.scheduledPublishAt || null,
        u.id,
      ],
    );
    return row;
  }

  @Patch('sets/:id')
  async updateSet(@Param('id', ParseUUIDPipe) id: string, @Body() d: any) {
    const [row] = await this.db.query(
      `UPDATE practice_sets SET
         title = coalesce($2, title),
         description = CASE WHEN $3::boolean THEN $4 ELSE description END,
         set_type = coalesce($5, set_type),
         difficulty = coalesce($6, difficulty),
         duration_min = coalesce($7, duration_min),
         marks_per_question = coalesce($8, marks_per_question),
         negative_marks = coalesce($9, negative_marks),
         access_type = coalesce($10, access_type),
         status = coalesce($11, status),
         scheduled_publish_at = CASE WHEN $12::boolean THEN $13::timestamptz ELSE scheduled_publish_at END,
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, title, status`,
      [
        id,
        d.title !== undefined ? String(d.title).trim() : null,
        d.description !== undefined, d.description || null,
        d.setType || null,
        d.difficulty ? Number(d.difficulty) : null,
        d.durationMin ? Number(d.durationMin) : null,
        d.marksPerQuestion !== undefined ? Number(d.marksPerQuestion) : null,
        d.negativeMarks !== undefined ? Number(d.negativeMarks) : null,
        d.accessType || null,
        d.status || null,
        d.scheduledPublishAt !== undefined, d.scheduledPublishAt || null,
      ],
    );
    if (!row) throw new NotFoundException('Practice set not found');
    return row;
  }

  @Delete('sets/:id')
  async deleteSet(@Param('id', ParseUUIDPipe) id: string) {
    await this.db.query(`UPDATE practice_sets SET deleted_at = now() WHERE id = $1`, [id]);
    return { ok: true };
  }

  @Get('sets/:id/questions')
  getSetQuestions(@Param('id', ParseUUIDPipe) id: string) {
    return this.db.query(
      `SELECT qb.id, qb.code, qb.type, qb.difficulty, qb.is_pyq AS "isPyq", qb.pyq_year AS "pyqYear",
              s.name AS "subjectName", tn.name AS "topicName", qv.content, qv.answer, psq.sort_order AS "sortOrder"
       FROM practice_set_questions psq
       JOIN question_bank qb ON qb.id = psq.question_id
       JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
       LEFT JOIN exam_subjects s ON s.id = qb.subject_id
       LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
       WHERE psq.practice_set_id = $1 AND qb.deleted_at IS NULL
       ORDER BY psq.sort_order ASC`,
      [id],
    );
  }

  @Put('sets/:id/questions')
  async setQuestions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { questionIds: string[] },
  ) {
    const ids = Array.isArray(body?.questionIds) ? body.questionIds.filter(Boolean) : [];
    await this.db.tx(async (c) => {
      await c.query(`DELETE FROM practice_set_questions WHERE practice_set_id = $1`, [id]);
      for (let i = 0; i < ids.length; i++) {
        await c.query(
          `INSERT INTO practice_set_questions (practice_set_id, question_id, sort_order) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
          [id, ids[i], i],
        );
      }
    });
    return { ok: true, count: ids.length };
  }

  @Get('questions')
  listQuestions(@Query('search') search?: string, @Query('examId') examId?: string, @Query('subjectId') subjectId?: string) {
    return this.db.query(
      `SELECT qb.id, qb.code, qb.type, qb.difficulty, qb.status, qb.is_pyq AS "isPyq",
              qb.pyq_year AS "pyqYear", qb.pyq_shift AS "pyqShift", qb.is_demo AS "isDemo",
              qb.image_url AS "imageUrl", qb.formula_text AS "formulaText",
              qb.explanation_image_url AS "explanationImageUrl", qb.video_solution_url AS "videoSolutionUrl",
              s.name AS "subjectName", tn.name AS "topicName",
              qv.content, qv.answer, qv.explanation, qv.marks, qv.negative_marks AS "negativeMarks"
       FROM question_bank qb
       JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
       LEFT JOIN exam_subjects s ON s.id = qb.subject_id
       LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
       WHERE qb.deleted_at IS NULL
         AND ($1::text IS NULL OR qb.code ILIKE '%' || $1 || '%' OR qv.content::text ILIKE '%' || $1 || '%')
         AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM question_exams qe WHERE qe.question_id = qb.id AND qe.exam_id = $2::uuid))
         AND ($3::uuid IS NULL OR qb.subject_id = $3::uuid)
       ORDER BY qb.updated_at DESC LIMIT 200`,
      [search?.trim() || null, examId || null, subjectId || null],
    );
  }

  @Post('questions')
  async createQuestion(@Body() d: any, @CurrentUser() u: AuthUser) {
    const stemEn = String(d.stemEn || '').trim();
    if (!stemEn) throw new BadRequestException('Question stem (English) is required');
    const code = String(d.code || `Q-${Date.now().toString(36).toUpperCase()}`).trim();
    const qType = ['single_mcq', 'msq', 'nat'].includes(d.type) ? d.type : 'single_mcq';
    const options = Array.isArray(d.options)
      ? d.options.map((x: any) => String(x || '').trim()).filter(Boolean)
      : [d.optionA, d.optionB, d.optionC, d.optionD].map((x) => String(x || '').trim()).filter(Boolean);

    const content = {
      en: { stem: stemEn, options: qType === 'nat' ? [] : options },
      hi: d.stemHi ? { stem: String(d.stemHi).trim(), options: qType === 'nat' ? [] : options } : undefined,
    };
    const answerVal = qType === 'msq'
      ? { value: String(d.correct || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean) }
      : { value: String(d.correct || '').trim(), tolerance: qType === 'nat' ? Number(d.tolerance ?? 0.01) : undefined };
    const explanation = { en: String(d.explanation || '').trim() };

    const created = await this.db.tx(async (c) => {
      const { rows: [q] } = await c.query(
        `INSERT INTO question_bank (
           code, type, subject_id, topic_id, chapter_id, branch_id, difficulty, status,
           is_pyq, pyq_year, pyq_shift, is_demo, image_url, explanation_image_url, video_solution_url, formula_text, author_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,'published',$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING id, code`,
        [
          code, qType, d.subjectId || null, d.topicId || null, d.chapterId || null, d.branchId || null,
          Math.min(3, Math.max(1, Number(d.difficulty || 2))),
          Boolean(d.isPyq), d.pyqYear ? Number(d.pyqYear) : null, d.pyqShift || null,
          Boolean(d.isDemo), d.imageUrl || null, d.explanationImageUrl || null, d.videoSolutionUrl || null, d.formulaText || null, u.id,
        ],
      );
      await c.query(
        `INSERT INTO question_versions (question_id, version, content, answer, explanation, marks, negative_marks, review_status)
         VALUES ($1,1,$2::jsonb,$3::jsonb,$4::jsonb,$5,$6,'approved')`,
        [q.id, JSON.stringify(content), JSON.stringify(answerVal), JSON.stringify(explanation), Number(d.marks ?? 2), Number(d.negativeMarks ?? 0.5)],
      );
      if (d.examId) {
        await c.query(`INSERT INTO question_exams (question_id, exam_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [q.id, d.examId]);
      }
      if (d.practiceSetId) {
        await c.query(
          `INSERT INTO practice_set_questions (practice_set_id, question_id, sort_order)
           VALUES ($1,$2,(SELECT COALESCE(max(sort_order)+1,0) FROM practice_set_questions WHERE practice_set_id=$1))
           ON CONFLICT DO NOTHING`,
          [d.practiceSetId, q.id],
        );
      }
      return q;
    });
    return created;
  }

  @Post('questions/import-csv')
  async importCsv(
    @Body() d: { csvText: string; practiceSetId?: string; examId?: string; subjectId?: string; chapterId?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const parsed = parseQuestionCsv(d.csvText || '');
    let imported = 0;
    await this.db.tx(async (c) => {
      for (const r of parsed.validRows) {
        const { rows: [q] } = await c.query(
          `INSERT INTO question_bank (code, type, subject_id, chapter_id, difficulty, status, author_id)
           VALUES ($1,$2,$3,$4,$5,'published',$6)
           ON CONFLICT (code) DO UPDATE SET updated_at = now()
           RETURNING id`,
          [r.code, r.type, d.subjectId || null, d.chapterId || null, r.difficulty, u.id],
        );
        await c.query(
          `INSERT INTO question_versions (question_id, version, content, answer, explanation, marks, negative_marks, review_status)
           VALUES ($1,1,$2::jsonb,$3::jsonb,$4::jsonb,$5,$6,'approved')
           ON CONFLICT (question_id, version) DO NOTHING`,
          [
            q.id,
            JSON.stringify({ en: { stem: r.stemEn, options: r.optionsEn }, hi: r.stemHi ? { stem: r.stemHi, options: r.optionsEn } : undefined }),
            JSON.stringify({ value: r.correctAnswer }),
            JSON.stringify({ en: r.explanationEn }),
            r.marks,
            r.negativeMarks,
          ],
        );
        if (d.examId) {
          await c.query(`INSERT INTO question_exams (question_id, exam_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [q.id, d.examId]);
        }
        if (d.practiceSetId) {
          await c.query(
            `INSERT INTO practice_set_questions (practice_set_id, question_id, sort_order)
             VALUES ($1,$2,(SELECT COALESCE(max(sort_order)+1,0) FROM practice_set_questions WHERE practice_set_id=$1))
             ON CONFLICT DO NOTHING`,
            [d.practiceSetId, q.id],
          );
        }
        imported++;
      }
    });
    return { ok: true, imported, failed: parsed.errors.length, errors: parsed.errors };
  }

  @Delete('questions/:id')
  async deleteQuestion(@Param('id', ParseUUIDPipe) id: string) {
    await this.db.query(`UPDATE question_bank SET deleted_at = now() WHERE id = $1`, [id]);
    return { ok: true };
  }
}
