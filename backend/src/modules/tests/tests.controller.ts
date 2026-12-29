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
  Put,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, OptionalAuthGuard, Roles } from '../../common/auth';
import { EntitlementService } from '../../common/entitlement.service';
import { computeRankAndPercentile, grade, seededShuffle } from './grading';

class AnswerDto {
  @IsUUID() questionId: string;
  @IsOptional() @IsUUID() optionId?: string;
  @IsOptional() @IsBoolean() markedForReview?: boolean;
  @IsOptional() @IsInt() @Min(0) timeMs?: number;
  @IsOptional() @IsInt() @Min(0) clientSeq?: number;
}

class SubmitDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[];
}

class StartDto {
  @IsOptional() @IsString() deviceKey?: string;
}

@Controller('tests')
export class TestsController {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  private async hasTestAccess(u: AuthUser, t: any): Promise<boolean> {
    if (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher') return true;
    const isFree = t.access_type === 'free' || t.category === 'free' || t.category === 'practice';
    if (isFree) return true;
    if (await this.entitlements.hasEntitlement(u.id, 'mock.unlimited', t.exam_id || undefined)) {
      return true;
    }
    if (t.course_id) {
      const enrolled = await this.db.query(
        `SELECT 1 FROM course_enrollments
         WHERE user_id = $1 AND course_id = $2 AND enrollment_status = 'active'
           AND (access_expiry_date IS NULL OR access_expiry_date > now())`,
        [u.id, t.course_id],
      );
      if (enrolled.length) return true;
    }
    if (t.series_id) {
      const tsEnrolled = await this.db.query(
        `SELECT 1 FROM test_series_enrollments
         WHERE student_id = $1 AND test_series_id = $2 AND enrollment_status = 'active'
           AND (access_expiry_date IS NULL OR access_expiry_date > now())`,
        [u.id, t.series_id],
      );
      if (tsEnrolled.length) return true;
    }
    return false;
  }

  /** Test instructions & metadata (public/optional auth, never includes answers). */
  @Get(':id/instructions')
  @UseGuards(OptionalAuthGuard)
  async instructions(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u?: AuthUser) {
    const [t] = await this.db.query(
      `SELECT t.id, t.title, t.duration_min AS "durationMin", t.marks_per_question AS "marksPerQuestion",
              t.negative_marks AS "negativeMarks", t.max_attempts AS "maxAttempts",
              t.is_pausable AS "isPausable", t.languages, t.instructions,
              t.starts_at AS "startsAt", t.ends_at AS "endsAt", t.late_cutoff_at AS "lateCutoffAt",
              t.access_type AS "accessType", t.exam_id AS "examId", t.series_id AS "seriesId",
              s.category, s.title AS "seriesTitle", s.course_id AS "courseId",
              (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount"
       FROM tests t JOIN test_series s ON s.id = t.series_id
       WHERE t.id = $1 AND t.is_published`,
      [id],
    );
    if (!t) throw new NotFoundException('Test not found');
    const canStart = u
      ? await this.hasTestAccess(u, { ...t, access_type: t.accessType, exam_id: t.examId, course_id: t.courseId, series_id: t.seriesId })
      : t.accessType === 'free' || t.category === 'free' || t.category === 'practice';
    return {
      ...t,
      totalMarks: Number(t.questionCount) * Number(t.marksPerQuestion),
      canStart,
    };
  }

  @Get('my/attempts')
  @UseGuards(AuthGuard)
  async myAttempts(@CurrentUser() u: AuthUser) {
    return this.db.query(
      `SELECT a.id, a.test_id AS "testId", t.title AS "testTitle", s.title AS "seriesTitle",
              a.status, a.attempt_no AS "attemptNo", a.score, a.correct_count AS "correctCount",
              a.wrong_count AS "wrongCount", a.unattempted_count AS "unattemptedCount",
              a.accuracy, a.time_spent_sec AS "timeSpentSec", a.rank, a.percentile,
              a.started_at AS "startedAt", a.submitted_at AS "submittedAt",
              a.deadline, (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "totalQuestions",
              t.marks_per_question AS "marksPerQuestion"
       FROM test_attempts a
       JOIN tests t ON t.id = a.test_id
       JOIN test_series s ON s.id = t.series_id
       WHERE a.user_id = $1
       ORDER BY a.started_at DESC
       LIMIT 100`,
      [u.id],
    );
  }

  /** Starts (or resumes) an attempt. Correct answers are never sent (ENG-004). */
  @Post(':id/start')
  @UseGuards(AuthGuard)
  @Roles('student', 'admin')
  async start(@Param('id', ParseUUIDPipe) id: string, @Body() body: StartDto, @CurrentUser() u: AuthUser) {
    const [t] = await this.db.query(
      `SELECT t.*, s.category, s.course_id
       FROM tests t JOIN test_series s ON s.id = t.series_id
       WHERE t.id = $1 AND t.is_published`,
      [id],
    );
    if (!t) throw new NotFoundException('Test not found');

    // Live test schedule checks (LQ-002 / LQ-003)
    const now = Date.now();
    if (t.starts_at && new Date(t.starts_at).getTime() > now) {
      throw new ForbiddenException('This live test has not started yet');
    }
    if (t.late_cutoff_at && new Date(t.late_cutoff_at).getTime() < now) {
      throw new ForbiddenException('Late entry window for this live test has closed');
    }
    if (t.ends_at && new Date(t.ends_at).getTime() < now) {
      throw new ForbiddenException('This live test window has ended');
    }

    let [a] = await this.db.query(
      `SELECT * FROM test_attempts
       WHERE test_id = $1 AND user_id = $2 AND status = 'in_progress' AND deadline > now()
       ORDER BY started_at DESC LIMIT 1`,
      [id, u.id],
    );

    if (!a) {
      if (!(await this.hasTestAccess(u, t))) {
        throw new ForbiddenException('Active Pass or test series purchase required');
      }
      const [cnt] = await this.db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM test_attempts WHERE test_id = $1 AND user_id = $2`,
        [id, u.id],
      );
      const maxAttempts = Number(t.max_attempts || 2);
      if ((cnt?.n ?? 0) >= maxAttempts) {
        throw new BadRequestException(`Maximum ${maxAttempts} attempts reached for this test`);
      }

      let qids: string[] = (
        await this.db.query<{ id: string }>('SELECT id FROM questions WHERE test_id = $1 ORDER BY created_at', [id])
      ).map((r) => r.id);
      if (!qids.length) throw new BadRequestException('Test has no questions yet');

      const seed = Math.floor(Math.random() * 2_000_000_000) + 1;
      if (t.shuffle_questions) qids = seededShuffle(qids, seed);
      if (t.question_limit) qids = qids.slice(0, t.question_limit);

      const defaultEnd = Date.now() + Number(t.duration_min) * 60_000;
      const fixedEnd = t.ends_at ? Math.min(defaultEnd, new Date(t.ends_at).getTime()) : defaultEnd;

      [a] = await this.db.query(
        `INSERT INTO test_attempts (test_id, user_id, question_ids, deadline, attempt_no, seed, device_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [id, u.id, qids, new Date(fixedEnd).toISOString(), (cnt?.n ?? 0) + 1, seed, body?.deviceKey ?? null],
      );
    }

    const qs = await this.db.query(
      `SELECT q.id, q.body,
              (SELECT json_agg(json_build_object('id', o.id, 'body', o.body) ORDER BY o.id)
               FROM question_options o WHERE o.question_id = q.id) AS options
       FROM questions q WHERE q.id = ANY($1::uuid[])`,
      [a.question_ids],
    );

    const order = new Map<string, number>(a.question_ids.map((q: string, i: number) => [q, i]));
    qs.sort((x, y) => order.get(x.id)! - order.get(y.id)!);
    if (t.shuffle_options) {
      qs.forEach((q, idx) => {
        q.options = seededShuffle(q.options || [], Number(a.seed || 1) + idx + 1);
      });
    }

    const saved = await this.db.query(
      `SELECT question_id AS "questionId", option_id AS "optionId",
              marked_for_review AS "markedForReview", client_seq AS "clientSeq", time_ms AS "timeMs"
       FROM student_answers WHERE attempt_id = $1`,
      [a.id],
    );

    return {
      attemptId: a.id,
      testTitle: t.title,
      marksPerQuestion: Number(t.marks_per_question),
      negativeMarks: Number(t.negative_marks),
      durationMin: Number(t.duration_min),
      deadline: a.deadline,
      serverNow: new Date().toISOString(),
      questions: qs,
      savedAnswers: saved,
    };
  }

  /**
   * Idempotent answer auto-save (ENG-003, ENG-005).
   * Older clientSeq updates are safely ignored. Server returns remaining time sync.
   */
  @Put('attempts/:id/answer')
  @UseGuards(AuthGuard)
  async saveAnswer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: AnswerDto,
    @CurrentUser() u: AuthUser,
  ) {
    const [a] = await this.db.query(
      `SELECT id, status, deadline FROM test_attempts WHERE id = $1 AND user_id = $2`,
      [id, u.id],
    );
    if (!a) throw new NotFoundException('Attempt not found');
    if (a.status !== 'in_progress') {
      throw new BadRequestException('Attempt is already submitted');
    }

    // 10s network grace window using server receipt time (ENG-005)
    const late = new Date(a.deadline).getTime() + 10_000 < Date.now();
    const seq = Number(d.clientSeq ?? 0);

    await this.db.query(
      `INSERT INTO student_answers (attempt_id, question_id, option_id, marked_for_review, client_seq, time_ms, is_late, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now())
       ON CONFLICT (attempt_id, question_id) DO UPDATE
         SET option_id = CASE WHEN EXCLUDED.client_seq >= student_answers.client_seq THEN EXCLUDED.option_id ELSE student_answers.option_id END,
             marked_for_review = CASE WHEN EXCLUDED.client_seq >= student_answers.client_seq THEN EXCLUDED.marked_for_review ELSE student_answers.marked_for_review END,
             time_ms = GREATEST(student_answers.time_ms, EXCLUDED.time_ms),
             client_seq = GREATEST(student_answers.client_seq, EXCLUDED.client_seq),
             is_late = student_answers.is_late OR EXCLUDED.is_late,
             updated_at = now()`,
      [id, d.questionId, d.optionId ?? null, !!d.markedForReview, seq, Number(d.timeMs ?? 0), late],
    );

    return { ok: true, acceptedOnTime: !late, serverNow: new Date().toISOString(), deadline: a.deadline };
  }

  @Post('attempts/:id/submit')
  @UseGuards(AuthGuard)
  async submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: SubmitDto,
    @CurrentUser() u: AuthUser,
  ) {
    return this.db.tx(async (c) => {
      const { rows: [a] } = await c.query(
        `SELECT a.*, t.marks_per_question, t.negative_marks, t.floor_score_zero
         FROM test_attempts a JOIN tests t ON t.id = a.test_id
         WHERE a.id = $1 AND a.user_id = $2 FOR UPDATE OF a`,
        [id, u.id],
      );
      if (!a) throw new NotFoundException('Attempt not found');
      if (a.status !== 'in_progress') {
        return {
          alreadySubmitted: true,
          score: Number(a.score ?? 0),
          correct: Number(a.correct_count ?? 0),
          wrong: Number(a.wrong_count ?? 0),
          unattempted: Number(a.unattempted_count ?? 0),
          accuracy: Number(a.accuracy ?? 0),
          rank: a.rank,
          percentile: a.percentile != null ? Number(a.percentile) : null,
          autoSubmitted: a.status === 'auto_submitted',
        };
      }

      // 10s network grace window (ENG-005)
      const late = new Date(a.deadline).getTime() + 10_000 < Date.now();
      const timeSpentSec = Math.max(1, Math.round((Date.now() - new Date(a.started_at).getTime()) / 1000));

      // Merge persisted auto-saves with submitted batch (incoming takes precedence if seq >= saved)
      const savedRows = (
        await c.query(`SELECT question_id, option_id, marked_for_review, is_late FROM student_answers WHERE attempt_id = $1`, [id])
      ).rows;
      const chosen = new Map<string, { optionId?: string | null; markedForReview?: boolean; isLate?: boolean }>();
      for (const r of savedRows) {
        chosen.set(r.question_id, { optionId: r.option_id, markedForReview: r.marked_for_review, isLate: r.is_late });
      }
      for (const x of d.answers || []) {
        chosen.set(x.questionId, { optionId: x.optionId ?? null, markedForReview: !!x.markedForReview, isLate: late });
      }

      const { rows: keys } = await c.query(
        `SELECT q.id AS qid, o.id AS correct FROM questions q
         JOIN question_options o ON o.question_id = q.id AND o.is_correct
         WHERE q.id = ANY($1::uuid[])`,
        [a.question_ids],
      );
      const items = keys.map((k) => {
        const entry = chosen.get(k.qid);
        const sel = entry && !entry.isLate ? entry.optionId : null;
        return { questionId: k.qid, correctOptionId: k.correct, selectedOptionId: sel };
      });

      const res = grade(items, Number(a.marks_per_question), Number(a.negative_marks));
      if (a.floor_score_zero && res.score < 0) res.score = 0;

      for (const i of items) {
        const sel = chosen.get(i.questionId);
        if (!sel?.optionId && !sel?.markedForReview) continue;
        await c.query(
          `INSERT INTO student_answers (attempt_id, question_id, option_id, marked_for_review, is_correct, updated_at)
           VALUES ($1,$2,$3,$4,$5,now())
           ON CONFLICT (attempt_id, question_id) DO UPDATE
             SET option_id = COALESCE(EXCLUDED.option_id, student_answers.option_id),
                 marked_for_review = EXCLUDED.marked_for_review,
                 is_correct = EXCLUDED.is_correct,
                 updated_at = now()`,
          [id, i.questionId, sel?.optionId ?? null, !!sel?.markedForReview, sel?.optionId ? sel.optionId === i.correctOptionId : null],
        );
      }

      const submittedAtMs = Date.now();
      const { rows: cohortRows } = await c.query(
        `SELECT id, score, accuracy, time_spent_sec, submitted_at
         FROM test_attempts
         WHERE test_id = $1 AND status <> 'in_progress' AND attempt_no = 1`,
        [a.test_id],
      );
      const cohort = cohortRows.map((r) => ({
        id: r.id,
        score: Number(r.score ?? 0),
        accuracy: Number(r.accuracy ?? 0),
        timeSpentSec: Number(r.time_spent_sec ?? 0),
        submittedAtMs: new Date(r.submitted_at).getTime(),
      }));
      if (a.attempt_no === 1) {
        cohort.push({ id, score: res.score, accuracy: res.accuracy, timeSpentSec, submittedAtMs });
      }
      const { rank, percentile, totalCandidates } = computeRankAndPercentile(
        { id, score: res.score, accuracy: res.accuracy, timeSpentSec, submittedAtMs },
        cohort,
      );

      await c.query(
        `UPDATE test_attempts
         SET status = $2, submitted_at = now(), score = $3, correct_count = $4, wrong_count = $5,
             unattempted_count = $6, accuracy = $7, time_spent_sec = $8, rank = $9, percentile = $10
         WHERE id = $1`,
        [
          id,
          late ? 'auto_submitted' : 'submitted',
          res.score,
          res.correct,
          res.wrong,
          res.unattempted,
          res.accuracy,
          timeSpentSec,
          rank,
          percentile,
        ],
      );

      return { ...res, timeSpentSec, rank, percentile, totalCandidates, autoSubmitted: late };
    });
  }

  /** Review with explanations: only after submission (ENG-004, ATT-005). */
  @Get('attempts/:id/review')
  @UseGuards(AuthGuard)
  async review(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [a] = await this.db.query(
      `SELECT * FROM test_attempts WHERE id = $1 AND user_id = $2 AND status <> 'in_progress'`,
      [id, u.id],
    );
    if (!a) throw new NotFoundException('Submitted attempt not found');
    const questions = await this.db.query(
      `SELECT q.id, q.body, q.explanation, sa.option_id AS "selectedOptionId",
              sa.is_correct AS "isCorrect", sa.time_ms AS "timeMs",
              (SELECT json_agg(json_build_object('id', o.id, 'body', o.body, 'isCorrect', o.is_correct))
               FROM question_options o WHERE o.question_id = q.id) AS options,
              (SELECT id FROM question_options WHERE question_id = q.id AND is_correct LIMIT 1) AS "correctOptionId"
       FROM questions q
       LEFT JOIN student_answers sa ON sa.question_id = q.id AND sa.attempt_id = $1
       WHERE q.id = ANY($2::uuid[])`,
      [id, a.question_ids],
    );
    return {
      attempt: {
        id: a.id,
        score: Number(a.score ?? 0),
        accuracy: Number(a.accuracy ?? 0),
        rank: a.rank,
        percentile: a.percentile != null ? Number(a.percentile) : null,
        correct: a.correct_count,
        wrong: a.wrong_count,
        unattempted: a.unattempted_count,
        timeSpentSec: a.time_spent_sec,
      },
      questions,
    };
  }

  @Get(':id/leaderboard')
  leaderboard(@Param('id', ParseUUIDPipe) id: string) {
    return this.db.query(
      `SELECT u.full_name AS name, a.score, a.accuracy, a.time_spent_sec AS "timeSpentSec",
              a.rank, a.percentile, a.submitted_at AS "submittedAt"
       FROM test_attempts a
       JOIN users u ON u.id = a.user_id
       WHERE a.test_id = $1 AND a.status <> 'in_progress' AND a.attempt_no = 1
       ORDER BY a.score DESC, a.accuracy DESC, a.time_spent_sec ASC, a.submitted_at ASC
       LIMIT 100`,
      [id],
    );
  }
}
