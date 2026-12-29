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
import { IsInt, IsOptional, IsString, IsUUID, Max, Min, MinLength } from 'class-validator';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, OptionalAuthGuard } from '../../common/auth';
import { EntitlementService } from '../../common/entitlement.service';

class PracticeAnswerDto {
  @IsUUID() questionId: string;
  @IsString() answer: string;
  @IsOptional() @IsInt() @Min(0) timeMs?: number;
}

class ReportQuestionDto {
  @IsUUID() questionId: string;
  @IsString() @MinLength(3) reason: string;
  @IsOptional() @IsString() details?: string;
}

@Controller()
export class CatalogueController {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  @Get('health')
  async health() {
    let dbOk = false;
    try {
      await this.db.query('SELECT 1');
      dbOk = true;
    } catch {
      dbOk = false;
    }
    return {
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'unreachable',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('system/integrations')
  integrations() {
    const check = (configured: boolean, envVars: string[], label: string) => ({
      label,
      status: configured ? 'configured' : 'pending_credentials',
      requiredEnvVars: envVars,
    });
    return {
      razorpay: check(
        Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'],
        'Razorpay (Web Payments)',
      ),
      apple_iap: check(
        Boolean(process.env.APPLE_IAP_ISSUER_ID && process.env.APPLE_IAP_PRIVATE_KEY),
        ['APPLE_IAP_BUNDLE_ID', 'APPLE_IAP_ISSUER_ID', 'APPLE_IAP_KEY_ID', 'APPLE_IAP_PRIVATE_KEY'],
        'Apple In-App Purchase (StoreKit 2)',
      ),
      google_play: check(
        Boolean(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_PLAY_PACKAGE_NAME),
        ['GOOGLE_PLAY_PACKAGE_NAME', 'GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'],
        'Google Play Billing',
      ),
      google_oauth: check(Boolean(process.env.GOOGLE_CLIENT_ID), ['GOOGLE_CLIENT_ID'], 'Google OAuth'),
      apple_oauth: check(Boolean(process.env.APPLE_CLIENT_ID), ['APPLE_CLIENT_ID'], 'Sign in with Apple'),
      s3_storage: check(
        Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY),
        ['S3_BUCKET', 'S3_REGION', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'],
        'Object Storage (S3 / R2)',
      ),
      livekit: check(
        Boolean(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET),
        ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'],
        'LiveKit (Live Classes)',
      ),
      fcm: check(Boolean(process.env.FCM_SERVICE_ACCOUNT_JSON), ['FCM_SERVICE_ACCOUNT_JSON'], 'Firebase Cloud Messaging'),
      msg91: check(
        Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID),
        ['MSG91_AUTH_KEY', 'MSG91_TEMPLATE_ID'],
        'MSG91 (SMS / OTP)',
      ),
      email: check(
        Boolean(process.env.SMTP_HOST || process.env.SES_FROM_EMAIL),
        ['SES_REGION', 'SES_FROM_EMAIL', 'SMTP_HOST'],
        'Email (SES / SMTP)',
      ),
      redis: check(Boolean(process.env.REDIS_URL), ['REDIS_URL'], 'Redis (Distributed Cache & Queues)'),
    };
  }

  @Get('home')
  @UseGuards(OptionalAuthGuard)
  async home(@CurrentUser() u?: AuthUser, @Query('examSlug') examSlug?: string) {
    const [categories, exams, banners, testSeries, courses, jobs, affairs, selections] = await Promise.all([
      this.db.query(`SELECT id, name, slug, icon FROM exam_categories WHERE is_active ORDER BY sort_order, name LIMIT 12`),
      this.db.query(
        `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.is_popular AS "isPopular",
                e.is_upcoming AS "isUpcoming", e.exam_date AS "examDate", ec.name AS "categoryName"
         FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
         WHERE e.status = 'active' AND e.deleted_at IS NULL
         ORDER BY e.is_popular DESC, e.sort_order ASC LIMIT 24`,
      ),
      this.db.query(
        `SELECT id, title, subtitle, cta_label AS "ctaLabel", image_url AS "imageUrl", link_url AS "linkUrl"
         FROM banners WHERE is_active = true ORDER BY position ASC LIMIT 6`,
      ),
      this.db.query(
        `SELECT ts.id, ts.title, ts.description, ts.access_type AS "accessType",
                ts.original_price_paise AS "originalPricePaise", ts.discount_price_paise AS "discountPricePaise",
                (SELECT count(*)::int FROM tests t WHERE t.series_id = ts.id AND t.is_published) AS "testsCount"
         FROM test_series ts
         WHERE ts.is_published = true
         ORDER BY ts.is_featured DESC, ts.created_at DESC LIMIT 8`,
      ),
      this.db.query(
        `SELECT id, title, description, price_paise AS "pricePaise", thumbnail_url AS "thumbnailUrl"
         FROM courses WHERE is_published = true ORDER BY created_at DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT id, title, organization, vacancies, apply_end AS "applyEnd", official_url AS "officialUrl", status
         FROM job_notifications ORDER BY created_at DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT id, category, title, summary, published_on AS "publishedOn"
         FROM current_affairs WHERE status = 'published' ORDER BY published_on DESC LIMIT 6`,
      ),
      this.db.query(
        `SELECT id, student_name AS "studentName", year, rank_label AS "rankLabel", post_name AS "postName", testimonial
         FROM selections WHERE status = 'published' AND consent_verified = true ORDER BY year DESC LIMIT 4`,
      ),
    ]);

    let passStatus: any = { state: 'guest', daysLeft: 0 };
    let recentAttempts: any[] = [];
    if (u) {
      const active = await this.entitlements.getActiveEntitlements(u.id);
      if (active.length) {
        const endMs = new Date(active[0].endsAt).getTime();
        const daysLeft = Math.max(0, Math.ceil((endMs - Date.now()) / 86400_000));
        passStatus = { state: daysLeft <= 7 ? 'expiring' : 'active', daysLeft, endsAt: active[0].endsAt };
      } else {
        const [past] = await this.db.query(
          `SELECT ends_at FROM subscriptions WHERE user_id = $1 ORDER BY ends_at DESC LIMIT 1`,
          [u.id],
        );
        passStatus = past ? { state: 'expired', endsAt: past.ends_at, daysLeft: 0 } : { state: 'never', daysLeft: 0 };
      }
      recentAttempts = await this.db.query(
        `SELECT a.id, t.title, a.score, a.accuracy, a.status, a.test_id AS "testId", a.started_at AS "startedAt"
         FROM test_attempts a JOIN tests t ON t.id = a.test_id
         WHERE a.user_id = $1 ORDER BY a.started_at DESC LIMIT 5`,
        [u.id],
      );
    }

    return {
      examSlug: examSlug || null,
      passStatus,
      categories,
      exams,
      banners,
      recommendedTestSeries: testSeries,
      recommendedCourses: courses,
      jobNotifications: jobs,
      currentAffairs: affairs,
      selections,
      recentAttempts,
    };
  }

  @Get('search')
  async search(@Query('q') raw = '') {
    const q = raw.trim();
    if (q.length < 2) return { exams: [], testSeries: [], courses: [], notes: [], books: [], currentAffairs: [] };
    const like = `%${q}%`;
    const [exams, testSeries, courses, notes, books, currentAffairs] = await Promise.all([
      this.db.query(`SELECT id, name, slug FROM exams WHERE status='active' AND name ILIKE $1 LIMIT 6`, [like]),
      this.db.query(`SELECT id, title, access_type AS "accessType" FROM test_series WHERE is_published AND title ILIKE $1 LIMIT 6`, [like]),
      this.db.query(`SELECT id, title, price_paise AS "pricePaise" FROM courses WHERE is_published AND title ILIKE $1 LIMIT 6`, [like]),
      this.db.query(`SELECT id, title, note_type AS "noteType" FROM study_notes WHERE status='published' AND title ILIKE $1 LIMIT 6`, [like]),
      this.db.query(`SELECT id, title, author FROM books WHERE status='published' AND title ILIKE $1 LIMIT 6`, [like]),
      this.db.query(`SELECT id, title, category FROM current_affairs WHERE status='published' AND title ILIKE $1 LIMIT 6`, [like]),
    ]);
    return { exams, testSeries, courses, notes, books, currentAffairs };
  }

  @Get('exams/categories')
  categories() {
    return this.db.query(`SELECT id, name, slug, description, icon FROM exam_categories WHERE is_active ORDER BY sort_order, name`);
  }

  @Get('exams')
  exams(@Query('categorySlug') cat?: string) {
    return this.db.query(
      `SELECT e.id, e.name, e.slug, e.short_name AS "shortName", e.description, e.languages,
              e.pattern, e.is_popular AS "isPopular", e.is_upcoming AS "isUpcoming", e.exam_date AS "examDate",
              ec.name AS "categoryName", ec.slug AS "categorySlug"
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.status = 'active' AND e.deleted_at IS NULL AND ($1::text IS NULL OR ec.slug = $1)
       ORDER BY e.sort_order, e.name`,
      [cat || null],
    );
  }

  @Get('exams/:slug')
  async examDetail(@Param('slug') slug: string) {
    const [exam] = await this.db.query(
      `SELECT e.*, ec.name AS "categoryName" FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.slug = $1 AND e.deleted_at IS NULL`,
      [slug],
    );
    if (!exam) throw new NotFoundException('Exam not found');
    const [series, subjects, pyp] = await Promise.all([
      this.db.query(
        `SELECT id, title, access_type AS "accessType", original_price_paise AS "originalPricePaise",
                discount_price_paise AS "discountPricePaise"
         FROM test_series WHERE exam_id = $1 AND is_published = true`,
        [exam.id],
      ),
      this.db.query(
        `SELECT s.id, s.name, s.code FROM exam_subject_map m JOIN exam_subjects s ON s.id = m.subject_id WHERE m.exam_id = $1`,
        [exam.id],
      ),
      this.db.query(`SELECT id, title, year, shift, is_memory_based AS "isMemoryBased", test_id AS "testId" FROM pyp_papers WHERE exam_id = $1 ORDER BY year DESC`, [exam.id]),
    ]);
    return { ...exam, testSeries: series, subjects, previousYearPapers: pyp };
  }

  @Get('subjects')
  subjects() {
    return this.db.query(`SELECT id, name, code, description FROM exam_subjects ORDER BY name`);
  }

  @Get('topics')
  topics(@Query('subjectId') subjectId?: string) {
    return this.db.query(
      `SELECT id, subject_id AS "subjectId", parent_id AS "parentId", name, sort_order AS "sortOrder"
       FROM topic_nodes WHERE ($1::uuid IS NULL OR subject_id = $1::uuid) ORDER BY sort_order, name`,
      [subjectId || null],
    );
  }

  @Get('pyp')
  pyp(@Query('examId') examId?: string, @Query('year') year?: string) {
    return this.db.query(
      `SELECT p.id, p.title, p.year, p.shift, p.exam_date AS "examDate", p.source,
              p.is_memory_based AS "isMemoryBased", p.access_type AS "accessType", p.test_id AS "testId",
              e.name AS "examName", e.slug AS "examSlug"
       FROM pyp_papers p JOIN exams e ON e.id = p.exam_id
       WHERE p.status = 'published'
         AND ($1::uuid IS NULL OR p.exam_id = $1::uuid)
         AND ($2::int IS NULL OR p.year = $2::int)
       ORDER BY p.year DESC, p.title ASC`,
      [examId || null, year ? Number(year) : null],
    );
  }

  @Get('quizzes')
  quizzes(@Query('type') type?: string) {
    return this.db.query(
      `SELECT t.id, t.title, t.duration_min AS "durationMin", t.marks_per_question AS "marksPerQuestion",
              t.negative_marks AS "negativeMarks", t.test_type AS "testType", t.quiz_date AS "quizDate",
              t.access_type AS "accessType", t.starts_at AS "startsAt", t.ends_at AS "endsAt",
              s.title AS "seriesTitle", s.category,
              (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount"
       FROM tests t JOIN test_series s ON s.id = t.series_id
       WHERE t.is_published = true
         AND ($1::text IS NULL OR t.test_type = $1)
         AND (t.test_type IN ('daily_quiz', 'current_affairs_quiz', 'gk_quiz', 'live_test') OR s.category IN ('free', 'practice'))
       ORDER BY t.quiz_date DESC NULLS LAST, t.created_at DESC
       LIMIT 50`,
      [type || null],
    );
  }

  // Practice Question Bank (PRAC-001..PRAC-006)
  @Get('practice/questions')
  @UseGuards(OptionalAuthGuard)
  async practiceQuestions(
    @Query('subjectId') subjectId?: string,
    @Query('topicId') topicId?: string,
    @Query('difficulty') difficulty?: string,
    @Query('limit') limitRaw?: string,
    @Query('lang') lang = 'en',
  ) {
    const limit = Math.min(100, Math.max(1, Number(limitRaw || 15)));
    const rows = await this.db.query(
      `SELECT qb.id, qb.code, qb.type, qb.difficulty, qb.subject_id AS "subjectId",
              qb.topic_id AS "topicId", s.name AS "subjectName", tn.name AS "topicName",
              qv.content, qv.marks, qv.negative_marks AS "negativeMarks"
       FROM question_bank qb
       JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
       LEFT JOIN exam_subjects s ON s.id = qb.subject_id
       LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
       WHERE qb.status = 'published' AND qb.deleted_at IS NULL
         AND ($1::uuid IS NULL OR qb.subject_id = $1::uuid)
         AND ($2::uuid IS NULL OR qb.topic_id = $2::uuid)
         AND ($3::int IS NULL OR qb.difficulty = $3::int)
       ORDER BY random() LIMIT $4`,
      [subjectId || null, topicId || null, difficulty ? Number(difficulty) : null, limit],
    );
    return rows.map((r) => {
      const c = r.content?.[lang] || r.content?.en || r.content || {};
      return {
        id: r.id,
        code: r.code,
        type: r.type,
        difficulty: r.difficulty,
        subjectName: r.subjectName,
        topicName: r.topicName,
        stem: c.stem || '',
        options: c.options || [],
        marks: Number(r.marks),
        negativeMarks: Number(r.negativeMarks),
      };
    });
  }

  @Post('practice/answer')
  @UseGuards(AuthGuard)
  async practiceAnswer(@CurrentUser() u: AuthUser, @Body() d: PracticeAnswerDto) {
    const hasUnlimited = await this.entitlements.hasEntitlement(u.id, 'practice.unlimited');
    if (!hasUnlimited) {
      const dailyLimit = Number(process.env.PRACTICE_DAILY_FREE_LIMIT || 25);
      const [cnt] = await this.db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM practice_answers
         WHERE user_id = $1 AND answered_date = (now() AT TIME ZONE 'Asia/Kolkata')::date`,
        [u.id],
      );
      if ((cnt?.n ?? 0) >= dailyLimit) {
        throw new ForbiddenException(
          `Daily free practice limit (${dailyLimit} questions) reached. Upgrade to Pass for unlimited practice.`,
        );
      }
    }

    const [q] = await this.db.query(
      `SELECT qb.id, qb.topic_id, qv.answer, qv.explanation
       FROM question_bank qb
       JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
       WHERE qb.id = $1`,
      [d.questionId],
    );
    if (!q) throw new NotFoundException('Question not found');
    const correctAnswer = String(q.answer?.value ?? q.answer ?? '');
    const isCorrect = d.answer.trim().toUpperCase() === correctAnswer.trim().toUpperCase();

    await this.db.tx(async (c) => {
      await c.query(
        `INSERT INTO practice_answers (user_id, question_id, topic_id, is_correct, time_ms)
         VALUES ($1,$2,$3,$4,$5)`,
        [u.id, q.id, q.topic_id ?? null, isCorrect, Number(d.timeMs || 0)],
      );
      if (q.topic_id) {
        await c.query(
          `INSERT INTO topic_stats (user_id, topic_id, attempted, correct, total_time_ms, updated_at)
           VALUES ($1,$2,1,$3,$4,now())
           ON CONFLICT (user_id, topic_id) DO UPDATE
             SET attempted = topic_stats.attempted + 1,
                 correct = topic_stats.correct + $3,
                 total_time_ms = topic_stats.total_time_ms + $4,
                 updated_at = now()`,
          [u.id, q.topic_id, isCorrect ? 1 : 0, Number(d.timeMs || 0)],
        );
      }
    });

    return {
      isCorrect,
      correctAnswer,
      explanation: q.explanation?.en || q.explanation?.text || q.explanation || '',
    };
  }

  @Get('practice/stats')
  @UseGuards(AuthGuard)
  async practiceStats(@CurrentUser() u: AuthUser) {
    const [today] = await this.db.query<{ attempted: number; correct: number }>(
      `SELECT count(*)::int AS attempted, count(*) FILTER (WHERE is_correct)::int AS correct
       FROM practice_answers
       WHERE user_id = $1 AND answered_date = (now() AT TIME ZONE 'Asia/Kolkata')::date`,
      [u.id],
    );
    const topics = await this.db.query(
      `SELECT ts.topic_id AS "topicId", tn.name AS "topicName", ts.attempted, ts.correct,
              round(100.0 * ts.correct / NULLIF(ts.attempted, 0), 1) AS accuracy
       FROM topic_stats ts JOIN topic_nodes tn ON tn.id = ts.topic_id
       WHERE ts.user_id = $1 ORDER BY accuracy ASC`,
      [u.id],
    );
    const hasUnlimited = await this.entitlements.hasEntitlement(u.id, 'practice.unlimited');
    const dailyLimit = hasUnlimited ? null : Number(process.env.PRACTICE_DAILY_FREE_LIMIT || 25);

    return {
      todayAttempted: today?.attempted ?? 0,
      todayCorrect: today?.correct ?? 0,
      dailyLimit,
      unlimited: hasUnlimited,
      weakTopics: topics.filter((t) => Number(t.attempted) >= 10 && Number(t.accuracy) < 50),
      strongTopics: topics.filter((t) => Number(t.attempted) >= 10 && Number(t.accuracy) >= 75),
      topics,
    };
  }

  @Post('question-reports')
  @UseGuards(AuthGuard)
  async reportQuestion(@CurrentUser() u: AuthUser, @Body() d: ReportQuestionDto) {
    await this.db.tx(async (c) => {
      await c.query(
        `INSERT INTO question_reports (question_id, user_id, reason, details) VALUES ($1,$2,$3,$4)`,
        [d.questionId, u.id, d.reason, d.details ?? null],
      );
      await c.query(
        `UPDATE question_bank
         SET report_count = report_count + 1,
             is_urgent = (report_count + 1 >= 5)
         WHERE id = $1`,
        [d.questionId],
      );
    });
    return { ok: true, message: 'Thank you. Our academic review team will verify this question.' };
  }
}
