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

  // Content CRUD: Notes, Books, Current Affairs, Jobs, Banners, CMS, Selections, Support Tickets, Doubts, Audit Logs
  @Get('notes') adminNotes() { return this.db.query(`SELECT id, title, note_type AS "noteType", access_type AS "accessType", status, revised_at AS "revisedAt" FROM study_notes WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 200`); }
  @Post('notes') async addNote(@Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(`INSERT INTO study_notes (exam_id, subject_id, title, note_type, language, summary, body, access_type, status, author_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'published',$9) RETURNING id, title`, [d.examId ?? null, d.subjectId ?? null, d.title, d.noteType || 'notes', d.language || 'en', d.summary ?? null, d.body || '', d.accessType || 'free', u.id]);
    await this.audit(u, 'note.create', 'study_notes', row.id, { title: d.title }); return row;
  }

  @Get('books') adminBooks() { return this.db.query(`SELECT id, title, author, pages, access_type AS "accessType", status FROM books WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 200`); }
  @Post('books') async addBook(@Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(`INSERT INTO books (exam_id, subject_id, title, author, description, pages, access_type, price_paise, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'published') RETURNING id, title`, [d.examId ?? null, d.subjectId ?? null, d.title, d.author ?? null, d.description ?? null, Number(d.pages || 0), d.accessType || 'free', Number(d.pricePaise || 0)]);
    await this.audit(u, 'book.create', 'books', row.id, { title: d.title }); return row;
  }

  @Get('current-affairs') adminCA() { return this.db.query(`SELECT id, category, title, published_on AS "publishedOn", status FROM current_affairs ORDER BY published_on DESC LIMIT 200`); }
  @Post('current-affairs') async addCA(@Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(`INSERT INTO current_affairs (category, title, summary, body, language, source_url, published_on, status) VALUES ($1,$2,$3,$4,$5,$6,coalesce($7::date, CURRENT_DATE),'published') RETURNING id, title`, [d.category, d.title, d.summary ?? null, d.body, d.language || 'en', d.sourceUrl ?? null, d.publishedOn ?? null]);
    await this.audit(u, 'current_affairs.create', 'current_affairs', row.id, { title: d.title }); return row;
  }

  @Get('jobs') adminJobs() { return this.db.query(`SELECT id, title, organization, vacancies, apply_end AS "applyEnd", status FROM job_notifications ORDER BY created_at DESC LIMIT 200`); }
  @Post('jobs') async addJob(@Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(`INSERT INTO job_notifications (exam_id, title, organization, vacancies, eligibility, apply_end, official_url, status) VALUES ($1,$2,$3,$4,$5,$6,$7,'open') RETURNING id, title`, [d.examId ?? null, d.title, d.organization, d.vacancies ?? null, d.eligibility ?? null, d.applyEnd ?? null, d.officialUrl ?? null]);
    await this.audit(u, 'job.create', 'job_notifications', row.id, { title: d.title }); return row;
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

  @Get('test-series') adminTestSeries() {
    return this.db.query(`SELECT ts.id, ts.title, ts.category, ts.access_type AS "accessType", ts.discount_price_paise AS "discountPricePaise", ts.is_published AS "isPublished", e.name AS "examName", (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id) AS "testsCount" FROM test_series ts LEFT JOIN exams e ON e.id = ts.exam_id ORDER BY ts.created_at DESC LIMIT 200`);
  }

  @Get('tests') adminTests() {
    return this.db.query(`SELECT t.id, t.title, t.duration_min AS "durationMin", t.marks_per_question AS "marksPerQuestion", t.negative_marks AS "negativeMarks", t.test_type AS "testType", t.access_type AS "accessType", t.is_published AS "isPublished", ts.title AS "seriesTitle", (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount" FROM tests t JOIN test_series ts ON ts.id = t.series_id ORDER BY t.created_at DESC LIMIT 200`);
  }
}
