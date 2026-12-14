import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ArrayMinSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { assertTeacherBatch, assertTeacherCourse } from '../../common/scope';
import { NotifyService } from '../platform/notify.service';
import { liveProvider } from '../platform/live.provider';

class LectureDto { @IsUUID() topicId: string; @IsString() title: string; @IsOptional() @IsString() providerVideoId?: string; @IsOptional() @IsString() pdfKey?: string; @IsOptional() @IsInt() durationSec?: number }
class LiveDto { @IsUUID() batchId: string; @IsString() title: string; @IsDateString() startsAt: string; @IsOptional() @IsDateString() endsAt?: string }
class SeriesDto { @IsUUID() courseId: string; @IsString() title: string; @IsIn(['free', 'paid', 'practice', 'mock', 'full_length']) category: string }
class TestDto { @IsUUID() seriesId: string; @IsString() title: string; @IsInt() @Min(1) durationMin: number; @IsNumber() marksPerQuestion: number; @IsNumber() @Min(0) negativeMarks: number; @IsOptional() @IsInt() questionLimit?: number; @IsOptional() @IsBoolean() isPublished?: boolean }
class OptDto { @IsString() body: string; @IsBoolean() isCorrect: boolean }
class QuestionDto { @IsUUID() testId: string; @IsString() body: string; @IsOptional() @IsString() explanation?: string; @IsOptional() @IsUUID() subjectId?: string; @IsOptional() @IsUUID() chapterId?: string; @IsArray() @ArrayMinSize(2) @ValidateNested({ each: true }) @Type(() => OptDto) options: OptDto[] }

@Controller('teacher') @UseGuards(AuthGuard) @Roles('teacher', 'admin')
export class TeacherController {
  constructor(private db: DbService, private notify: NotifyService) {}

  @Get('courses') courses(@CurrentUser() u: AuthUser) {
    return this.db.query(`SELECT DISTINCT c.id, c.title FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.teacher_id=$1`, [u.id]);
  }
  @Get('batches') batches(@CurrentUser() u: AuthUser) {
    return this.db.query(`SELECT b.id, b.name, c.title AS course, (SELECT count(*)::int FROM batch_students s WHERE s.batch_id=b.id) AS students FROM batches b JOIN courses c ON c.id=b.course_id WHERE b.teacher_id=$1`, [u.id]);
  }

  @Post('lectures') async lecture(@Body() d: LectureDto, @CurrentUser() u: AuthUser) {
    const [c] = await this.db.query(`SELECT s.course_id FROM topics t JOIN chapters ch ON ch.id=t.chapter_id JOIN subjects s ON s.id=ch.subject_id WHERE t.id=$1`, [d.topicId]);
    if (!c) throw new BadRequestException('Topic not found');
    await assertTeacherCourse(this.db, u, c.course_id);
    const [l] = await this.db.query(`INSERT INTO lectures(topic_id, title, provider_video_id, pdf_key, duration_sec, uploaded_by, status) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id, status`,
      [d.topicId, d.title, d.providerVideoId ?? null, d.pdfKey ?? null, d.durationSec ?? null, u.id, u.role === 'admin' ? 'approved' : 'pending_approval']);
    return l; // teachers' uploads need admin approval
  }

  @Post('live-classes') async live(@Body() d: LiveDto, @CurrentUser() u: AuthUser) {
    await assertTeacherBatch(this.db, u, d.batchId);
    const room = `lc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const [l] = await this.db.query(`INSERT INTO live_classes(batch_id, teacher_id, title, provider, room_name, starts_at, ends_at) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [d.batchId, u.id, d.title, process.env.LIVE_PROVIDER || 'livekit', room, d.startsAt, d.endsAt ?? null]);
    await this.notify.toBatch(d.batchId, 'New live class', `${d.title} scheduled`);
    return l;
  }
  @Get('live-classes') myLive(@CurrentUser() u: AuthUser) {
    return this.db.query(`SELECT id, title, starts_at AS "startsAt", batch_id AS "batchId" FROM live_classes WHERE teacher_id=$1 ORDER BY starts_at DESC LIMIT 100`, [u.id]);
  }
  @Get('live-classes/:id/attendance') async attendance(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [c] = await this.db.query('SELECT batch_id FROM live_classes WHERE id=$1', [id]);
    if (c) await assertTeacherBatch(this.db, u, c.batch_id);
    return this.db.query(`SELECT u.full_name AS name, a.joined_at AS "joinedAt" FROM attendance a JOIN users u ON u.id=a.student_id WHERE a.live_class_id=$1`, [id]);
  }
  /** Teacher-controlled student microphone. */
  @Post('live-classes/:id/mic') async mic(@Param('id', ParseUUIDPipe) id: string, @Body() d: { studentId: string; allowed: boolean }, @CurrentUser() u: AuthUser) {
    const [c] = await this.db.query('SELECT room_name, batch_id FROM live_classes WHERE id=$1', [id]);
    if (!c) throw new BadRequestException();
    await assertTeacherBatch(this.db, u, c.batch_id);
    await liveProvider().setStudentMic(c.room_name, d.studentId, !!d.allowed); return { ok: true };
  }

  @Post('test-series') async series(@Body() d: SeriesDto, @CurrentUser() u: AuthUser) {
    await assertTeacherCourse(this.db, u, d.courseId);
    return (await this.db.query('INSERT INTO test_series(course_id, title, category, created_by) VALUES($1,$2,$3,$4) RETURNING id', [d.courseId, d.title, d.category, u.id]))[0];
  }
  private async assertSeries(u: AuthUser, seriesId: string) {
    const [s] = await this.db.query('SELECT course_id FROM test_series WHERE id=$1', [seriesId]);
    if (!s) throw new BadRequestException('Series not found'); await assertTeacherCourse(this.db, u, s.course_id);
  }
  @Post('tests') async test(@Body() d: TestDto, @CurrentUser() u: AuthUser) {
    await this.assertSeries(u, d.seriesId);
    return (await this.db.query(`INSERT INTO tests(series_id, title, duration_min, marks_per_question, negative_marks, question_limit, is_published) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [d.seriesId, d.title, d.durationMin, d.marksPerQuestion, d.negativeMarks, d.questionLimit ?? null, d.isPublished ?? false]))[0];
  }
  @Post('questions') async question(@Body() d: QuestionDto, @CurrentUser() u: AuthUser) {
    if (d.options.filter(o => o.isCorrect).length !== 1) throw new BadRequestException('Exactly one correct option required');
    const [t] = await this.db.query('SELECT series_id FROM tests WHERE id=$1', [d.testId]);
    if (!t) throw new BadRequestException('Test not found');
    await this.assertSeries(u, t.series_id);
    return this.db.tx(async c => {
      const { rows: [q] } = await c.query('INSERT INTO questions(test_id, subject_id, chapter_id, body, explanation, created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', [d.testId, d.subjectId ?? null, d.chapterId ?? null, d.body, d.explanation ?? null, u.id]);
      for (const o of d.options) await c.query('INSERT INTO question_options(question_id, body, is_correct) VALUES($1,$2,$3)', [q.id, o.body, o.isCorrect]);
      return q;
    });
  }
  @Post('tests/:id/publish') async publish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [t] = await this.db.query('SELECT series_id, title FROM tests WHERE id=$1', [id]);
    if (!t) throw new BadRequestException(); await this.assertSeries(u, t.series_id);
    await this.db.query('UPDATE tests SET is_published=true, updated_at=now() WHERE id=$1', [id]);
    const ids = (await this.db.query(`SELECT e.user_id FROM test_series s JOIN course_enrollments e ON e.course_id=s.course_id WHERE s.id=$1`, [t.series_id])).map(r => r.user_id);
    await this.notify.send(ids, 'New test', t.title); return { ok: true };
  }

  @Get('batches/:id/results') async results(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await assertTeacherBatch(this.db, u, id);
    return this.db.query(`SELECT u.full_name AS name, count(a.id)::int AS attempts, round(avg(a.score),2) AS "avgScore", max(a.score) AS "bestScore", round(avg(a.accuracy),2) AS "avgAccuracy"
      FROM batch_students bs JOIN users u ON u.id=bs.student_id LEFT JOIN test_attempts a ON a.user_id=u.id AND a.status<>'in_progress' WHERE bs.batch_id=$1 GROUP BY u.id ORDER BY "avgScore" DESC NULLS LAST`, [id]);
  }
}
