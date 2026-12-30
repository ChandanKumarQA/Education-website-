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
import { AuthGuard, AuthUser, CurrentUser, OptionalAuthGuard, Roles } from '../../common/auth';
import { DbService } from '../../database/db.service';

@Controller('ecosystem')
export class EcosystemController {
  constructor(private db: DbService) {}

  // =========================================================================
  // 1. STUDY PLANNER & DAILY GOALS
  // =========================================================================
  @Get('planner')
  @UseGuards(AuthGuard)
  async getPlanner(@CurrentUser() u: AuthUser) {
    const [plans, tasks, todayPractice, todayLectures, logs, exams] = await Promise.all([
      this.db.query(
        `SELECT sp.id, sp.title, sp.exam_id AS "examId", e.name AS "examName",
                sp.target_exam_date AS "targetExamDate",
                sp.daily_questions_target AS "dailyQuestionsTarget",
                sp.daily_lectures_target AS "dailyLecturesTarget",
                sp.daily_minutes_target AS "dailyMinutesTarget",
                sp.plan_scope AS "planScope", sp.is_recommended AS "isRecommended",
                sp.is_active AS "isActive"
         FROM study_plans sp
         LEFT JOIN exams e ON e.id = sp.exam_id
         WHERE sp.user_id = $1 OR sp.is_recommended = true
         ORDER BY (sp.user_id = $1) DESC, sp.updated_at DESC`,
        [u.id],
      ),
      this.db.query(
        `SELECT st.id, st.plan_id AS "planId", st.subject_label AS "subjectLabel",
                st.chapter_label AS "chapterLabel", st.title, st.task_type AS "taskType",
                st.target_date AS "targetDate", st.planned_minutes AS "plannedMinutes",
                st.logged_minutes AS "loggedMinutes", st.is_completed AS "isCompleted",
                st.completed_at AS "completedAt"
         FROM study_tasks st
         WHERE st.user_id = $1
         ORDER BY st.is_completed ASC, st.target_date ASC, st.created_at DESC
         LIMIT 100`,
        [u.id],
      ),
      this.db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM practice_answers
         WHERE user_id = $1 AND answered_date = (now() AT TIME ZONE 'Asia/Kolkata')::date`,
        [u.id],
      ),
      this.db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM video_watch_history
         WHERE user_id = $1 AND completed = true AND last_watched_at::date = CURRENT_DATE`,
        [u.id],
      ),
      this.db.query<{ study_date: string; minutes_studied: number }>(
        `SELECT study_date::text, minutes_studied FROM study_logs
         WHERE user_id = $1 ORDER BY study_date DESC LIMIT 60`,
        [u.id],
      ),
      this.db.query(
        `SELECT id, name, short_name AS "shortName", exam_date AS "examDate"
         FROM exams WHERE status = 'active' AND deleted_at IS NULL ORDER BY name ASC`,
      ),
    ]);

    // Compute real streak from study_logs (days with minutes_studied > 0) or completed tasks
    const activeDates = new Set(logs.filter((l) => Number(l.minutes_studied) > 0).map((l) => l.study_date));
    let streakDays = 0;
    const cursor = new Date();
    for (let i = 0; i < 60; i++) {
      const iso = cursor.toISOString().slice(0, 10);
      if (activeDates.has(iso)) {
        streakDays++;
      } else if (i > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const todayLog = logs.find((l) => l.study_date === todayIso);
    const activePlan = plans.find((p: any) => !p.isRecommended && p.isActive) || plans[0] || null;
    const examDateStr = activePlan?.targetExamDate || null;
    const daysToExam = examDateStr
      ? Math.max(0, Math.ceil((new Date(examDateStr).getTime() - Date.now()) / 86_400_000))
      : null;

    return {
      activePlan,
      plans,
      tasks,
      exams,
      today: {
        questionsSolved: Number(todayPractice[0]?.n || 0),
        lecturesCompleted: Number(todayLectures[0]?.n || 0),
        minutesStudied: Number(todayLog?.minutes_studied || 0),
        streakDays,
        daysToExam,
      },
    };
  }

  @Post('planner/plans')
  @UseGuards(AuthGuard)
  async createPlan(@Body() d: any, @CurrentUser() u: AuthUser) {
    const title = String(d.title || '').trim();
    if (!title) throw new BadRequestException('Plan title is required');
    const isAdminRec = Boolean(d.isRecommended) && (u.role === 'admin' || u.role === 'super_admin');
    const [row] = await this.db.query(
      `INSERT INTO study_plans (
         user_id, exam_id, title, target_exam_date, daily_questions_target,
         daily_lectures_target, daily_minutes_target, plan_scope, is_recommended, is_active
       ) VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,true)
       RETURNING id, title`,
      [
        isAdminRec ? null : u.id,
        d.examId || null,
        title,
        d.targetExamDate || null,
        Math.max(0, Number(d.dailyQuestionsTarget ?? 30)),
        Math.max(0, Number(d.dailyLecturesTarget ?? 2)),
        Math.max(0, Number(d.dailyMinutesTarget ?? 120)),
        ['daily', 'weekly', 'monthly'].includes(d.planScope) ? d.planScope : 'daily',
        isAdminRec,
      ],
    );
    return row;
  }

  @Post('planner/tasks')
  @UseGuards(AuthGuard)
  async createTask(@Body() d: any, @CurrentUser() u: AuthUser) {
    const title = String(d.title || '').trim();
    if (!title) throw new BadRequestException('Task title is required');
    const [row] = await this.db.query(
      `INSERT INTO study_tasks (
         user_id, plan_id, subject_id, subject_label, chapter_label, title, task_type, target_date, planned_minutes
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,coalesce($8::date, CURRENT_DATE),$9)
       RETURNING id, title, target_date AS "targetDate", is_completed AS "isCompleted"`,
      [
        u.id,
        d.planId || null,
        d.subjectId || null,
        d.subjectLabel?.trim() || null,
        d.chapterLabel?.trim() || null,
        title,
        ['lecture', 'practice', 'test', 'revision', 'notes'].includes(d.taskType) ? d.taskType : 'practice',
        d.targetDate || null,
        Math.max(5, Number(d.plannedMinutes || 45)),
      ],
    );
    return row;
  }

  @Patch('planner/tasks/:id')
  @UseGuards(AuthGuard)
  async updateTask(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [existing] = await this.db.query(`SELECT * FROM study_tasks WHERE id = $1 AND user_id = $2`, [id, u.id]);
    if (!existing) throw new NotFoundException('Task not found');
    const completed = d.isCompleted !== undefined ? Boolean(d.isCompleted) : existing.is_completed;
    const [row] = await this.db.query(
      `UPDATE study_tasks SET
         is_completed = $2,
         completed_at = CASE WHEN $2 = true THEN COALESCE(completed_at, now()) ELSE NULL END,
         logged_minutes = COALESCE($3, logged_minutes)
       WHERE id = $1
       RETURNING id, is_completed AS "isCompleted", logged_minutes AS "loggedMinutes"`,
      [id, completed, d.loggedMinutes !== undefined ? Math.max(0, Number(d.loggedMinutes)) : null],
    );
    if (completed && !existing.is_completed) {
      const mins = Math.max(5, Number(d.loggedMinutes || existing.planned_minutes || 30));
      await this.db.query(
        `INSERT INTO study_logs (user_id, study_date, minutes_studied, updated_at)
         VALUES ($1, CURRENT_DATE, $2, now())
         ON CONFLICT (user_id, study_date) DO UPDATE SET
           minutes_studied = study_logs.minutes_studied + $2, updated_at = now()`,
        [u.id, mins],
      );
    }
    return row;
  }

  @Delete('planner/tasks/:id')
  @UseGuards(AuthGuard)
  async deleteTask(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`DELETE FROM study_tasks WHERE id = $1 AND user_id = $2`, [id, u.id]);
    return { ok: true };
  }

  @Post('planner/log-time')
  @UseGuards(AuthGuard)
  async logStudyTime(@Body() d: { minutes: number }, @CurrentUser() u: AuthUser) {
    const mins = Math.max(1, Math.min(720, Math.round(Number(d.minutes || 0))));
    const [row] = await this.db.query(
      `INSERT INTO study_logs (user_id, study_date, minutes_studied, updated_at)
       VALUES ($1, CURRENT_DATE, $2, now())
       ON CONFLICT (user_id, study_date) DO UPDATE SET
         minutes_studied = study_logs.minutes_studied + $2, updated_at = now()
       RETURNING study_date::text AS "studyDate", minutes_studied AS "minutesStudied"`,
      [u.id, mins],
    );
    return row;
  }

  // =========================================================================
  // 2. PERFORMANCE ANALYTICS & WEAK TOPIC RECOMMENDATIONS
  // =========================================================================
  @Get('analytics')
  @UseGuards(AuthGuard)
  async getAnalytics(@CurrentUser() u: AuthUser) {
    const [testStats, pracStats, recentTests, topicPerf, watchStats] = await Promise.all([
      this.db.query(
        `SELECT count(*)::int AS "testsAttempted",
                COALESCE(SUM(correct_count), 0)::int AS correct,
                COALESCE(SUM(wrong_count), 0)::int AS wrong,
                COALESCE(round(avg(accuracy), 1), 0)::float AS "avgAccuracy"
         FROM test_attempts WHERE user_id = $1 AND status = 'submitted'`,
        [u.id],
      ),
      this.db.query(
        `SELECT count(*)::int AS "setsAttempted",
                COALESCE(SUM(correct_count), 0)::int AS correct,
                COALESCE(SUM(incorrect_count), 0)::int AS incorrect,
                COALESCE(SUM(skipped_count), 0)::int AS skipped,
                COALESCE(SUM(time_taken_sec), 0)::int AS "totalTimeSec",
                COALESCE(round(avg(accuracy), 1), 0)::float AS "avgAccuracy"
         FROM practice_attempts WHERE user_id = $1 AND status = 'submitted'`,
        [u.id],
      ),
      this.db.query(
        `SELECT ta.id, t.title, ta.score::float, ta.accuracy::float, ta.submitted_at AS "submittedAt"
         FROM test_attempts ta JOIN tests t ON t.id = ta.test_id
         WHERE ta.user_id = $1 AND ta.status = 'submitted'
         ORDER BY ta.submitted_at DESC LIMIT 8`,
        [u.id],
      ),
      this.db.query(
        `SELECT tn.id AS "topicId", tn.name AS "topicName", s.id AS "subjectId", s.name AS "subjectName",
                ts.attempted, ts.correct,
                round(100.0 * ts.correct / NULLIF(ts.attempted, 0), 1)::float AS accuracy,
                round((ts.total_time_ms / 1000.0) / NULLIF(ts.attempted, 0), 1)::float AS "avgTimeSec"
         FROM topic_stats ts
         JOIN topic_nodes tn ON tn.id = ts.topic_id
         LEFT JOIN exam_subjects s ON s.id = tn.subject_id
         WHERE ts.user_id = $1 AND ts.attempted > 0
         ORDER BY accuracy ASC`,
        [u.id],
      ),
      this.db.query(
        `SELECT count(*) FILTER (WHERE completed)::int AS "completedLectures",
                count(*)::int AS "watchedLectures"
         FROM video_watch_history WHERE user_id = $1`,
        [u.id],
      ),
    ]);

    const t = testStats[0] || {};
    const p = pracStats[0] || {};
    const totalCorrect = Number(t.correct || 0) + Number(p.correct || 0);
    const totalWrong = Number(t.wrong || 0) + Number(p.incorrect || 0);
    const totalAttempted = totalCorrect + totalWrong;
    const overallAccuracy = totalAttempted > 0 ? Math.round((totalCorrect * 1000) / totalAttempted) / 10 : 0;
    const avgTimePerQ = Number(p.correct || 0) + Number(p.incorrect || 0) > 0
      ? Math.round((Number(p.totalTimeSec || 0) * 10) / (Number(p.correct || 0) + Number(p.incorrect || 0))) / 10
      : 0;

    // Group by subject
    const subMap = new Map<string, { name: string; attempted: number; correct: number }>();
    for (const row of topicPerf) {
      const k = row.subjectName || 'General';
      if (!subMap.has(k)) subMap.set(k, { name: k, attempted: 0, correct: 0 });
      subMap.get(k)!.attempted += Number(row.attempted);
      subMap.get(k)!.correct += Number(row.correct);
    }
    const subjectPerformance = Array.from(subMap.values()).map((s) => ({
      ...s,
      accuracy: s.attempted > 0 ? Math.round((s.correct * 1000) / s.attempted) / 10 : 0,
    })).sort((a, b) => a.accuracy - b.accuracy);

    const weakTopics = topicPerf.filter((x: any) => Number(x.accuracy) < 60).slice(0, 6);
    const strongTopics = topicPerf.filter((x: any) => Number(x.accuracy) >= 75).sort((a: any, b: any) => b.accuracy - a.accuracy).slice(0, 6);

    // Fetch real recommended lectures, notes, practice sets, and tests matching weak subjects
    const weakSubjectIds = Array.from(new Set(weakTopics.map((w: any) => w.subjectId).filter(Boolean)));
    let recommendations: any = { lectures: [], notes: [], practiceSets: [], tests: [] };
    if (weakSubjectIds.length > 0) {
      const [lectures, notes, practiceSets, tests] = await Promise.all([
        this.db.query(
          `SELECT l.id, l.title, l.course_id AS "courseId", c.title AS "courseTitle"
           FROM course_lectures l JOIN courses c ON c.id = l.course_id
           WHERE c.subject_id = ANY($1::uuid[]) AND l.deleted_at IS NULL LIMIT 4`,
          [weakSubjectIds],
        ),
        this.db.query(
          `SELECT id, title, note_type AS "noteType" FROM study_notes
           WHERE subject_id = ANY($1::uuid[]) AND status = 'published' AND deleted_at IS NULL LIMIT 4`,
          [weakSubjectIds],
        ),
        this.db.query(
          `SELECT id, slug, title, e.name AS "examName"
           FROM practice_sets ps JOIN exams e ON e.id = ps.exam_id
           WHERE ps.subject_id = ANY($1::uuid[]) AND ps.status = 'published' AND ps.deleted_at IS NULL LIMIT 4`,
          [weakSubjectIds],
        ),
        this.db.query(
          `SELECT id, title FROM tests
           WHERE subject_id = ANY($1::uuid[]) AND is_published = true AND deleted_at IS NULL LIMIT 4`,
          [weakSubjectIds],
        ),
      ]);
      recommendations = { lectures, notes, practiceSets, tests };
    }

    return {
      summary: {
        testsAttempted: Number(t.testsAttempted || 0),
        practiceSetsAttempted: Number(p.setsAttempted || 0),
        questionsAttempted: totalAttempted,
        correct: totalCorrect,
        incorrect: totalWrong,
        skipped: Number(p.skipped || 0),
        overallAccuracy,
        avgTimePerQuestionSec: avgTimePerQ,
        completedLectures: Number(watchStats[0]?.completedLectures || 0),
        watchedLectures: Number(watchStats[0]?.watchedLectures || 0),
      },
      subjectPerformance,
      topicPerformance: topicPerf,
      weakTopics,
      strongTopics,
      recentTests,
      recommendations,
    };
  }

  // =========================================================================
  // 3. SMART REVISION SYSTEM
  // =========================================================================
  @Get('revision')
  @UseGuards(AuthGuard)
  async getRevision(@CurrentUser() u: AuthUser, @Query('subjectId') subjectId?: string) {
    const [bookmarked, incorrect, skipped, formulas, notes, subjects] = await Promise.all([
      this.db.query(
        `SELECT b.id, b.object_id AS "questionId", b.title, b.created_at AS "createdAt",
                s.name AS "subjectName", tn.name AS "topicName", qv.content
         FROM bookmarks b
         LEFT JOIN question_bank qb ON qb.id::text = b.object_id
         LEFT JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
         LEFT JOIN exam_subjects s ON s.id = qb.subject_id
         LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
         WHERE b.user_id = $1 AND b.object_type = 'question'
           AND ($2::uuid IS NULL OR qb.subject_id = $2::uuid)
         ORDER BY b.created_at DESC LIMIT 60`,
        [u.id, subjectId || null],
      ),
      this.db.query(
        `SELECT DISTINCT ON (qb.id) qb.id, qb.code, s.name AS "subjectName", tn.name AS "topicName",
                qv.content, qv.answer, qv.explanation, qb.formula_text AS "formulaText",
                pa.created_at AS "attemptedAt"
         FROM practice_answers pa
         JOIN question_bank qb ON qb.id = pa.question_id
         JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
         LEFT JOIN exam_subjects s ON s.id = qb.subject_id
         LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
         WHERE pa.user_id = $1 AND pa.is_correct = false
           AND ($2::uuid IS NULL OR qb.subject_id = $2::uuid)
         ORDER BY qb.id, pa.created_at DESC LIMIT 60`,
        [u.id, subjectId || null],
      ),
      this.db.query(
        `SELECT DISTINCT ON (qb.id) qb.id, qb.code, s.name AS "subjectName", tn.name AS "topicName",
                qv.content, paa.answered_at AS "seenAt"
         FROM practice_attempt_answers paa
         JOIN practice_attempts pa ON pa.id = paa.attempt_id
         JOIN question_bank qb ON qb.id = paa.question_id
         JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
         LEFT JOIN exam_subjects s ON s.id = qb.subject_id
         LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
         WHERE pa.user_id = $1 AND (paa.answer_raw IS NULL OR trim(paa.answer_raw) = '')
           AND ($2::uuid IS NULL OR qb.subject_id = $2::uuid)
         ORDER BY qb.id, paa.answered_at DESC LIMIT 60`,
        [u.id, subjectId || null],
      ),
      this.db.query(
        `SELECT qb.id, qb.code, qb.formula_text AS "formulaText", s.name AS "subjectName",
                qv.content->'en'->>'stem' AS stem
         FROM question_bank qb
         JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
         LEFT JOIN exam_subjects s ON s.id = qb.subject_id
         WHERE qb.formula_text IS NOT NULL AND trim(qb.formula_text) <> '' AND qb.deleted_at IS NULL
           AND ($1::uuid IS NULL OR qb.subject_id = $1::uuid)
         LIMIT 50`,
        [subjectId || null],
      ),
      this.db.query(
        `SELECT sn.id, sn.title, sn.note_type AS "noteType", sn.summary, s.name AS "subjectName"
         FROM bookmarks b
         JOIN study_notes sn ON sn.id::text = b.object_id
         LEFT JOIN exam_subjects s ON s.id = sn.subject_id
         WHERE b.user_id = $1 AND b.object_type IN ('note', 'study_note')
         ORDER BY b.created_at DESC LIMIT 40`,
        [u.id],
      ),
      this.db.query(`SELECT id, name FROM exam_subjects ORDER BY name ASC`),
    ]);

    return { bookmarked, incorrect, skipped, formulas, savedNotes: notes, subjects };
  }

  // =========================================================================
  // 4. PUBLIC GOVERNMENT JOB NOTIFICATION PORTAL
  // =========================================================================
  @Get('jobs')
  @UseGuards(OptionalAuthGuard)
  async listPublicJobs(
    @Query('category') category?: string,
    @Query('state') state?: string,
    @Query('qualification') qualification?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
  ) {
    const rows = await this.db.query(
      `SELECT j.id, j.title, j.organization, j.vacancies, j.eligibility,
              j.state, j.qualification, j.department, j.job_category AS "jobCategory",
              j.age_limit AS "ageLimit", j.application_fee AS "applicationFee",
              j.apply_start AS "applyStart", j.apply_end AS "applyEnd",
              j.admit_card_date AS "admitCardDate", j.exam_date AS "examDate",
              j.result_date AS "resultDate", j.official_url AS "officialUrl",
              j.notification_pdf_url AS "notificationPdfUrl", j.status,
              e.name AS "examName", e.slug AS "examSlug",
              CASE
                WHEN j.apply_end IS NOT NULL AND j.status = 'open'
                     AND j.apply_end >= CURRENT_DATE AND j.apply_end <= CURRENT_DATE + 7
                THEN true ELSE false
              END AS "closingSoon",
              CASE
                WHEN j.apply_end IS NOT NULL THEN (j.apply_end - CURRENT_DATE)
                ELSE NULL
              END AS "daysLeft"
       FROM job_notifications j
       LEFT JOIN exams e ON e.id = j.exam_id
       WHERE j.status <> 'draft'
         AND ($1::text IS NULL OR j.job_category = $1)
         AND ($2::text IS NULL OR j.state ILIKE '%' || $2 || '%')
         AND ($3::text IS NULL OR j.qualification ILIKE '%' || $3 || '%')
         AND ($4::text IS NULL OR j.status = $4)
         AND ($5::text IS NULL OR j.title ILIKE '%' || $5 || '%' OR j.organization ILIKE '%' || $5 || '%' OR COALESCE(j.department,'') ILIKE '%' || $5 || '%')
       ORDER BY (j.status = 'open') DESC, j.apply_end ASC NULLS LAST, j.created_at DESC
       LIMIT 150`,
      [category || null, state || null, qualification || null, status || null, q?.trim() || null],
    );
    return rows;
  }

  // =========================================================================
  // 5. UNIVERSAL REVIEWS & RATINGS (+ Admin Moderation)
  // =========================================================================
  @Get('reviews')
  async listReviews(
    @Query('targetType') targetType: string,
    @Query('targetId') targetId: string,
  ) {
    const reviews = await this.db.query(
      `SELECT r.id, r.rating, r.comment, r.created_at AS "createdAt", u.full_name AS "userName"
       FROM platform_reviews r JOIN users u ON u.id = r.user_id
       WHERE r.target_type = $1 AND r.target_id = $2 AND r.status = 'approved'
       ORDER BY r.created_at DESC LIMIT 50`,
      [targetType, targetId],
    );
    const avg = reviews.length > 0
      ? Math.round((reviews.reduce((s: number, r: any) => s + Number(r.rating), 0) * 10) / reviews.length) / 10
      : 0;
    return { averageRating: avg, count: reviews.length, reviews };
  }

  @Post('reviews')
  @UseGuards(AuthGuard)
  async submitReview(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!['course', 'test_series', 'teacher', 'study_material'].includes(d.targetType)) {
      throw new BadRequestException('Invalid review target type');
    }
    const rating = Math.min(5, Math.max(1, Math.round(Number(d.rating || 5))));
    const [row] = await this.db.query(
      `INSERT INTO platform_reviews (user_id, target_type, target_id, target_title, rating, comment, status)
       VALUES ($1,$2,$3,$4,$5,$6,'pending')
       ON CONFLICT (user_id, target_type, target_id) DO UPDATE SET
         rating = EXCLUDED.rating, comment = EXCLUDED.comment, status = 'pending', updated_at = now()
       RETURNING id, status`,
      [u.id, d.targetType, String(d.targetId), d.targetTitle || null, rating, d.comment?.trim() || null],
    );
    return row;
  }

  @Get('admin/reviews')
  @UseGuards(AuthGuard)
  @Roles('admin', 'super_admin', 'content_manager')
  adminReviews(@Query('status') status?: string) {
    return this.db.query(
      `SELECT r.id, r.target_type AS "targetType", r.target_id AS "targetId", r.target_title AS "targetTitle",
              r.rating, r.comment, r.status, r.created_at AS "createdAt",
              u.full_name AS "userName", u.email
       FROM platform_reviews r JOIN users u ON u.id = r.user_id
       WHERE ($1::text IS NULL OR r.status = $1)
       ORDER BY (r.status = 'pending') DESC, r.created_at DESC LIMIT 200`,
      [status || null],
    );
  }

  @Patch('admin/reviews/:id')
  @UseGuards(AuthGuard)
  @Roles('admin', 'super_admin', 'content_manager')
  async moderateReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { status: 'approved' | 'rejected' },
  ) {
    if (!['approved', 'rejected'].includes(body.status)) throw new BadRequestException('Invalid status');
    const [row] = await this.db.query(
      `UPDATE platform_reviews SET status = $2, updated_at = now() WHERE id = $1 RETURNING id, status`,
      [id, body.status],
    );
    if (!row) throw new NotFoundException('Review not found');
    return row;
  }

  @Delete('admin/reviews/:id')
  @UseGuards(AuthGuard)
  @Roles('admin', 'super_admin', 'content_manager')
  async deleteReview(@Param('id', ParseUUIDPipe) id: string) {
    await this.db.query(`DELETE FROM platform_reviews WHERE id = $1`, [id]);
    return { ok: true };
  }
}
