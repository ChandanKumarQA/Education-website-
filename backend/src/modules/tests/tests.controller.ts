import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { grade, shuffle } from './grading';

class AnswerDto { @IsUUID() questionId: string; @IsOptional() @IsUUID() optionId?: string; @IsOptional() @IsBoolean() markedForReview?: boolean; }
class SubmitDto { @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => AnswerDto) answers: AnswerDto[]; }

@Controller('tests') @UseGuards(AuthGuard)
export class TestsController {
  constructor(private db: DbService) {}

  /** Starts (or resumes) an attempt. Correct answers are never sent. */
  @Post(':id/start') @Roles('student')
  async start(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [t] = await this.db.query(
      `SELECT t.*, s.category, s.course_id FROM tests t JOIN test_series s ON s.id=t.series_id WHERE t.id=$1 AND t.is_published`, [id]);
    if (!t) throw new NotFoundException();
    if (t.category === 'paid' || t.category === 'mock' || t.category === 'full_length') {
      if (t.course_id && !(await this.db.query('SELECT 1 FROM course_enrollments WHERE user_id=$1 AND course_id=$2', [u.id, t.course_id])).length)
        throw new ForbiddenException('Purchase required');
    }
    let [a] = await this.db.query(`SELECT * FROM test_attempts WHERE test_id=$1 AND user_id=$2 AND status='in_progress' AND deadline>now()`, [id, u.id]);
    if (!a) {
      let qids: string[] = (await this.db.query('SELECT id FROM questions WHERE test_id=$1', [id])).map(r => r.id);
      if (!qids.length) throw new BadRequestException('Test has no questions');
      if (t.shuffle_questions) qids = shuffle(qids);
      if (t.question_limit) qids = qids.slice(0, t.question_limit);
      [a] = await this.db.query(
        `INSERT INTO test_attempts(test_id, user_id, question_ids, deadline) VALUES($1,$2,$3, now() + ($4 || ' minutes')::interval) RETURNING *`,
        [id, u.id, qids, String(t.duration_min)]);
    }
    const qs = await this.db.query(
      `SELECT q.id, q.body, (SELECT json_agg(json_build_object('id', o.id, 'body', o.body)) FROM question_options o WHERE o.question_id=q.id) AS options
       FROM questions q WHERE q.id = ANY($1::uuid[])`, [a.question_ids]);
    const order = new Map<string, number>(a.question_ids.map((q: string, i: number) => [q, i]));
    qs.sort((x, y) => order.get(x.id)! - order.get(y.id)!);
    if (t.shuffle_options) qs.forEach(q => (q.options = shuffle(q.options)));
    return { attemptId: a.id, deadline: a.deadline, questions: qs };
  }

  @Post('attempts/:id/submit') @Roles('student')
  async submit(@Param('id', ParseUUIDPipe) id: string, @Body() d: SubmitDto, @CurrentUser() u: AuthUser) {
    return this.db.tx(async c => {
      const { rows: [a] } = await c.query(`SELECT a.*, t.marks_per_question, t.negative_marks FROM test_attempts a JOIN tests t ON t.id=a.test_id WHERE a.id=$1 AND a.user_id=$2 FOR UPDATE OF a`, [id, u.id]);
      if (!a) throw new NotFoundException();
      if (a.status !== 'in_progress') throw new BadRequestException('Already submitted');
      const late = new Date(a.deadline).getTime() < Date.now();
      const chosen = new Map(d.answers.map(x => [x.questionId, x]));
      const { rows: keys } = await c.query(
        `SELECT q.id AS qid, o.id AS correct FROM questions q JOIN question_options o ON o.question_id=q.id AND o.is_correct WHERE q.id = ANY($1::uuid[])`, [a.question_ids]);
      const items = keys.map(k => ({ questionId: k.qid, correctOptionId: k.correct, selectedOptionId: late ? null : chosen.get(k.qid)?.optionId }));
      const res = grade(items, Number(a.marks_per_question), Number(a.negative_marks));
      for (const i of items) {
        const sel = chosen.get(i.questionId);
        if (!sel?.optionId && !sel?.markedForReview) continue;
        await c.query(`INSERT INTO student_answers(attempt_id, question_id, option_id, marked_for_review, is_correct) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
          [id, i.questionId, sel?.optionId ?? null, !!sel?.markedForReview, sel?.optionId ? sel.optionId === i.correctOptionId : null]);
      }
      await c.query(`UPDATE test_attempts SET status=$2, submitted_at=now(), score=$3, correct_count=$4, wrong_count=$5, accuracy=$6 WHERE id=$1`,
        [id, late ? 'auto_submitted' : 'submitted', res.score, res.correct, res.wrong, res.accuracy]);
      return { ...res, autoSubmitted: late };
    });
  }

  /** Review with explanations: only after submission. */
  @Get('attempts/:id/review') @Roles('student')
  async review(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [a] = await this.db.query(`SELECT * FROM test_attempts WHERE id=$1 AND user_id=$2 AND status<>'in_progress'`, [id, u.id]);
    if (!a) throw new NotFoundException();
    return this.db.query(
      `SELECT q.id, q.body, q.explanation, sa.option_id AS "selectedOptionId",
         (SELECT id FROM question_options WHERE question_id=q.id AND is_correct) AS "correctOptionId"
       FROM questions q LEFT JOIN student_answers sa ON sa.question_id=q.id AND sa.attempt_id=$1 WHERE q.id = ANY($2::uuid[])`, [id, a.question_ids]);
  }

  @Get(':id/leaderboard')
  leaderboard(@Param('id', ParseUUIDPipe) id: string) {
    return this.db.query(
      `SELECT * FROM (SELECT DISTINCT ON (a.user_id) u.full_name AS name, a.score, a.accuracy
         FROM test_attempts a JOIN users u ON u.id=a.user_id WHERE a.test_id=$1 AND a.status<>'in_progress'
         ORDER BY a.user_id, a.score DESC) x ORDER BY score DESC LIMIT 50`, [id]);
  }
}
