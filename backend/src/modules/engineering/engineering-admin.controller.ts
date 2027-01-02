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
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { parseQuestionBulkCsv, parseQuestionExcelBuffer } from './excel-question-import';

@Controller('admin/engineering')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin', 'content_manager')
export class EngineeringAdminController {
  constructor(private db: DbService) {}

  private audit(u: AuthUser, action: string, entity: string, entityId?: string, afterData?: any) {
    return this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, after_data)
       VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [u.id, action, entity, entityId ?? null, afterData ? JSON.stringify(afterData) : null],
    );
  }

  // ---- Branches CRUD ----
  @Get('branches')
  listBranches() {
    return this.db.query(
      `SELECT id, code, name, slug, description, icon, sort_order AS "sortOrder", is_active AS "isActive"
       FROM exam_branches WHERE deleted_at IS NULL ORDER BY sort_order, name`,
    );
  }

  @Post('branches')
  async createBranch(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.code?.trim() || !d.name?.trim()) throw new BadRequestException('code and name are required');
    const slug = (d.slug || d.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const [row] = await this.db.query(
      `INSERT INTO exam_branches (code, name, slug, description, icon, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,true)
       RETURNING id, code, name, slug, sort_order AS "sortOrder"`,
      [d.code.trim().toUpperCase(), d.name.trim(), slug, d.description || null, d.icon || null, Number(d.sortOrder || 0)],
    );
    await this.audit(u, 'branch.create', 'exam_branches', row.id, row);
    return row;
  }

  @Patch('branches/:id')
  async updateBranch(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE exam_branches SET
         name = COALESCE($2, name),
         code = COALESCE($3, code),
         description = COALESCE($4, description),
         sort_order = COALESCE($5, sort_order),
         is_active = COALESCE($6, is_active),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, code, name, sort_order AS "sortOrder", is_active AS "isActive"`,
      [id, d.name ?? null, d.code ? d.code.trim().toUpperCase() : null, d.description ?? null, d.sortOrder != null ? Number(d.sortOrder) : null, d.isActive ?? null],
    );
    if (!row) throw new NotFoundException('Branch not found');
    await this.audit(u, 'branch.update', 'exam_branches', id, row);
    return row;
  }

  @Delete('branches/:id')
  async deleteBranch(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE exam_branches SET deleted_at = now(), is_active = false WHERE id = $1`, [id]);
    await this.audit(u, 'branch.delete', 'exam_branches', id);
    return { ok: true };
  }

  // ---- Exams update/delete & Branch Mapping ----
  @Patch('exams/:id')
  async updateExam(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE exams SET
         name = COALESCE($2, name),
         short_name = COALESCE($3, short_name),
         description = COALESCE($4, description),
         status = COALESCE($5, status),
         sort_order = COALESCE($6, sort_order),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL RETURNING id, name, status`,
      [id, d.name ?? null, d.shortName ?? null, d.description ?? null, d.status ?? null, d.sortOrder != null ? Number(d.sortOrder) : null],
    );
    if (!row) throw new NotFoundException('Exam not found');
    await this.audit(u, 'exam.update', 'exams', id, row);
    return row;
  }

  @Delete('exams/:id')
  async deleteExam(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE exams SET deleted_at = now(), status = 'inactive' WHERE id = $1`, [id]);
    await this.audit(u, 'exam.delete', 'exams', id);
    return { ok: true };
  }

  @Put('exams/:examId/branches')
  async setExamBranches(
    @Param('examId', ParseUUIDPipe) examId: string,
    @Body() d: { branchIds: string[] },
    @CurrentUser() u: AuthUser,
  ) {
    await this.db.tx(async (c) => {
      await c.query(`DELETE FROM exam_branch_map WHERE exam_id = $1`, [examId]);
      const list = d.branchIds || [];
      for (let i = 0; i < list.length; i++) {
        await c.query(
          `INSERT INTO exam_branch_map (exam_id, branch_id, sort_order, is_active) VALUES ($1,$2,$3,true)`,
          [examId, list[i], i + 1],
        );
      }
    });
    await this.audit(u, 'exam.set_branches', 'exams', examId, { count: d.branchIds?.length || 0 });
    return { ok: true };
  }

  // ---- Subjects CRUD ----
  @Get('subjects')
  listSubjects() {
    return this.db.query(
      `SELECT id, name, code, subject_type AS "subjectType", description, sort_order AS "sortOrder", is_active AS "isActive"
       FROM exam_subjects WHERE deleted_at IS NULL ORDER BY subject_type, sort_order, name`,
    );
  }

  @Post('subjects')
  async createSubject(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.name?.trim() || !d.code?.trim()) throw new BadRequestException('name and code are required');
    const [row] = await this.db.query(
      `INSERT INTO exam_subjects (name, code, subject_type, description, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,true)
       RETURNING id, name, code, subject_type AS "subjectType", sort_order AS "sortOrder"`,
      [d.name.trim(), d.code.trim().toUpperCase(), d.subjectType || 'technical', d.description || null, Number(d.sortOrder || 0)],
    );
    await this.audit(u, 'subject.create', 'exam_subjects', row.id, row);
    return row;
  }

  @Patch('subjects/:id')
  async updateSubject(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE exam_subjects SET
         name = COALESCE($2, name),
         code = COALESCE($3, code),
         subject_type = COALESCE($4, subject_type),
         sort_order = COALESCE($5, sort_order),
         is_active = COALESCE($6, is_active),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL RETURNING id, name, code, sort_order AS "sortOrder"`,
      [id, d.name ?? null, d.code ? d.code.trim().toUpperCase() : null, d.subjectType ?? null, d.sortOrder != null ? Number(d.sortOrder) : null, d.isActive ?? null],
    );
    if (!row) throw new NotFoundException('Subject not found');
    await this.audit(u, 'subject.update', 'exam_subjects', id, row);
    return row;
  }

  @Delete('subjects/:id')
  async deleteSubject(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE exam_subjects SET deleted_at = now(), is_active = false WHERE id = $1`, [id]);
    await this.audit(u, 'subject.delete', 'exam_subjects', id);
    return { ok: true };
  }

  // ---- Syllabus Mapping (Exam x Branch x Subject x Stage) ----
  @Get('syllabus')
  listSyllabus(@Query('examId') examId?: string) {
    return this.db.query(
      `SELECT sm.id, sm.exam_id AS "examId", e.name AS "examName", sm.branch_id AS "branchId", b.code AS "branchCode",
              sm.subject_id AS "subjectId", s.name AS "subjectName", sm.category_type AS "categoryType",
              sm.stage_label AS "stageLabel", sm.sort_order AS "sortOrder"
       FROM syllabus_mappings sm
       JOIN exams e ON e.id = sm.exam_id
       JOIN exam_subjects s ON s.id = sm.subject_id
       LEFT JOIN exam_branches b ON b.id = sm.branch_id
       WHERE sm.is_active AND ($1::uuid IS NULL OR sm.exam_id = $1)
       ORDER BY e.name, b.code NULLS FIRST, sm.sort_order, s.name`,
      [examId || null],
    );
  }

  @Post('syllabus')
  async createSyllabus(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.examId || !d.subjectId) throw new BadRequestException('examId and subjectId are required');
    const [row] = await this.db.query(
      `INSERT INTO syllabus_mappings (exam_id, branch_id, subject_id, category_type, stage_label, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id`,
      [d.examId, d.branchId || null, d.subjectId, d.categoryType || 'technical', d.stageLabel || null, Number(d.sortOrder || 0)],
    );
    await this.audit(u, 'syllabus.create', 'syllabus_mappings', row.id, d);
    return row;
  }

  @Delete('syllabus/:id')
  async deleteSyllabus(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`DELETE FROM syllabus_mappings WHERE id = $1`, [id]);
    await this.audit(u, 'syllabus.delete', 'syllabus_mappings', id);
    return { ok: true };
  }

  // ---- Chapters & Topics CRUD ----
  @Get('nodes')
  listNodes(@Query('subjectId') subjectId?: string) {
    return this.db.query(
      `SELECT n.id, n.subject_id AS "subjectId", s.name AS "subjectName", n.parent_id AS "parentId",
              n.name, n.node_type AS "nodeType", n.sort_order AS "sortOrder"
       FROM topic_nodes n JOIN exam_subjects s ON s.id = n.subject_id
       WHERE n.deleted_at IS NULL AND ($1::uuid IS NULL OR n.subject_id = $1)
       ORDER BY s.name, n.parent_id NULLS FIRST, n.sort_order, n.name`,
      [subjectId || null],
    );
  }

  @Post('nodes')
  async createNode(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.subjectId || !d.name?.trim()) throw new BadRequestException('subjectId and name are required');
    const [row] = await this.db.query(
      `INSERT INTO topic_nodes (subject_id, parent_id, name, node_type, sort_order)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, name, node_type AS "nodeType"`,
      [d.subjectId, d.parentId || null, d.name.trim(), d.parentId ? 'topic' : 'chapter', Number(d.sortOrder || 0)],
    );
    await this.audit(u, 'topic_node.create', 'topic_nodes', row.id, row);
    return row;
  }

  @Patch('nodes/:id')
  async updateNode(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE topic_nodes SET name = COALESCE($2, name), sort_order = COALESCE($3, sort_order), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL RETURNING id, name, sort_order AS "sortOrder"`,
      [id, d.name ?? null, d.sortOrder != null ? Number(d.sortOrder) : null],
    );
    if (!row) throw new NotFoundException('Node not found');
    await this.audit(u, 'topic_node.update', 'topic_nodes', id, row);
    return row;
  }

  @Delete('nodes/:id')
  async deleteNode(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE topic_nodes SET deleted_at = now(), is_active = false WHERE id = $1`, [id]);
    await this.audit(u, 'topic_node.delete', 'topic_nodes', id);
    return { ok: true };
  }

  // ---- Course Packages CRUD (1m / 3m / 6m / 12m / custom) ----
  @Get('packages')
  listPackages() {
    return this.db.query(
      `SELECT p.id, p.slug, p.name, p.description, p.package_type AS "packageType",
              p.exam_id AS "examId", e.name AS "examName", p.branch_id AS "branchId", b.code AS "branchCode",
              p.validity_days AS "validityDays", p.validity_label AS "validityLabel",
              p.thumbnail_url AS "thumbnailUrl",
              p.original_price_paise AS "originalPricePaise",
              p.price_paise AS "pricePaise", p.is_featured AS "isFeatured", p.status,
              CASE WHEN p.original_price_paise > p.price_paise AND p.original_price_paise > 0
                THEN round(((p.original_price_paise - p.price_paise)::numeric / p.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              (SELECT count(*)::int FROM course_package_items pi WHERE pi.package_id = p.id) AS "itemsCount"
       FROM course_packages p
       LEFT JOIN exams e ON e.id = p.exam_id
       LEFT JOIN exam_branches b ON b.id = p.branch_id
       WHERE p.deleted_at IS NULL ORDER BY p.sort_order, p.created_at DESC`,
    );
  }

  @Post('packages')
  async createPackage(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.name?.trim()) throw new BadRequestException('Package name is required');
    const slug = (d.slug || `${d.name}-${Date.now()}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const [row] = await this.db.query(
      `INSERT INTO course_packages
       (slug, name, description, package_type, exam_id, branch_id, validity_days, validity_label, thumbnail_url, original_price_paise, price_paise, is_featured, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id, name, slug, status`,
      [
        slug,
        d.name.trim(),
        d.description || '',
        d.packageType || 'exam_bundle',
        d.examId || null,
        d.branchId || null,
        Number(d.validityDays || 365),
        d.validityLabel?.trim() || null,
        d.thumbnailUrl?.trim() || null,
        Math.max(0, Number(d.originalPricePaise || d.pricePaise || 0)),
        Math.max(0, Number(d.pricePaise || 0)),
        Boolean(d.isFeatured),
        d.status || 'active',
        u.id,
      ],
    );
    await this.audit(u, 'package.create', 'course_packages', row.id, row);
    return row;
  }

  @Patch('packages/:id')
  async updatePackage(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE course_packages SET
         name = COALESCE($2, name),
         description = COALESCE($3, description),
         validity_days = COALESCE($4, validity_days),
         validity_label = CASE WHEN $5::boolean THEN NULLIF($6, '') ELSE validity_label END,
         thumbnail_url = CASE WHEN $7::boolean THEN NULLIF($8, '') ELSE thumbnail_url END,
         original_price_paise = COALESCE($9, original_price_paise),
         price_paise = COALESCE($10, price_paise),
         status = COALESCE($11, status),
         is_featured = COALESCE($12, is_featured),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL RETURNING id, name, status`,
      [
        id,
        d.name ?? null,
        d.description ?? null,
        d.validityDays != null ? Number(d.validityDays) : null,
        'validityLabel' in d,
        String(d.validityLabel ?? '').trim(),
        'thumbnailUrl' in d,
        String(d.thumbnailUrl ?? '').trim(),
        d.originalPricePaise != null ? Math.max(0, Number(d.originalPricePaise)) : null,
        d.pricePaise != null ? Math.max(0, Number(d.pricePaise)) : null,
        d.status ?? null,
        d.isFeatured ?? null,
      ],
    );
    if (!row) throw new NotFoundException('Package not found');
    await this.audit(u, 'package.update', 'course_packages', id, row);
    return row;
  }

  @Put('packages/:id/items')
  async setPackageItems(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: { courseIds?: string[]; testSeriesIds?: string[] },
    @CurrentUser() u: AuthUser,
  ) {
    await this.db.tx(async (c) => {
      await c.query(`DELETE FROM course_package_items WHERE package_id = $1`, [id]);
      for (const cid of d.courseIds || []) {
        await c.query(`INSERT INTO course_package_items (package_id, item_type, item_id) VALUES ($1,'course',$2) ON CONFLICT DO NOTHING`, [id, cid]);
      }
      for (const sid of d.testSeriesIds || []) {
        await c.query(`INSERT INTO course_package_items (package_id, item_type, item_id) VALUES ($1,'test_series',$2) ON CONFLICT DO NOTHING`, [id, sid]);
      }
    });
    await this.audit(u, 'package.set_items', 'course_packages', id, d);
    return { ok: true };
  }

  @Delete('packages/:id')
  async deletePackage(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE course_packages SET deleted_at = now(), status = 'inactive' WHERE id = $1`, [id]);
    await this.audit(u, 'package.delete', 'course_packages', id);
    return { ok: true };
  }

  // ---- Advanced Question Creation (MCQ / MSQ / NAT) & Excel/CSV Bulk Import ----
  @Post('tests/:testId/questions')
  async addEngineeringQuestion(
    @Param('testId', ParseUUIDPipe) testId: string,
    @Body() d: any,
    @CurrentUser() u: AuthUser,
  ) {
    const type = d.questionType || 'single_mcq';
    if (!['single_mcq', 'multiple_correct', 'numerical'].includes(type)) {
      throw new BadRequestException('questionType must be single_mcq, multiple_correct, or numerical');
    }
    if (!d.body?.trim()) throw new BadRequestException('Question text is required');
    if (type === 'numerical' && !Number.isFinite(Number(d.numericalAnswer))) {
      throw new BadRequestException('numericalAnswer is required for NAT questions');
    }
    if (type !== 'numerical') {
      const opts = d.options || [];
      if (opts.length < 2) throw new BadRequestException('At least 2 options required');
      const correctCnt = opts.filter((o: any) => o.isCorrect).length;
      if (type === 'single_mcq' && correctCnt !== 1) throw new BadRequestException('MCQ requires exactly 1 correct option');
      if (type === 'multiple_correct' && correctCnt < 1) throw new BadRequestException('MSQ requires at least 1 correct option');
    }

    return this.db.tx(async (c) => {
      const { rows: [q] } = await c.query(
        `INSERT INTO questions
         (test_id, section_id, exam_subject_id, topic_node_id, question_type, marks, negative_marks,
          numerical_answer, numerical_tolerance, partial_credit, body, explanation, sort_order, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING id, question_type AS "questionType", body`,
        [
          testId,
          d.sectionId || null,
          d.examSubjectId || null,
          d.topicNodeId || null,
          type,
          d.marks != null ? Number(d.marks) : null,
          d.negativeMarks != null ? Number(d.negativeMarks) : null,
          type === 'numerical' ? Number(d.numericalAnswer) : null,
          d.numericalTolerance != null ? Number(d.numericalTolerance) : 0.01,
          Boolean(d.partialCredit),
          d.body.trim(),
          d.explanation || '',
          Number(d.sortOrder || 0),
          u.id,
        ],
      );
      if (type !== 'numerical') {
        for (const o of d.options) {
          await c.query(
            `INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`,
            [q.id, o.body, Boolean(o.isCorrect)],
          );
        }
      }
      await this.audit(u, 'engineering.question_add', 'questions', q.id, { testId, type });
      return q;
    });
  }

  /** Accepts base64 `.xlsx` Excel file (`excelBase64`) OR `csvText`. */
  @Post('tests/:testId/questions/import-bulk')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async importBulk(
    @Param('testId', ParseUUIDPipe) testId: string,
    @Body() d: { excelBase64?: string; csvText?: string; examSubjectId?: string; sectionId?: string },
    @CurrentUser() u: AuthUser,
  ) {
    let parsed;
    if (d.excelBase64) {
      const clean = d.excelBase64.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(clean, 'base64');
      parsed = await parseQuestionExcelBuffer(buf);
    } else if (d.csvText) {
      parsed = parseQuestionBulkCsv(d.csvText);
    } else {
      throw new BadRequestException('Provide excelBase64 (.xlsx) or csvText');
    }

    let imported = 0;
    for (const r of parsed.validRows) {
      await this.db.tx(async (c) => {
        const { rows: [q] } = await c.query(
          `INSERT INTO questions
           (test_id, section_id, exam_subject_id, question_type, marks, negative_marks,
            numerical_answer, numerical_tolerance, partial_credit, body, explanation, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
          [
            testId,
            d.sectionId || null,
            d.examSubjectId || null,
            r.type,
            r.marks,
            r.negativeMarks,
            r.type === 'numerical' ? r.numericalAnswer : null,
            r.numericalTolerance ?? 0.01,
            r.partialCredit,
            r.stem,
            r.explanation,
            u.id,
          ],
        );
        if (r.type !== 'numerical') {
          const correctSet = new Set(r.correctAnswer.split(',').map((l) => l.trim().charCodeAt(0) - 65));
          for (let i = 0; i < r.options.length; i++) {
            await c.query(
              `INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`,
              [q.id, r.options[i], correctSet.has(i)],
            );
          }
        }
      });
      imported++;
    }
    await this.audit(u, 'engineering.bulk_import', 'tests', testId, { imported, failed: parsed.errors.length });
    return { totalRows: parsed.totalRows, importedRows: imported, errors: parsed.errors };
  }

  // ---- Student Performance & Access Overview ----
  @Get('students/:id/overview')
  async studentOverview(@Param('id', ParseUUIDPipe) id: string) {
    const [user, courses, packages, subscriptions, attempts] = await Promise.all([
      this.db.query(`SELECT id, full_name AS "fullName", email, mobile, role, is_active AS "isActive", created_at AS "createdAt" FROM users WHERE id = $1`, [id]),
      this.db.query(`SELECT c.title, ce.enrollment_status AS status, ce.access_expiry_date AS "expiresAt" FROM course_enrollments ce JOIN courses c ON c.id = ce.course_id WHERE ce.user_id = $1`, [id]),
      this.db.query(`SELECT p.name, pe.status, pe.expires_at AS "expiresAt" FROM package_enrollments pe JOIN course_packages p ON p.id = pe.package_id WHERE pe.user_id = $1`, [id]),
      this.db.query(`SELECT pl.name, s.status, s.ends_at AS "endsAt" FROM subscriptions s JOIN plan_versions pv ON pv.id = s.plan_version_id JOIN plans pl ON pl.id = pv.plan_id WHERE s.user_id = $1 ORDER BY s.ends_at DESC`, [id]),
      this.db.query(`SELECT t.title, a.score, a.accuracy, a.rank, a.percentile, a.time_spent_sec AS "timeSpentSec", a.submitted_at AS "submittedAt" FROM test_attempts a JOIN tests t ON t.id = a.test_id WHERE a.user_id = $1 ORDER BY a.started_at DESC LIMIT 30`, [id]),
    ]);
    if (!user.length) throw new NotFoundException('Student not found');
    return { student: user[0], courses, packages, subscriptions, attempts };
  }
}
