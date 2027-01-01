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
import { computeRankAndPercentile, gradeAdvanced, QuestionType, seededShuffle } from './grading';

class AnswerDto {
  @IsUUID() questionId: string;
  @IsOptional() @IsUUID() optionId?: string;
  @IsOptional() @IsArray() @IsUUID('4', { each: true }) selectedOptionIds?: string[];
  @IsOptional() @IsString() numericalValue?: string;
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
      const pkgCourse = await this.db.query(
        `SELECT 1 FROM package_enrollments pe
         JOIN course_package_items pi ON pi.package_id = pe.package_id
         WHERE pe.user_id = $1 AND pe.status = 'active' AND pe.expires_at > now()
           AND pi.item_type = 'course' AND pi.item_id = $2`,
        [u.id, t.course_id],
      );
      if (pkgCourse.length) return true;
    }
    if (t.series_id) {
      const tsEnrolled = await this.db.query(
        `SELECT 1 FROM test_series_enrollments
         WHERE student_id = $1 AND test_series_id = $2 AND enrollment_status = 'active'
           AND (access_expiry_date IS NULL OR access_expiry_date > now())`,
        [u.id, t.series_id],
      );
      if (tsEnrolled.length) return true;
      const pkgTs = await this.db.query(
        `SELECT 1 FROM package_enrollments pe
         JOIN course_package_items pi ON pi.package_id = pe.package_id
         WHERE pe.user_id = $1 AND pe.status = 'active' AND pe.expires_at > now()
           AND pi.item_type = 'test_series' AND pi.item_id = $2`,
        [u.id, t.series_id],
      );
      if (pkgTs.length) return true;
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
              t.is_pausable AS "isPausable", t.languages, t.instructions, t.paper_stage AS "paperStage",
              t.section_wise_timing AS "sectionWiseTiming",
              t.starts_at AS "startsAt", t.ends_at AS "endsAt", t.late_cutoff_at AS "lateCutoffAt",
              t.access_type AS "accessType", t.exam_id AS "examId", t.series_id AS "seriesId",
              s.category, s.title AS "seriesTitle", s.course_id AS "courseId",
              (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "questionCount",
              (SELECT coalesce(sum(COALESCE(q.marks, t.marks_per_question)), 0)::numeric FROM questions q WHERE q.test_id = t.id) AS "totalMarks",
              (SELECT coalesce(json_agg(DISTINCT q.question_type), '[]'::json) FROM questions q WHERE q.test_id = t.id) AS "questionTypes"
       FROM tests t JOIN test_series s ON s.id = t.series_id
       WHERE t.id = $1 AND t.is_published`,
      [id],
    );
    if (!t) throw new NotFoundException('Test not found');
    const sections = await this.db.query(
      `SELECT id, name, duration_sec AS "durationSec", cutoff_marks AS "cutoffMarks", sort_order AS "sortOrder"
       FROM test_sections WHERE test_id = $1 ORDER BY sort_order ASC`,
      [id],
    );
    const canStart = u
      ? await this.hasTestAccess(u, { ...t, access_type: t.accessType, exam_id: t.examId, course_id: t.courseId, series_id: t.seriesId })
      : t.accessType === 'free' || t.category === 'free' || t.category === 'practice';
    return {
      ...t,
      totalMarks: Number(t.totalMarks || Number(t.questionCount) * Number(t.marksPerQuestion)),
      sections,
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
              a.subject_breakdown AS "subjectBreakdown",
              a.started_at AS "startedAt", a.submitted_at AS "submittedAt",
              a.deadline, (SELECT count(*)::int FROM questions q WHERE q.test_id = t.id) AS "totalQuestions",
              (SELECT coalesce(sum(COALESCE(q.marks, t.marks_per_question)), 0)::numeric FROM questions q WHERE q.test_id = t.id) AS "totalMarks",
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

  /** Starts (or resumes) an attempt. Correct answers & NAT values are NEVER sent before submit. */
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
        throw new ForbiddenException('Active Pass, course package, or test series purchase required');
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
        await this.db.query<{ id: string }>(
          'SELECT id FROM questions WHERE test_id = $1 ORDER BY sort_order ASC, created_at ASC',
          [id],
        )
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
      `SELECT q.id, q.body, COALESCE(q.question_type, 'single_mcq') AS "questionType",
              q.section_id AS "sectionId", sec.name AS "sectionName",
              q.exam_subject_id AS "subjectId", es.name AS "subjectName",
              COALESCE(q.marks, $2::numeric) AS marks,
              COALESCE(q.negative_marks, $3::numeric) AS "negativeMarks",
              (SELECT coalesce(json_agg(json_build_object('id', o.id, 'body', o.body) ORDER BY o.id), '[]'::json)
               FROM question_options o WHERE o.question_id = q.id) AS options
       FROM questions q
       LEFT JOIN test_sections sec ON sec.id = q.section_id
       LEFT JOIN exam_subjects es ON es.id = q.exam_subject_id
       WHERE q.id = ANY($1::uuid[])`,
      [a.question_ids, Number(t.marks_per_question), Number(t.negative_marks)],
    );

    const order = new Map<string, number>(a.question_ids.map((q: string, i: number) => [q, i]));
    qs.sort((x, y) => order.get(x.id)! - order.get(y.id)!);
    if (t.shuffle_options) {
      qs.forEach((q, idx) => {
        if (q.questionType !== 'numerical') {
          q.options = seededShuffle(q.options || [], Number(a.seed || 1) + idx + 1);
        }
      });
    }

    const sections = await this.db.query(
      `SELECT id, name, duration_sec AS "durationSec", sort_order AS "sortOrder"
       FROM test_sections WHERE test_id = $1 ORDER BY sort_order ASC`,
      [id],
    );

    const saved = await this.db.query(
      `SELECT question_id AS "questionId", option_id AS "optionId",
              selected_option_ids AS "selectedOptionIds", numerical_value AS "numericalValue",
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
      sectionWiseTiming: Boolean(t.section_wise_timing),
      sections,
      deadline: a.deadline,
      serverNow: new Date().toISOString(),
      questions: qs,
      savedAnswers: saved,
    };
  }

  /** Idempotent auto-save supporting MCQ, MSQ (selectedOptionIds), and NAT (numericalValue). */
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

    const late = new Date(a.deadline).getTime() + 10_000 < Date.now();
    const seq = Number(d.clientSeq ?? 0);

    await this.db.query(
      `INSERT INTO student_answers
       (attempt_id, question_id, option_id, selected_option_ids, numerical_value, marked_for_review, client_seq, time_ms, is_late, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
       ON CONFLICT (attempt_id, question_id) DO UPDATE
         SET option_id = CASE WHEN EXCLUDED.client_seq >= student_answers.client_seq THEN EXCLUDED.option_id ELSE student_answers.option_id END,
             selected_option_ids = CASE WHEN EXCLUDED.client_seq >= student_answers.client_seq THEN EXCLUDED.selected_option_ids ELSE student_answers.selected_option_ids END,
             numerical_value = CASE WHEN EXCLUDED.client_seq >= student_answers.client_seq THEN EXCLUDED.numerical_value ELSE student_answers.numerical_value END,
             marked_for_review = CASE WHEN EXCLUDED.client_seq >= student_answers.client_seq THEN EXCLUDED.marked_for_review ELSE student_answers.marked_for_review END,
             time_ms = GREATEST(student_answers.time_ms, EXCLUDED.time_ms),
             client_seq = GREATEST(student_answers.client_seq, EXCLUDED.client_seq),
             is_late = student_answers.is_late OR EXCLUDED.is_late,
             updated_at = now()`,
      [
        id,
        d.questionId,
        d.optionId ?? null,
        d.selectedOptionIds && d.selectedOptionIds.length ? d.selectedOptionIds : null,
        d.numericalValue !== undefined ? d.numericalValue : null,
        !!d.markedForReview,
        seq,
        Number(d.timeMs ?? 0),
        late,
      ],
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
        `SELECT a.*, t.marks_per_question, t.negative_marks, t.floor_score_zero, t.evaluate_marked_answered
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
          timeSpentSec: a.time_spent_sec ?? 0,
          rank: a.rank,
          percentile: a.percentile != null ? Number(a.percentile) : null,
          subjectBreakdown: a.subject_breakdown || [],
          autoSubmitted: a.status === 'auto_submitted',
        };
      }

      const late = new Date(a.deadline).getTime() + 10_000 < Date.now();
      const timeSpentSec = Math.max(1, Math.round((Date.now() - new Date(a.started_at).getTime()) / 1000));

      const savedRows = (
        await c.query(
          `SELECT question_id, option_id, selected_option_ids, numerical_value, marked_for_review, is_late
           FROM student_answers WHERE attempt_id = $1`,
          [id],
        )
      ).rows;
      const chosen = new Map<
        string,
        { optionId?: string | null; selectedOptionIds?: string[] | null; numericalValue?: string | null; markedForReview?: boolean; isLate?: boolean }
      >();
      for (const r of savedRows) {
        chosen.set(r.question_id, {
          optionId: r.option_id,
          selectedOptionIds: r.selected_option_ids,
          numericalValue: r.numerical_value,
          markedForReview: r.marked_for_review,
          isLate: r.is_late,
        });
      }
      for (const x of d.answers || []) {
        chosen.set(x.questionId, {
          optionId: x.optionId ?? null,
          selectedOptionIds: x.selectedOptionIds ?? null,
          numericalValue: x.numericalValue ?? null,
          markedForReview: !!x.markedForReview,
          isLate: late,
        });
      }

      const { rows: qRows } = await c.query(
        `SELECT q.id AS qid, COALESCE(q.question_type, 'single_mcq') AS qtype,
                COALESCE(q.marks, $2::numeric) AS marks,
                COALESCE(q.negative_marks, $3::numeric) AS neg,
                q.numerical_answer, q.numerical_tolerance, q.partial_credit,
                q.exam_subject_id, COALESCE(es.name, 'General') AS subject_name,
                (SELECT coalesce(array_agg(o.id), ARRAY[]::uuid[]) FROM question_options o WHERE o.question_id = q.id AND o.is_correct) AS correct_ids
         FROM questions q
         LEFT JOIN exam_subjects es ON es.id = q.exam_subject_id
         WHERE q.id = ANY($1::uuid[])`,
        [a.question_ids, Number(a.marks_per_question), Number(a.negative_marks)],
      );

      const gradeItems = qRows.map((q) => {
        const entry = chosen.get(q.qid);
        const type = (q.qtype || 'single_mcq') as QuestionType;
        const marks = Number(q.marks);
        const negativeMarks = Number(q.neg);

        if (type === 'numerical') {
          return {
            questionId: q.qid,
            type,
            correctAnswer: Number(q.numerical_answer),
            submittedAnswer: entry && !entry.isLate ? entry.numericalValue : null,
            marks,
            negativeMarks,
            tolerance: Number(q.numerical_tolerance ?? 0.01),
            markedForReview: !!entry?.markedForReview,
          };
        }
        if (type === 'multiple_correct') {
          return {
            questionId: q.qid,
            type,
            correctAnswer: (q.correct_ids || []).map(String),
            submittedAnswer: entry && !entry.isLate ? (entry.selectedOptionIds || []) : [],
            marks,
            negativeMarks,
            partialCredit: Boolean(q.partial_credit),
            markedForReview: !!entry?.markedForReview,
          };
        }
        return {
          questionId: q.qid,
          type: 'single_mcq' as QuestionType,
          correctAnswer: q.correct_ids?.[0] ? String(q.correct_ids[0]) : '',
          submittedAnswer: entry && !entry.isLate ? entry.optionId : null,
          marks,
          negativeMarks,
          markedForReview: !!entry?.markedForReview,
        };
      });

      const res = gradeAdvanced(gradeItems, {
        floorZero: Boolean(a.floor_score_zero),
        evaluateMarkedAnswered: a.evaluate_marked_answered !== false,
        timeSpentSec,
      });

      // Persist answers & build subject-wise performance breakdown
      const outcomeMap = new Map(res.itemOutcomes.map((o) => [o.questionId, o]));
      const subjStats = new Map<
        string,
        { subjectId: string | null; subjectName: string; total: number; attempted: number; correct: number; wrong: number; unattempted: number; score: number; maxMarks: number }
      >();

      for (const q of qRows) {
        const entry = chosen.get(q.qid);
        const out = outcomeMap.get(q.qid)!;
        const sKey = q.exam_subject_id || 'general';
        const cur = subjStats.get(sKey) || {
          subjectId: q.exam_subject_id || null,
          subjectName: q.subject_name,
          total: 0,
          attempted: 0,
          correct: 0,
          wrong: 0,
          unattempted: 0,
          score: 0,
          maxMarks: 0,
        };
        cur.total += 1;
        cur.maxMarks += Number(q.marks);
        if (out.isCorrect === null) {
          cur.unattempted += 1;
        } else {
          cur.attempted += 1;
          if (out.isCorrect) cur.correct += 1;
          else cur.wrong += 1;
        }
        cur.score += out.exactMarksAwarded;
        subjStats.set(sKey, cur);

        if (entry?.optionId || (entry?.selectedOptionIds && entry.selectedOptionIds.length) || entry?.numericalValue || entry?.markedForReview) {
          await c.query(
            `INSERT INTO student_answers
             (attempt_id, question_id, option_id, selected_option_ids, numerical_value, marked_for_review, is_correct, marks_awarded, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now())
             ON CONFLICT (attempt_id, question_id) DO UPDATE
               SET option_id = EXCLUDED.option_id,
                   selected_option_ids = EXCLUDED.selected_option_ids,
                   numerical_value = EXCLUDED.numerical_value,
                   marked_for_review = EXCLUDED.marked_for_review,
                   is_correct = EXCLUDED.is_correct,
                   marks_awarded = EXCLUDED.marks_awarded,
                   updated_at = now()`,
            [
              id,
              q.qid,
              entry?.optionId ?? null,
              entry?.selectedOptionIds && entry.selectedOptionIds.length ? entry.selectedOptionIds : null,
              entry?.numericalValue ?? null,
              !!entry?.markedForReview,
              out.isCorrect,
              out.marksAwarded,
            ],
          );
        }
      }

      const subjectBreakdown = [...subjStats.values()].map((s) => ({
        ...s,
        score: Math.round(s.score * 100) / 100,
        accuracy: s.attempted ? Math.round((s.correct / s.attempted) * 10000) / 100 : 0,
      }));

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
             unattempted_count = $6, accuracy = $7, time_spent_sec = $8, rank = $9, percentile = $10,
             subject_breakdown = $11::jsonb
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
          JSON.stringify(subjectBreakdown),
        ],
      );

      return {
        ...res,
        itemOutcomes: res.itemOutcomes.map(({ questionId, isCorrect, marksAwarded }) => ({
          questionId,
          isCorrect,
          marksAwarded,
        })),
        timeSpentSec,
        rank,
        percentile,
        totalCandidates,
        subjectBreakdown,
        autoSubmitted: late,
      };
    });
  }

  /** Review with correct answers, solutions, and subject-wise breakdown (only after submit). */
  @Get('attempts/:id/review')
  @UseGuards(AuthGuard)
  async review(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [a] = await this.db.query(
      `SELECT * FROM test_attempts WHERE id = $1 AND user_id = $2 AND status <> 'in_progress'`,
      [id, u.id],
    );
    if (!a) throw new NotFoundException('Submitted attempt not found');
    const questions = await this.db.query(
      `SELECT q.id, q.body, q.explanation, COALESCE(q.question_type, 'single_mcq') AS "questionType",
              q.numerical_answer AS "numericalAnswer", q.numerical_tolerance AS "numericalTolerance",
              es.name AS "subjectName",
              sa.option_id AS "selectedOptionId",
              sa.selected_option_ids AS "selectedOptionIds",
              sa.numerical_value AS "numericalValue",
              sa.is_correct AS "isCorrect", sa.marks_awarded AS "marksAwarded", sa.time_ms AS "timeMs",
              (SELECT coalesce(json_agg(json_build_object('id', o.id, 'body', o.body, 'isCorrect', o.is_correct) ORDER BY o.id), '[]'::json)
               FROM question_options o WHERE o.question_id = q.id) AS options,
              (SELECT id FROM question_options WHERE question_id = q.id AND is_correct LIMIT 1) AS "correctOptionId",
              (SELECT coalesce(array_agg(id), ARRAY[]::uuid[]) FROM question_options WHERE question_id = q.id AND is_correct) AS "correctOptionIds"
       FROM questions q
       LEFT JOIN exam_subjects es ON es.id = q.exam_subject_id
       LEFT JOIN student_answers sa ON sa.question_id = q.id AND sa.attempt_id = $1
       WHERE q.id = ANY($2::uuid[])`,
      [id, a.question_ids],
    );
    const order = new Map<string, number>(a.question_ids.map((q: string, i: number) => [q, i]));
    questions.sort((x, y) => order.get(x.id)! - order.get(y.id)!);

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
        subjectBreakdown: a.subject_breakdown || [],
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
