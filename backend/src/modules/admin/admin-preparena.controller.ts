import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { EntitlementService } from '../../common/entitlement.service';
import { RbacService } from '../../common/rbac.service';
import { parseQuestionCsv } from '../catalogue/csv-import';

@Controller('admin/v2')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin', 'content_manager', 'question_reviewer', 'support')
export class AdminPreparenaController {
  constructor(
    private db: DbService,
    private rbac: RbacService,
    private entitlements: EntitlementService,
  ) {}

  private audit(u: AuthUser, action: string, entity: string, entityId?: string, afterData?: any, beforeData?: any) {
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

  // Real-time Dashboard Analytics (zero mock data)
  @Get('analytics/overview')
  async overview() {
    const [kpis] = await this.db.query(`
      SELECT
        (SELECT count(*)::int FROM users WHERE role = 'student' AND deleted_at IS NULL) AS "totalStudents",
        (SELECT count(*)::int FROM users WHERE role = 'student' AND last_login_at > now() - interval '1 day') AS "dau",
        (SELECT count(*)::int FROM users WHERE role = 'student' AND last_login_at > now() - interval '30 days') AS "mau",
        (SELECT count(*)::int FROM users WHERE role = 'teacher' AND deleted_at IS NULL) AS "totalTeachers",
        (SELECT count(*)::int FROM courses) AS "totalCourses",
        (SELECT count(*)::int FROM exams WHERE deleted_at IS NULL) AS "totalExams",
        (SELECT count(*)::int FROM question_bank WHERE deleted_at IS NULL) AS "totalQuestions",
        (SELECT count(*)::int FROM test_attempts WHERE status <> 'in_progress') AS "testsConducted",
        (SELECT count(*)::int FROM subscriptions WHERE status = 'active' AND ends_at > now()) AS "activeSubscriptions",
        (SELECT count(*)::int FROM subscriptions WHERE status = 'expired' OR (status = 'active' AND ends_at <= now())) AS "expiredSubscriptions",
        (SELECT count(*)::int FROM doubts WHERE status IN ('open','assigned','reopened')) AS "openDoubts",
        (SELECT coalesce(sum(total_paise), 0)::bigint FROM pass_orders WHERE status = 'paid') AS "passRevenuePaise",
        (SELECT coalesce(sum(amount_paise), 0)::bigint FROM orders WHERE status = 'paid') AS "courseRevenuePaise",
        (SELECT count(*)::int FROM pass_refunds WHERE status = 'requested') AS "pendingRefunds"
    `);

    const revenueMonthly = await this.db.query(`
      SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
             count(*)::int AS orders,
             coalesce(sum(total_paise), 0)::bigint AS "revenuePaise"
      FROM pass_orders WHERE status = 'paid'
      GROUP BY 1 ORDER BY 1 DESC LIMIT 12
    `);

    return {
      ...kpis,
      passRevenuePaise: Number(kpis.passRevenuePaise || 0),
      courseRevenuePaise: Number(kpis.courseRevenuePaise || 0),
      totalRevenuePaise: Number(kpis.passRevenuePaise || 0) + Number(kpis.courseRevenuePaise || 0),
      revenueMonthly,
    };
  }

  // Roles & Permissions
  @Get('roles')
  async roles() {
    const [roles, perms] = await Promise.all([
      this.db.query(`SELECT id, name, description, is_system AS "isSystem" FROM roles ORDER BY is_system DESC, name`),
      this.db.query(`SELECT id, key, description, module FROM permissions ORDER BY module, key`),
    ]);
    return { roles, permissions: perms };
  }

  @Post('roles')
  @Roles('super_admin', 'admin')
  async createRole(@Body() d: { name: string; description?: string; permissionIds?: string[] }, @CurrentUser() u: AuthUser) {
    const [role] = await this.db.query(`INSERT INTO roles (name, description, is_system) VALUES ($1,$2,false) RETURNING id, name`, [
      d.name,
      d.description ?? null,
    ]);
    for (const pid of d.permissionIds || []) {
      await this.db.query(`INSERT INTO role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [role.id, pid]);
    }
    this.rbac.invalidateAll();
    await this.audit(u, 'role.create', 'roles', role.id, d);
    return role;
  }

  // Exams, Subjects, Topics CRUD
  @Get('exams')
  @Roles('admin', 'super_admin', 'content_manager', 'question_reviewer', 'support', 'teacher')
  exams() {
    return this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.status,
              e.is_popular AS "isPopular", e.is_upcoming AS "isUpcoming", e.exam_date AS "examDate",
              ec.name AS "categoryName", ec.id AS "categoryId"
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.deleted_at IS NULL ORDER BY e.sort_order, e.name`,
    );
  }

  @Post('exams')
  async createExam(@Body() d: { categoryId: string; name: string; slug: string; shortName?: string; isPopular?: boolean }, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `INSERT INTO exams (category_id, name, slug, short_name, is_popular) VALUES ($1,$2,$3,$4,$5) RETURNING id, name, slug`,
      [d.categoryId, d.name, d.slug.toLowerCase(), d.shortName ?? null, Boolean(d.isPopular)],
    );
    await this.audit(u, 'exam.create', 'exams', row.id, d);
    return row;
  }

  @Post('subjects')
  async createSubject(@Body() d: { name: string; code: string; description?: string }, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `INSERT INTO exam_subjects (name, code, description) VALUES ($1,$2,$3) RETURNING id, name, code`,
      [d.name, d.code.toUpperCase(), d.description ?? null],
    );
    await this.audit(u, 'subject.create', 'exam_subjects', row.id, d);
    return row;
  }

  @Post('topics')
  async createTopic(@Body() d: { subjectId: string; parentId?: string; name: string }, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `INSERT INTO topic_nodes (subject_id, parent_id, name) VALUES ($1,$2,$3) RETURNING id, name`,
      [d.subjectId, d.parentId ?? null, d.name],
    );
    await this.audit(u, 'topic.create', 'topic_nodes', row.id, d);
    return row;
  }

  // Question Bank v2 + Review + CSV Bulk Import
  @Get('questions')
  @Roles('admin', 'super_admin', 'content_manager', 'question_reviewer', 'support', 'teacher')
  questions(@Query('status') status?: string, @Query('search') search?: string) {
    return this.db.query(
      `SELECT qb.id, qb.code, qb.type, qb.difficulty, qb.status, qb.current_version AS "currentVersion",
              qb.report_count AS "reportCount", qb.is_urgent AS "isUrgent", qb.author_id AS "authorId",
              s.name AS "subjectName", t.name AS "topicName",
              qv.content, qv.answer, qv.marks, qv.negative_marks AS "negativeMarks"
       FROM question_bank qb
       JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
       LEFT JOIN exam_subjects s ON s.id = qb.subject_id
       LEFT JOIN topic_nodes t ON t.id = qb.topic_id
       WHERE qb.deleted_at IS NULL
         AND ($1::text IS NULL OR qb.status = $1)
         AND ($2::text IS NULL OR qb.code ILIKE '%' || $2 || '%' OR qv.content::text ILIKE '%' || $2 || '%')
       ORDER BY qb.is_urgent DESC, qb.updated_at DESC LIMIT 200`,
      [status || null, search || null],
    );
  }

  @Post('questions')
  @Roles('admin', 'super_admin', 'content_manager', 'question_reviewer', 'teacher')
  async createQuestion(@Body() d: any, @CurrentUser() u: AuthUser) {
    return this.db.tx(async (c) => {
      const { rows: [qb] } = await c.query(
        `INSERT INTO question_bank (code, type, subject_id, topic_id, difficulty, status, current_version, author_id, tags)
         VALUES ($1,$2,$3,$4,$5,$6,1,$7,$8) RETURNING id, code, status`,
        [
          d.code.toUpperCase(),
          d.type || 'single_mcq',
          d.subjectId ?? null,
          d.topicId ?? null,
          d.difficulty || 2,
          d.status || 'draft',
          u.id,
          d.tags || [],
        ],
      );
      await c.query(
        `INSERT INTO question_versions (question_id, version, content, answer, explanation, marks, negative_marks, review_status)
         VALUES ($1,1,$2::jsonb,$3::jsonb,$4::jsonb,$5,$6,$7)`,
        [
          qb.id,
          JSON.stringify(d.content),
          JSON.stringify(d.answer),
          JSON.stringify(d.explanation || {}),
          Number(d.marks ?? 2),
          Number(d.negativeMarks ?? 0.5),
          d.status === 'published' ? 'approved' : 'draft',
        ],
      );
      return qb;
    });
  }

  @Post('questions/:id/review')
  async reviewQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: { decision: 'approved' | 'rejected' | 'changes_requested'; comment?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const [qb] = await this.db.query(`SELECT id, author_id, current_version FROM question_bank WHERE id = $1`, [id]);
    if (!qb) throw new NotFoundException('Question not found');
    // Rule: author cannot approve their own question (SRS §2.1 & Admin #11)
    if (d.decision === 'approved' && qb.author_id === u.id && u.role !== 'super_admin') {
      throw new ForbiddenException('Authors cannot approve their own questions');
    }
    if (d.decision === 'rejected' && !d.comment?.trim()) {
      throw new BadRequestException('A comment is required when rejecting a question');
    }
    const newStatus = d.decision === 'approved' ? 'published' : d.decision;
    await this.db.tx(async (c) => {
      await c.query(`UPDATE question_bank SET status = $2, updated_at = now() WHERE id = $1`, [id, newStatus]);
      await c.query(
        `INSERT INTO question_reviews (question_id, version, reviewer_id, decision, comment)
         VALUES ($1,$2,$3,$4,$5)`,
        [id, qb.current_version, u.id, d.decision, d.comment ?? null],
      );
    });
    await this.audit(u, `question.${d.decision}`, 'question_bank', id, d);
    return { ok: true, status: newStatus };
  }

  @Post('questions/import-csv')
  @Roles('admin', 'super_admin', 'content_manager', 'question_reviewer', 'teacher')
  async importCsv(@Body() d: { csvText: string; subjectId?: string; topicId?: string }, @CurrentUser() u: AuthUser) {
    const parsed = parseQuestionCsv(d.csvText || '');
    let imported = 0;
    const errors = [...parsed.errors];
    for (const r of parsed.validRows) {
      try {
        await this.db.tx(async (c) => {
          const { rows: [qb] } = await c.query(
            `INSERT INTO question_bank (code, type, subject_id, topic_id, difficulty, status, current_version, author_id)
             VALUES ($1,$2,$3,$4,$5,'draft',1,$6) RETURNING id`,
            [r.code, r.type, d.subjectId ?? null, d.topicId ?? null, r.difficulty, u.id],
          );
          await c.query(
            `INSERT INTO question_versions (question_id, version, content, answer, explanation, marks, negative_marks)
             VALUES ($1,1,$2::jsonb,$3::jsonb,$4::jsonb,$5,$6)`,
            [
              qb.id,
              JSON.stringify({ en: { stem: r.stemEn, options: r.optionsEn }, ...(r.stemHi ? { hi: { stem: r.stemHi } } : {}) }),
              JSON.stringify({ value: r.correctAnswer }),
              JSON.stringify({ en: r.explanationEn }),
              r.marks,
              r.negativeMarks,
            ],
          );
        });
        imported++;
      } catch (e: any) {
        errors.push({ row: 0, message: `${r.code}: ${e.message}` });
      }
    }
    const [job] = await this.db.query(
      `INSERT INTO import_jobs (type, total_rows, imported_rows, failed_rows, errors, created_by)
       VALUES ('question_csv',$1,$2,$3,$4::jsonb,$5) RETURNING id, status`,
      [parsed.totalRows, imported, errors.length, JSON.stringify(errors.slice(0, 200)), u.id],
    );
    return { jobId: job.id, totalRows: parsed.totalRows, importedRows: imported, failedRows: errors.length, errors };
  }

  // Plans & Coupons
  @Get('plans')
  plans() {
    return this.db.query(
      `SELECT p.id, p.slug, p.name, p.description, p.is_recommended AS "isRecommended", p.status,
              pv.id AS "planVersionId", pv.version, pv.price_paise AS "pricePaise",
              pv.original_price_paise AS "originalPricePaise", pv.validity_days AS "validityDays"
       FROM plans p JOIN plan_versions pv ON pv.plan_id = p.id AND pv.is_current = true
       WHERE p.deleted_at IS NULL ORDER BY p.sort_order, pv.price_paise`,
    );
  }

  @Post('plans')
  @Roles('admin', 'super_admin')
  async createPlan(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (Number(d.pricePaise) <= 0 || Number(d.originalPricePaise) < Number(d.pricePaise)) {
      throw new BadRequestException('pricePaise must be > 0 and originalPricePaise >= pricePaise');
    }
    const result = await this.db.tx(async (c) => {
      if (d.isRecommended) await c.query(`UPDATE plans SET is_recommended = false`);
      const { rows: [p] } = await c.query(
        `INSERT INTO plans (slug, name, description, is_recommended, sort_order, status)
         VALUES ($1,$2,$3,$4,$5,'active') RETURNING id, slug, name`,
        [d.slug.toLowerCase(), d.name, d.description ?? null, Boolean(d.isRecommended), Number(d.sortOrder || 0)],
      );
      const { rows: [pv] } = await c.query(
        `INSERT INTO plan_versions (plan_id, version, price_paise, original_price_paise, validity_days, device_limit, apple_product_id, google_product_id)
         VALUES ($1,1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [p.id, d.pricePaise, d.originalPricePaise, d.validityDays, d.deviceLimit || 2, d.appleProductId ?? null, d.googleProductId ?? null],
      );
      const bRows = await c.query(`SELECT id FROM benefits`);
      for (const b of bRows.rows) {
        await c.query(`INSERT INTO plan_benefits (plan_version_id, benefit_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [pv.id, b.id]);
      }
      return { ...p, planVersionId: pv.id };
    });
    await this.audit(u, 'plan.create', 'plans', result.id, d);
    return result;
  }

  @Post('plans/:id/version')
  @Roles('admin', 'super_admin')
  async newPlanVersion(@Param('id', ParseUUIDPipe) planId: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const pv = await this.db.tx(async (c) => {
      const { rows: [cur] } = await c.query(`SELECT coalesce(max(version),0)::int AS v FROM plan_versions WHERE plan_id = $1`, [planId]);
      await c.query(`UPDATE plan_versions SET is_current = false WHERE plan_id = $1`, [planId]);
      const { rows: [created] } = await c.query(
        `INSERT INTO plan_versions (plan_id, version, price_paise, original_price_paise, validity_days, is_current)
         VALUES ($1,$2,$3,$4,$5,true) RETURNING id, version`,
        [planId, (cur?.v ?? 0) + 1, d.pricePaise, d.originalPricePaise, d.validityDays],
      );
      return created;
    });
    await this.audit(u, 'plan.version', 'plan_versions', pv.id, d);
    return pv;
  }

  // Maker-checker Pass Refunds
  @Get('pass-refunds')
  @Roles('admin', 'super_admin', 'support')
  passRefunds() {
    return this.db.query(
      `SELECT r.id, r.pass_order_id AS "orderId", r.amount_paise AS "amountPaise", r.reason,
              r.status, r.decision_note AS "decisionNote", r.created_at AS "createdAt",
              u.full_name AS "studentName", u.email AS "studentEmail"
       FROM pass_refunds r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 100`,
    );
  }

  @Post('pass-refunds/:id/decide')
  @Roles('admin', 'super_admin')
  async decideRefund(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: { decision: 'approved' | 'rejected'; note?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const [rf] = await this.db.query(`SELECT * FROM pass_refunds WHERE id = $1`, [id]);
    if (!rf) throw new NotFoundException('Refund request not found');
    await this.db.tx(async (c) => {
      await c.query(
        `UPDATE pass_refunds SET status = $2, approved_by = $3, decision_note = $4, updated_at = now() WHERE id = $1`,
        [id, d.decision, u.id, d.note ?? null],
      );
      if (d.decision === 'approved') {
        await c.query(`UPDATE pass_orders SET status = 'refunded', updated_at = now() WHERE id = $1`, [rf.pass_order_id]);
        const { rows: [sub] } = await c.query(`UPDATE subscriptions SET status = 'revoked', updated_at = now() WHERE pass_order_id = $1 RETURNING id`, [rf.pass_order_id]);
        if (sub) await this.entitlements.revokeBySource(c, rf.user_id, 'subscription', sub.id);
      }
    });
    await this.audit(u, `refund.${d.decision}`, 'pass_refunds', id, d);
    return { ok: true, status: d.decision };
  }

  // Pass Orders
  @Get('pass-orders')
  passOrders() {
    return this.db.query(
      `SELECT po.id, po.status, po.total_paise AS "totalPaise", po.discount_paise AS "discountPaise",
              po.coupon_code AS "couponCode", po.channel, po.created_at AS "createdAt",
              u.full_name AS "studentName", u.email AS "studentEmail", p.name AS "planName"
       FROM pass_orders po JOIN users u ON u.id = po.user_id
       JOIN plan_versions pv ON pv.id = po.plan_version_id JOIN plans p ON p.id = pv.plan_id
       ORDER BY po.created_at DESC LIMIT 200`,
    );
  }

  // Activation Codes
  @Post('activation-codes')
  @Roles('admin', 'super_admin')
  async createActivationCode(@Body() d: { code: string; productName: string; validityDays?: number; maxUses?: number }, @CurrentUser() u: AuthUser) {
    const clean = d.code.trim().toUpperCase();
    const h = createHash('sha256').update(clean).digest('hex');
    const [row] = await this.db.query(
      `INSERT INTO activation_codes (code_hash, code_prefix, product_name, validity_days, max_uses, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, code_prefix AS "codePrefix", product_name AS "productName"`,
      [h, clean.slice(0, 4), d.productName, d.validityDays || 365, d.maxUses || 1, u.id],
    );
    await this.audit(u, 'activation_code.create', 'activation_codes', row.id, { productName: d.productName });
    return row;
  }

  // Upload Center Summary (live DB counts across every content studio)
  @Get('upload-summary')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async uploadSummary() {
    const [row] = await this.db.query(
      `SELECT
         (SELECT count(*)::int FROM test_series WHERE deleted_at IS NULL) AS "testSeries",
         (SELECT count(*)::int FROM tests WHERE deleted_at IS NULL) AS "tests",
         (SELECT count(*)::int FROM courses WHERE deleted_at IS NULL) AS "courses",
         (SELECT count(*)::int FROM course_lectures WHERE deleted_at IS NULL) AS "recordedLectures",
         (SELECT count(*)::int FROM video_assets WHERE deleted_at IS NULL) AS "videoAssets",
         (SELECT count(*)::int FROM live_classes) AS "liveClasses",
         (SELECT count(*)::int FROM study_notes WHERE deleted_at IS NULL) AS "studyNotes",
         (SELECT count(*)::int FROM books WHERE deleted_at IS NULL) AS "books",
         (SELECT count(*)::int FROM current_affairs) AS "currentAffairs",
         (SELECT count(*)::int FROM job_notifications) AS "jobs",
         (SELECT count(*)::int FROM question_bank WHERE deleted_at IS NULL) AS "questions"`,
    );
    return row;
  }

  // Content CRUD: Notes, Books, Current Affairs, Jobs, Live Classes, Banners, CMS, Selections, Support Tickets, Doubts, Audit Logs
  @Post('documents/upload')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async uploadDocument(
    @Body() d: { filename?: string; mimeType?: string; base64Data?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const filename = String(d.filename || '').trim();
    const rawB64 = String(d.base64Data || '').replace(/^data:[^;]+;base64,/, '').trim();
    if (!filename || !rawB64) {
      throw new BadRequestException('File name and file contents are required.');
    }
    const lower = filename.toLowerCase();
    const allowedExt = lower.endsWith('.pdf') || lower.endsWith('.doc') || lower.endsWith('.docx');
    if (!allowedExt) {
      throw new BadRequestException('Only PDF (.pdf) and Word (.doc, .docx) files are allowed.');
    }
    const mimeType = lower.endsWith('.pdf')
      ? 'application/pdf'
      : lower.endsWith('.docx')
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      : 'application/msword';

    const buf = Buffer.from(rawB64, 'base64');
    if (buf.length === 0) throw new BadRequestException('Uploaded file is empty.');
    if (buf.length > 10 * 1024 * 1024) {
      throw new BadRequestException('Maximum file size is 10 MB.');
    }

    const [row] = await this.db.query(
      `INSERT INTO uploaded_documents (original_filename, mime_type, size_bytes, data, uploaded_by)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, original_filename AS filename, mime_type AS "mimeType", size_bytes AS "sizeBytes"`,
      [filename.slice(0, 180), mimeType, buf.length, buf, u.id],
    );
    await this.audit(u, 'document.upload', 'uploaded_documents', row.id, { filename: row.filename, sizeBytes: row.sizeBytes });
    const apiBase = (process.env.PUBLIC_API_URL || '').replace(/\/$/, '');
    const relativeUrl = `/api/v1/documents/${row.id}`;
    return {
      ...row,
      url: apiBase ? `${apiBase}/documents/${row.id}` : relativeUrl,
      relativePath: `/documents/${row.id}`,
    };
  }

  @Post('images/upload')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async uploadImage(
    @Body() d: { filename?: string; mimeType?: string; base64Data?: string },
    @CurrentUser() u: AuthUser,
  ) {
    const filename = String(d.filename || '').trim();
    const rawB64 = String(d.base64Data || '').replace(/^data:[^;]+;base64,/, '').trim();
    if (!filename || !rawB64) {
      throw new BadRequestException('Image filename and data are required.');
    }
    const buf = Buffer.from(rawB64, 'base64');
    if (buf.length === 0) throw new BadRequestException('Uploaded image is empty.');
    if (buf.length > 5 * 1024 * 1024) {
      throw new BadRequestException('Maximum image size is 5 MB.');
    }

    // Verify magic bytes (never allow SVG/HTML to prevent inline XSS)
    let detectedMime: string | null = null;
    if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
      detectedMime = 'image/png';
    } else if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      detectedMime = 'image/jpeg';
    } else if (buf.length >= 6 && (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a')) {
      detectedMime = 'image/gif';
    } else if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
      detectedMime = 'image/webp';
    }
    if (!detectedMime) {
      throw new BadRequestException('Only PNG, JPG/JPEG, WEBP, and GIF images are allowed.');
    }

    const [row] = await this.db.query(
      `INSERT INTO uploaded_documents (original_filename, mime_type, size_bytes, data, uploaded_by)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, original_filename AS filename, mime_type AS "mimeType", size_bytes AS "sizeBytes"`,
      [filename.slice(0, 180), detectedMime, buf.length, buf, u.id],
    );
    await this.audit(u, 'image.upload', 'uploaded_documents', row.id, { filename: row.filename, mimeType: detectedMime, sizeBytes: row.sizeBytes });
    const apiBase = (process.env.PUBLIC_API_URL || '').replace(/\/$/, '');
    const relativeUrl = `/api/v1/documents/${row.id}`;
    return {
      ...row,
      url: apiBase ? `${apiBase}/documents/${row.id}` : relativeUrl,
      relativePath: `/documents/${row.id}`,
    };
  }

  @Get('notes')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  adminNotes(@Query('courseId') courseId?: string) {
    return this.db.query(
      `SELECT n.id, n.title, n.note_type AS "noteType", n.access_type AS "accessType",
              n.summary, n.body, n.thumbnail_url AS "thumbnailUrl",
              n.pdf_url AS "pdfUrl", n.exam_id AS "examId", n.course_id AS "courseId",
              e.short_name AS "examShort",
              n.status, n.revised_at AS "revisedAt"
       FROM study_notes n LEFT JOIN exams e ON e.id = n.exam_id
       WHERE n.deleted_at IS NULL
         AND ($1::uuid IS NULL OR n.course_id = $1::uuid)
       ORDER BY n.updated_at DESC LIMIT 250`,
      [courseId || null],
    );
  }
  @Post('notes')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async addNote(@Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `INSERT INTO study_notes (exam_id, subject_id, course_id, title, note_type, language, summary, body, pdf_url, thumbnail_url, access_type, status, author_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'published',$12)
       RETURNING id, title, course_id AS "courseId", access_type AS "accessType", pdf_url AS "pdfUrl", thumbnail_url AS "thumbnailUrl"`,
      [
        d.examId || null,
        d.subjectId || null,
        d.courseId || null,
        d.title,
        d.noteType || 'notes',
        d.language || 'en',
        d.summary ?? null,
        d.body || '',
        d.pdfUrl?.trim() || null,
        d.thumbnailUrl?.trim() || null,
        d.accessType || 'free',
        u.id,
      ],
    );
    await this.audit(u, 'note.create', 'study_notes', row.id, { title: d.title, courseId: d.courseId || null, hasFile: Boolean(d.pdfUrl), hasImage: Boolean(d.thumbnailUrl) });
    return row;
  }

  @Get('books')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  adminBooks() {
    return this.db.query(
      `SELECT b.id, b.title, b.author, b.description, b.pages, b.pdf_url AS "pdfUrl",
              b.cover_url AS "coverUrl", b.exam_id AS "examId", e.name AS "examName", e.short_name AS "examShort",
              b.book_category AS "bookCategory", b.is_featured AS "isFeatured", b.badge_label AS "badgeLabel",
              b.access_type AS "accessType", b.original_price_paise AS "originalPricePaise",
              b.price_paise AS "pricePaise", b.validity_days AS "validityDays", b.validity_label AS "validityLabel",
              b.allow_download AS "allowDownload", b.status,
              CASE WHEN b.original_price_paise > b.price_paise AND b.original_price_paise > 0
                THEN round(((b.original_price_paise - b.price_paise)::numeric / b.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent"
       FROM books b
       LEFT JOIN exams e ON e.id = b.exam_id
       WHERE b.deleted_at IS NULL ORDER BY b.is_featured DESC, b.created_at DESC LIMIT 200`,
    );
  }
  @Post('books')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async addBook(@Body() d: any, @CurrentUser() u: AuthUser) {
    const accessType = ['free', 'paid', 'pass'].includes(String(d.accessType || '').toLowerCase())
      ? String(d.accessType).toLowerCase()
      : (Number(d.pricePaise || 0) > 0 ? 'paid' : 'free');
    const originalPricePaise = Math.max(0, Math.round(Number(d.originalPricePaise || 0)));
    const pricePaise = accessType === 'free' ? 0 : Math.max(0, Math.round(Number(d.pricePaise || 0)));
    const [row] = await this.db.query(
      `INSERT INTO books
       (exam_id, subject_id, title, author, description, pages, pdf_url, cover_url,
        book_category, is_featured, badge_label,
        access_type, original_price_paise, price_paise, validity_days, validity_label,
        status, allow_download)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'published',$17)
       RETURNING id, title, cover_url AS "coverUrl", pdf_url AS "pdfUrl", book_category AS "bookCategory",
                 access_type AS "accessType", original_price_paise AS "originalPricePaise", price_paise AS "pricePaise"`,
      [
        d.examId || null,
        d.subjectId || null,
        String(d.title || '').trim(),
        d.author ?? null,
        d.description ?? null,
        Number(d.pages || 0),
        d.pdfUrl?.trim() || null,
        d.coverUrl?.trim() || null,
        d.bookCategory?.trim().toLowerCase() || null,
        Boolean(d.isFeatured),
        d.badgeLabel?.trim() || null,
        accessType,
        originalPricePaise,
        pricePaise,
        d.validityDays ? Math.max(1, Math.round(Number(d.validityDays))) : null,
        d.validityLabel?.trim() || null,
        Boolean(d.allowDownload),
      ],
    );
    await this.audit(u, 'book.create', 'books', row.id, { title: d.title, bookCategory: d.bookCategory, hasFile: Boolean(d.pdfUrl) });
    return row;
  }

  // Current Affairs — Full CRUD
  @Get('current-affairs')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  adminCA(
    @Query('category') category?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('courseId') courseId?: string,
  ) {
    return this.db.query(
      `SELECT id, category, title, summary, body, trim(language) AS language, source_url AS "sourceUrl",
              course_id AS "courseId",
              thumbnail_url AS "thumbnailUrl", access_type AS "accessType",
              original_price_paise AS "originalPricePaise", price_paise AS "pricePaise",
              validity_days AS "validityDays", validity_label AS "validityLabel",
              CASE WHEN original_price_paise > price_paise AND original_price_paise > 0
                THEN round(((original_price_paise - price_paise)::numeric / original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              tags, published_on AS "publishedOn", correction_note AS "correctionNote",
              corrected_at AS "correctedAt", related_quiz_id AS "relatedQuizId",
              status, created_at AS "createdAt", updated_at AS "updatedAt"
       FROM current_affairs
       WHERE ($1::text IS NULL OR category = $1)
         AND ($2::text IS NULL OR status = $2)
         AND ($3::text IS NULL OR title ILIKE '%' || $3 || '%' OR coalesce(summary,'') ILIKE '%' || $3 || '%')
         AND ($4::uuid IS NULL OR course_id = $4::uuid)
       ORDER BY published_on DESC, created_at DESC LIMIT 250`,
      [category || null, status || null, search?.trim() || null, courseId || null],
    );
  }
  @Post('current-affairs')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async addCA(@Body() d: any, @CurrentUser() u: AuthUser) {
    const title = String(d.title || '').trim();
    const body = String(d.body || '').trim();
    if (!title) throw new BadRequestException('Title is required');
    if (!body) throw new BadRequestException('Article content / body is required');
    const lang = d.language === 'hi' ? 'hi' : 'en';
    const status = ['draft', 'published', 'archived'].includes(d.status) ? d.status : 'published';
    const tags = Array.isArray(d.tags)
      ? d.tags.map((t: any) => String(t).trim()).filter(Boolean)
      : String(d.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
    const originalPricePaise = Math.max(0, Math.round(Number(d.originalPricePaise || 0)));
    const rawPricePaise = Math.max(0, Math.round(Number(d.pricePaise || 0)));
    const accessType = ['free', 'paid', 'pass'].includes(String(d.accessType || '').toLowerCase())
      ? String(d.accessType).toLowerCase()
      : (rawPricePaise > 0 ? 'paid' : 'free');
    const pricePaise = accessType === 'free' ? 0 : rawPricePaise;
    const validityDays = d.validityDays ? Math.max(1, Math.round(Number(d.validityDays))) : null;
    const [row] = await this.db.query(
      `INSERT INTO current_affairs
       (category, title, summary, body, language, source_url, tags, published_on, status,
        course_id, thumbnail_url, access_type, original_price_paise, price_paise, validity_days, validity_label)
       VALUES ($1,$2,$3,$4,$5,$6,$7::text[],coalesce($8::date, CURRENT_DATE),$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING id, category, title, course_id AS "courseId", published_on AS "publishedOn", status, access_type AS "accessType",
                 original_price_paise AS "originalPricePaise", price_paise AS "pricePaise",
                 thumbnail_url AS "thumbnailUrl", validity_label AS "validityLabel"`,
      [
        d.category || 'national',
        title,
        d.summary?.trim() || null,
        body,
        lang,
        d.sourceUrl?.trim() || null,
        tags,
        d.publishedOn || null,
        status,
        d.courseId || null,
        d.thumbnailUrl?.trim() || null,
        accessType,
        originalPricePaise,
        pricePaise,
        validityDays,
        d.validityLabel?.trim() || null,
      ],
    );
    await this.audit(u, 'current_affairs.create', 'current_affairs', row.id, { title, status, accessType, pricePaise });
    return row;
  }
  @Patch('current-affairs/:id')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async patchCA(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [existing] = await this.db.query(
      `SELECT id, title, status, correction_note, access_type, price_paise FROM current_affairs WHERE id = $1`,
      [id],
    );
    if (!existing) throw new NotFoundException('Current affairs article not found');
    const lang = d.language !== undefined ? (d.language === 'hi' ? 'hi' : 'en') : null;
    const status = d.status !== undefined && ['draft', 'published', 'archived'].includes(d.status) ? d.status : null;
    const tags = d.tags !== undefined
      ? (Array.isArray(d.tags) ? d.tags.map((t: any) => String(t).trim()).filter(Boolean) : String(d.tags || '').split(',').map((t) => t.trim()).filter(Boolean))
      : null;
    const correctionChanged = d.correctionNote !== undefined && d.correctionNote !== existing.correction_note;
    const nextAccessType = d.accessType !== undefined && ['free', 'paid', 'pass'].includes(String(d.accessType).toLowerCase())
      ? String(d.accessType).toLowerCase()
      : null;
    const nextPricePaise = nextAccessType === 'free'
      ? 0
      : d.pricePaise !== undefined
        ? Math.max(0, Math.round(Number(d.pricePaise || 0)))
        : null;
    const [row] = await this.db.query(
      `UPDATE current_affairs SET
         category = coalesce($2, category),
         title = coalesce($3, title),
         summary = CASE WHEN $4::boolean THEN $5 ELSE summary END,
         body = coalesce($6, body),
         language = coalesce($7, language),
         source_url = CASE WHEN $8::boolean THEN $9 ELSE source_url END,
         tags = coalesce($10::text[], tags),
         published_on = coalesce($11::date, published_on),
         status = coalesce($12, status),
         correction_note = CASE WHEN $13::boolean THEN $14 ELSE correction_note END,
         corrected_at = CASE WHEN $15::boolean THEN now() ELSE corrected_at END,
         thumbnail_url = CASE WHEN $16::boolean THEN NULLIF($17, '') ELSE thumbnail_url END,
         access_type = coalesce($18, access_type),
         original_price_paise = coalesce($19, original_price_paise),
         price_paise = coalesce($20, price_paise),
         validity_days = CASE WHEN $21::boolean THEN $22 ELSE validity_days END,
         validity_label = CASE WHEN $23::boolean THEN NULLIF($24, '') ELSE validity_label END,
         updated_at = now()
       WHERE id = $1
       RETURNING id, title, category, published_on AS "publishedOn", status,
                 access_type AS "accessType", original_price_paise AS "originalPricePaise",
                 price_paise AS "pricePaise", thumbnail_url AS "thumbnailUrl", validity_label AS "validityLabel"`,
      [
        id,
        d.category ?? null,
        d.title !== undefined ? String(d.title).trim() : null,
        d.summary !== undefined,
        d.summary?.trim() || null,
        d.body !== undefined ? String(d.body).trim() : null,
        lang,
        d.sourceUrl !== undefined,
        d.sourceUrl?.trim() || null,
        tags,
        d.publishedOn || null,
        status,
        d.correctionNote !== undefined,
        d.correctionNote?.trim() || null,
        correctionChanged,
        'thumbnailUrl' in d,
        String(d.thumbnailUrl ?? '').trim(),
        nextAccessType,
        d.originalPricePaise !== undefined ? Math.max(0, Math.round(Number(d.originalPricePaise || 0))) : null,
        nextPricePaise,
        'validityDays' in d,
        d.validityDays ? Math.max(1, Math.round(Number(d.validityDays))) : null,
        'validityLabel' in d,
        String(d.validityLabel ?? '').trim(),
      ],
    );
    await this.audit(u, 'current_affairs.update', 'current_affairs', id, { status: row.status, title: row.title, accessType: row.accessType, pricePaise: row.pricePaise }, existing);
    return row;
  }
  @Delete('current-affairs/:id')
  async deleteCA(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(`DELETE FROM current_affairs WHERE id = $1 RETURNING id, title`, [id]);
    if (!row) throw new NotFoundException('Current affairs article not found');
    await this.audit(u, 'current_affairs.delete', 'current_affairs', id, undefined, row);
    return { ok: true, id };
  }

  // Government Job Updates — Full CRUD
  @Get('jobs')
  adminJobs(@Query('status') status?: string, @Query('search') search?: string) {
    return this.db.query(
      `SELECT j.id, j.exam_id AS "examId", e.name AS "examName", j.title, j.organization,
              j.vacancies, j.eligibility, j.state, j.qualification, j.department,
              j.job_category AS "jobCategory", j.age_limit AS "ageLimit",
              j.application_fee AS "applicationFee", j.apply_start AS "applyStart",
              j.apply_end AS "applyEnd", j.admit_card_date AS "admitCardDate",
              j.exam_date AS "examDate", j.result_date AS "resultDate",
              j.official_url AS "officialUrl", j.notification_pdf_url AS "notificationPdfUrl",
              j.status, j.created_at AS "createdAt", j.updated_at AS "updatedAt"
       FROM job_notifications j
       LEFT JOIN exams e ON e.id = j.exam_id
       WHERE ($1::text IS NULL OR j.status = $1)
         AND ($2::text IS NULL OR j.title ILIKE '%' || $2 || '%' OR j.organization ILIKE '%' || $2 || '%')
       ORDER BY j.created_at DESC LIMIT 250`,
      [status || null, search?.trim() || null],
    );
  }
  @Post('jobs')
  async addJob(@Body() d: any, @CurrentUser() u: AuthUser) {
    const title = String(d.title || '').trim();
    const org = String(d.organization || '').trim();
    if (!title || !org) throw new BadRequestException('Title and organization are required');
    const status = ['open', 'closed', 'draft'].includes(d.status) ? d.status : 'open';
    const [row] = await this.db.query(
      `INSERT INTO job_notifications (
         exam_id, title, organization, vacancies, eligibility, state, qualification, department,
         job_category, age_limit, application_fee, apply_start, apply_end, admit_card_date,
         exam_date, result_date, official_url, notification_pdf_url, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING id, title, organization, status`,
      [
        d.examId || null, title, org, d.vacancies?.trim() || null, d.eligibility?.trim() || null,
        d.state?.trim() || null, d.qualification?.trim() || null, d.department?.trim() || null,
        d.jobCategory || 'central', d.ageLimit?.trim() || null, d.applicationFee?.trim() || null,
        d.applyStart || null, d.applyEnd || null, d.admitCardDate || null,
        d.examDate || null, d.resultDate || null, d.officialUrl?.trim() || null,
        d.notificationPdfUrl?.trim() || null, status,
      ],
    );
    await this.audit(u, 'job.create', 'job_notifications', row.id, { title, org, status });
    return row;
  }
  @Patch('jobs/:id')
  async patchJob(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [existing] = await this.db.query(`SELECT id, title, status FROM job_notifications WHERE id = $1`, [id]);
    if (!existing) throw new NotFoundException('Job notification not found');
    const status = d.status !== undefined && ['open', 'closed', 'draft'].includes(d.status) ? d.status : null;
    const [row] = await this.db.query(
      `UPDATE job_notifications SET
         exam_id = CASE WHEN $2::boolean THEN $3 ELSE exam_id END,
         title = coalesce($4, title),
         organization = coalesce($5, organization),
         vacancies = CASE WHEN $6::boolean THEN $7 ELSE vacancies END,
         eligibility = CASE WHEN $8::boolean THEN $9 ELSE eligibility END,
         apply_start = CASE WHEN $10::boolean THEN $11::date ELSE apply_start END,
         apply_end = CASE WHEN $12::boolean THEN $13::date ELSE apply_end END,
         official_url = CASE WHEN $14::boolean THEN $15 ELSE official_url END,
         status = coalesce($16, status),
         state = CASE WHEN $17::boolean THEN $18 ELSE state END,
         qualification = CASE WHEN $19::boolean THEN $20 ELSE qualification END,
         department = CASE WHEN $21::boolean THEN $22 ELSE department END,
         job_category = coalesce($23, job_category),
         age_limit = CASE WHEN $24::boolean THEN $25 ELSE age_limit END,
         application_fee = CASE WHEN $26::boolean THEN $27 ELSE application_fee END,
         admit_card_date = CASE WHEN $28::boolean THEN $29::date ELSE admit_card_date END,
         exam_date = CASE WHEN $30::boolean THEN $31::date ELSE exam_date END,
         result_date = CASE WHEN $32::boolean THEN $33::date ELSE result_date END,
         notification_pdf_url = CASE WHEN $34::boolean THEN $35 ELSE notification_pdf_url END,
         updated_at = now()
       WHERE id = $1
       RETURNING id, title, organization, status`,
      [
        id,
        d.examId !== undefined, d.examId || null,
        d.title !== undefined ? String(d.title).trim() : null,
        d.organization !== undefined ? String(d.organization).trim() : null,
        d.vacancies !== undefined, d.vacancies?.trim() || null,
        d.eligibility !== undefined, d.eligibility?.trim() || null,
        d.applyStart !== undefined, d.applyStart || null,
        d.applyEnd !== undefined, d.applyEnd || null,
        d.officialUrl !== undefined, d.officialUrl?.trim() || null,
        status,
        d.state !== undefined, d.state?.trim() || null,
        d.qualification !== undefined, d.qualification?.trim() || null,
        d.department !== undefined, d.department?.trim() || null,
        d.jobCategory || null,
        d.ageLimit !== undefined, d.ageLimit?.trim() || null,
        d.applicationFee !== undefined, d.applicationFee?.trim() || null,
        d.admitCardDate !== undefined, d.admitCardDate || null,
        d.examDate !== undefined, d.examDate || null,
        d.resultDate !== undefined, d.resultDate || null,
        d.notificationPdfUrl !== undefined, d.notificationPdfUrl?.trim() || null,
      ],
    );
    await this.audit(u, 'job.update', 'job_notifications', id, row, existing);
    return row;
  }
  @Delete('jobs/:id')
  async deleteJob(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(`DELETE FROM job_notifications WHERE id = $1 RETURNING id, title`, [id]);
    if (!row) throw new NotFoundException('Job notification not found');
    await this.audit(u, 'job.delete', 'job_notifications', id, undefined, row);
    return { ok: true, id };
  }

  // Live Classes — Full Admin CRUD (Schedule, Stream Link, Recording Replay Link)
  @Get('live-classes')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  adminLiveClasses(
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('courseId') courseId?: string,
  ) {
    return this.db.query(
      `SELECT lc.id, lc.title, lc.description,
              lc.batch_id AS "batchId", b.name AS "batchName",
              coalesce(lc.course_id, b.course_id) AS "courseId", c.title AS "courseTitle",
              lc.teacher_id AS "teacherId", t.full_name AS "teacherName",
              lc.access_type AS "accessType",
              lc.provider, lc.room_name AS "roomName", lc.meeting_reference AS "meetingReference",
              lc.starts_at AS "startsAt", lc.ends_at AS "endsAt",
              lc.recording_url_key AS "recordingUrlKey", lc.recording_enabled AS "recordingEnabled",
              lc.status, lc.created_at AS "createdAt"
       FROM live_classes lc
       JOIN batches b ON b.id = lc.batch_id
       LEFT JOIN courses c ON c.id = coalesce(lc.course_id, b.course_id)
       LEFT JOIN users t ON t.id = lc.teacher_id
       WHERE ($1::text IS NULL OR lc.status = $1)
         AND ($2::text IS NULL OR lc.title ILIKE '%' || $2 || '%' OR coalesce(c.title,'') ILIKE '%' || $2 || '%')
         AND ($3::uuid IS NULL OR coalesce(lc.course_id, b.course_id) = $3::uuid)
       ORDER BY lc.starts_at DESC LIMIT 250`,
      [status || null, search?.trim() || null, courseId || null],
    );
  }
  @Post('live-classes')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async addLiveClass(@Body() d: any, @CurrentUser() u: AuthUser) {
    const title = String(d.title || '').trim();
    if (!title) throw new BadRequestException('Live class title is required');
    if (!d.startsAt) throw new BadRequestException('Start date & time is required');
    const startsAtDate = new Date(d.startsAt);
    if (Number.isNaN(startsAtDate.getTime())) throw new BadRequestException('Invalid start date & time');

    let batchId: string | null = d.batchId || null;
    let courseId: string | null = d.courseId || null;
    if (!batchId && courseId) {
      const [existingBatch] = await this.db.query(
        `SELECT id FROM batches WHERE course_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [courseId],
      );
      if (existingBatch) {
        batchId = existingBatch.id;
      } else {
        const [course] = await this.db.query(`SELECT title FROM courses WHERE id = $1`, [courseId]);
        if (!course) throw new BadRequestException('Selected course not found');
        const [newBatch] = await this.db.query(
          `INSERT INTO batches (course_id, teacher_id, name) VALUES ($1,$2,$3) RETURNING id`,
          [courseId, d.teacherId || u.id, `${course.title} — Live Batch`],
        );
        batchId = newBatch.id;
      }
    }
    if (!batchId) {
      throw new BadRequestException('Please select a Course or Batch to schedule this live class.');
    }
    if (!courseId) {
      const [b] = await this.db.query(`SELECT course_id FROM batches WHERE id = $1`, [batchId]);
      courseId = b?.course_id || null;
    }

    const status = ['scheduled', 'live', 'completed', 'cancelled'].includes(d.status) ? d.status : 'scheduled';
    const provider = ['livekit', 'youtube', 'zoom', 'external'].includes(d.provider) ? d.provider : 'livekit';
    const accessType = ['free', 'paid', 'pass'].includes(String(d.accessType || '').toLowerCase()) ? String(d.accessType).toLowerCase() : 'paid';
    const endsAtIso = d.endsAt && !Number.isNaN(new Date(d.endsAt).getTime()) ? new Date(d.endsAt).toISOString() : null;
    const [row] = await this.db.query(
      `INSERT INTO live_classes
         (batch_id, course_id, teacher_id, title, description, provider, room_name, meeting_reference,
          starts_at, ends_at, recording_url_key, recording_enabled, status, access_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING id, title, access_type AS "accessType", status, starts_at AS "startsAt"`,
      [
        batchId,
        courseId,
        d.teacherId || u.id,
        title,
        d.description?.trim() || null,
        provider,
        d.roomName?.trim() || `class-${Date.now().toString(36)}`,
        d.meetingReference?.trim() || null,
        startsAtDate.toISOString(),
        endsAtIso,
        d.recordingUrlKey?.trim() || null,
        Boolean(d.recordingEnabled),
        status,
        accessType,
      ],
    );
    await this.audit(u, 'live_class.create', 'live_classes', row.id, { title, status, provider });
    return row;
  }
  @Patch('live-classes/:id')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  async patchLiveClass(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [existing] = await this.db.query(`SELECT id, title, status FROM live_classes WHERE id = $1`, [id]);
    if (!existing) throw new NotFoundException('Live class not found');
    const status = d.status !== undefined && ['scheduled', 'live', 'completed', 'cancelled'].includes(d.status) ? d.status : null;
    const provider = d.provider !== undefined && ['livekit', 'youtube', 'zoom', 'external'].includes(d.provider) ? d.provider : null;
    const accessType = d.accessType !== undefined && ['free', 'paid', 'pass'].includes(String(d.accessType).toLowerCase())
      ? String(d.accessType).toLowerCase()
      : null;
    const startsAtIso = d.startsAt && !Number.isNaN(new Date(d.startsAt).getTime()) ? new Date(d.startsAt).toISOString() : null;
    const endsAtIso = d.endsAt && !Number.isNaN(new Date(d.endsAt).getTime()) ? new Date(d.endsAt).toISOString() : null;
    const [row] = await this.db.query(
      `UPDATE live_classes SET
         title = coalesce($2, title),
         description = CASE WHEN $3::boolean THEN $4 ELSE description END,
         teacher_id = coalesce($5, teacher_id),
         provider = coalesce($6, provider),
         room_name = CASE WHEN $7::boolean THEN $8 ELSE room_name END,
         meeting_reference = CASE WHEN $9::boolean THEN $10 ELSE meeting_reference END,
         starts_at = coalesce($11::timestamptz, starts_at),
         ends_at = CASE WHEN $12::boolean THEN $13::timestamptz ELSE ends_at END,
         recording_url_key = CASE WHEN $14::boolean THEN $15 ELSE recording_url_key END,
         recording_enabled = coalesce($16, recording_enabled),
         status = coalesce($17, status),
         access_type = coalesce($18, access_type),
         updated_at = now()
       WHERE id = $1
       RETURNING id, title, access_type AS "accessType", status, starts_at AS "startsAt"`,
      [
        id,
        d.title !== undefined ? String(d.title).trim() : null,
        d.description !== undefined, d.description?.trim() || null,
        d.teacherId || null,
        provider,
        d.roomName !== undefined, d.roomName?.trim() || null,
        d.meetingReference !== undefined, d.meetingReference?.trim() || null,
        startsAtIso,
        d.endsAt !== undefined, endsAtIso,
        d.recordingUrlKey !== undefined, d.recordingUrlKey?.trim() || null,
        d.recordingEnabled !== undefined ? Boolean(d.recordingEnabled) : null,
        status,
        accessType,
      ],
    );
    await this.audit(u, 'live_class.update', 'live_classes', id, row, existing);
    return row;
  }
  @Delete('live-classes/:id')
  async deleteLiveClass(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(`DELETE FROM live_classes WHERE id = $1 RETURNING id, title`, [id]);
    if (!row) throw new NotFoundException('Live class not found');
    await this.audit(u, 'live_class.delete', 'live_classes', id, undefined, row);
    return { ok: true, id };
  }

  @Get('doubts') adminDoubts() {
    return this.db.query(`SELECT d.id, u.full_name AS "studentName", d.subject_label AS "subjectLabel", d.body, d.status, t.full_name AS "assigneeName", d.created_at AS "createdAt" FROM doubts d JOIN users u ON u.id = d.user_id LEFT JOIN users t ON t.id = d.assignee_id ORDER BY d.created_at DESC LIMIT 200`);
  }

  @Get('support-tickets') tickets() {
    return this.db.query(`SELECT t.id, u.full_name AS "studentName", u.email, t.subject, t.message, t.status, t.created_at AS "createdAt" FROM support_tickets t JOIN users u ON u.id = t.user_id ORDER BY t.created_at DESC LIMIT 200`);
  }
  @Patch('support-tickets/:id') async patchTicket(@Param('id', ParseUUIDPipe) id: string, @Body() d: { status: string }, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE support_tickets SET status = $2 WHERE id = $1`, [id, d.status]);
    await this.audit(u, 'ticket.status', 'support_tickets', id, d); return { ok: true };
  }

  @Get('inquiries') inquiries() {
    return this.db.query(`SELECT id, full_name AS "fullName", email, mobile, subject, order_ref AS "orderRef", status, created_at AS "createdAt" FROM contact_inquiries ORDER BY created_at DESC LIMIT 200`);
  }
  @Patch('inquiries/:id') async patchInquiry(@Param('id', ParseUUIDPipe) id: string, @Body() d: { status: string; adminNote?: string }, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE contact_inquiries SET status = $2, admin_note = COALESCE($3, admin_note), updated_at = now() WHERE id = $1`, [id, d.status, d.adminNote ?? null]);
    await this.audit(u, 'inquiry.status', 'contact_inquiries', id, d); return { ok: true };
  }

  @Get('career-applications') careerApps() {
    return this.db.query(`SELECT id, full_name AS "fullName", email, mobile, role_applied AS "roleApplied", experience_years AS "experienceYears", portfolio_url AS "portfolioUrl", status, created_at AS "createdAt" FROM career_applications ORDER BY created_at DESC LIMIT 200`);
  }
  @Patch('career-applications/:id') async patchCareerApp(@Param('id', ParseUUIDPipe) id: string, @Body() d: { status: string }, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE career_applications SET status = $2, updated_at = now() WHERE id = $1`, [id, d.status]);
    await this.audit(u, 'career_application.status', 'career_applications', id, d); return { ok: true };
  }

  @Get('referrals') referrals() {
    return this.db.query(`SELECT r.id, r.code_used AS "codeUsed", r.status, r.reward_paise AS "rewardPaise", r.fraud_flag AS "fraudFlag", r.created_at AS "createdAt", u1.full_name AS "referrerName", u2.full_name AS "refereeName" FROM referrals r JOIN users u1 ON u1.id = r.referrer_id JOIN users u2 ON u2.id = r.referee_id ORDER BY r.created_at DESC LIMIT 200`);
  }

  @Get('selections') selections() { return this.db.query(`SELECT id, student_name AS "studentName", year, rank_label AS "rankLabel", post_name AS "postName", consent_verified AS "consentVerified", status FROM selections ORDER BY year DESC LIMIT 200`); }
  @Post('selections') async addSelection(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (d.status === 'published' && !d.consentVerified) {
      throw new BadRequestException('Written student consent must be verified before publishing a selection (SEL-003)');
    }
    const [row] = await this.db.query(`INSERT INTO selections (exam_id, student_name, year, rank_label, post_name, testimonial, consent_verified, status, verified_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [d.examId ?? null, d.studentName, d.year, d.rankLabel ?? null, d.postName ?? null, d.testimonial ?? null, Boolean(d.consentVerified), d.status || 'draft', d.consentVerified ? u.id : null]);
    await this.audit(u, 'selection.create', 'selections', row.id, d); return row;
  }

  @Get('cms') cms() { return this.db.query(`SELECT id, slug, title, language, version, status, updated_at AS "updatedAt" FROM cms_pages ORDER BY slug`); }
  @Post('cms') async upsertCms(@Body() d: { slug: string; title: string; body: string; status?: string }, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `INSERT INTO cms_pages (slug, title, body, status, updated_by) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (slug) DO UPDATE SET title=$2, body=$3, status=$4, version=cms_pages.version+1, updated_by=$5, updated_at=now()
       RETURNING id, slug, version`,
      [d.slug.toLowerCase(), d.title, d.body, d.status || 'published', u.id],
    );
    await this.audit(u, 'cms.upsert', 'cms_pages', row.id, { slug: d.slug }); return row;
  }

  @Get('seo') seo() { return this.db.query(`SELECT path, title, description, canonical_url AS "canonicalUrl", updated_at AS "updatedAt" FROM seo_meta ORDER BY path`); }
  @Post('seo') async upsertSeo(@Body() d: { path: string; title: string; description?: string; canonicalUrl?: string }) {
    await this.db.query(
      `INSERT INTO seo_meta (path, title, description, canonical_url, updated_at) VALUES ($1,$2,$3,$4,now())
       ON CONFLICT (path) DO UPDATE SET title=$2, description=$3, canonical_url=$4, updated_at=now()`,
      [d.path, d.title, d.description ?? null, d.canonicalUrl ?? null],
    );
    return { ok: true };
  }

  @Get('banners') banners() { return this.db.query(`SELECT id, title, subtitle, image_url AS "imageUrl", link_url AS "linkUrl", placement, is_active AS "isActive", position FROM banners ORDER BY position`); }
  @Delete('banners/:id') async delBanner(@Param('id', ParseUUIDPipe) id: string) { await this.db.query(`DELETE FROM banners WHERE id = $1`, [id]); return { ok: true }; }

  @Get('audit-logs')
  @Roles('admin', 'super_admin')
  auditLogs() {
    return this.db.query(
      `SELECT al.id, al.action, al.entity, al.entity_id AS "entityId", al.before_data AS "beforeData",
              al.after_data AS "afterData", al.meta, al.created_at AS "createdAt", u.full_name AS "actorName", u.email AS "actorEmail"
       FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id
       ORDER BY al.created_at DESC LIMIT 250`,
    );
  }

  @Get('test-series')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  adminTestSeries() {
    return this.db.query(`SELECT ts.id, ts.title, ts.category, ts.access_type AS "accessType", ts.discount_price_paise AS "discountPricePaise", ts.is_published AS "isPublished", e.name AS "examName", (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id) AS "testsCount" FROM test_series ts LEFT JOIN exams e ON e.id = ts.exam_id ORDER BY ts.created_at DESC LIMIT 200`);
  }

  @Get('tests')
  @Roles('admin', 'super_admin', 'content_manager', 'teacher')
  adminTests() {
    return this.db.query(`SELECT t.id, t.title, t.duration_min AS "durationMin", t.marks_per_question AS "marksPerQuestion", t.negative_marks AS "negativeMarks", t.test_type AS "testType", t.access_type AS "accessType", t.is_published AS "isPublished", ts.title AS "seriesTitle", (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount" FROM tests t JOIN test_series ts ON ts.id = t.series_id ORDER BY t.created_at DESC LIMIT 200`);
  }
}
