import { Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { signPlayback } from '../platform/video.signer';
import { liveProvider } from '../platform/live.provider';

class ProfileDto { @IsOptional() @IsString() @MinLength(2) fullName?: string; @IsOptional() @IsString() city?: string }
class FcmDto { @IsString() token: string }
class ProgressDto { @IsInt() @Min(0) positionSec: number; @IsOptional() completed?: boolean }
class SupportDto { @IsString() @MinLength(3) subject: string; @IsString() @MinLength(5) message: string }

@Controller() 
export class StudentController {
  constructor(private db: DbService) {}

  @Get('banners') banners() { return this.db.query('SELECT id, image_url AS "imageUrl", link_url AS "linkUrl" FROM banners WHERE is_active ORDER BY position'); }

  @Get('me') @UseGuards(AuthGuard) async me(@CurrentUser() u: AuthUser) {
    return (await this.db.query(`SELECT u.id, u.full_name AS "fullName", u.email, u.mobile, u.role, p.city FROM users u LEFT JOIN student_profiles p ON p.user_id=u.id WHERE u.id=$1`, [u.id]))[0];
  }
  @Patch('me') @UseGuards(AuthGuard) async patchMe(@Body() d: ProfileDto, @CurrentUser() u: AuthUser) {
    if (d.fullName) await this.db.query('UPDATE users SET full_name=$2, updated_at=now() WHERE id=$1', [u.id, d.fullName]);
    if (d.city !== undefined) await this.db.query('INSERT INTO student_profiles(user_id, city) VALUES($1,$2) ON CONFLICT (user_id) DO UPDATE SET city=$2, updated_at=now()', [u.id, d.city]);
    return { ok: true };
  }
  @Put('me/fcm-token') @UseGuards(AuthGuard) async fcm(@Body() d: FcmDto, @CurrentUser() u: AuthUser) {
    await this.db.query('UPDATE users SET fcm_token=$2 WHERE id=$1', [u.id, d.token]); return { ok: true };
  }
  @Get('me/payments') @UseGuards(AuthGuard) payments(@CurrentUser() u: AuthUser) {
    return this.db.query(`SELECT o.id, c.title AS course, o.amount_paise AS "amountPaise", o.status, o.created_at AS "createdAt" FROM orders o JOIN courses c ON c.id=o.course_id WHERE o.user_id=$1 ORDER BY o.created_at DESC LIMIT 100`, [u.id]);
  }
  @Get('me/batches') @UseGuards(AuthGuard) batches(@CurrentUser() u: AuthUser) {
    return this.db.query(`SELECT b.id, b.name, c.title AS course FROM batch_students s JOIN batches b ON b.id=s.batch_id JOIN courses c ON c.id=b.course_id WHERE s.student_id=$1`, [u.id]);
  }
  @Get('notifications') @UseGuards(AuthGuard) notifs(@CurrentUser() u: AuthUser) {
    return this.db.query('SELECT id, title, body, is_read AS "isRead", created_at AS "createdAt" FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100', [u.id]);
  }
  @Post('notifications/read') @UseGuards(AuthGuard) async read(@CurrentUser() u: AuthUser) {
    await this.db.query('UPDATE notifications SET is_read=true WHERE user_id=$1 AND NOT is_read', [u.id]); return { ok: true };
  }
  @Post('support') @UseGuards(AuthGuard) async support(@Body() d: SupportDto, @CurrentUser() u: AuthUser) {
    return (await this.db.query('INSERT INTO support_tickets(user_id, subject, message) VALUES($1,$2,$3) RETURNING id', [u.id, d.subject, d.message]))[0];
  }

  /** Students see only their own stats. */
  @Get('me/analytics') @UseGuards(AuthGuard) @Roles('student')
  async analytics(@CurrentUser() u: AuthUser) {
    const [sum] = await this.db.query(`SELECT count(*)::int AS "testsAttempted", coalesce(round(avg(score),2),0) AS "avgScore", coalesce(max(score),0) AS "highestScore", coalesce(round(avg(accuracy),2),0) AS "accuracy" FROM test_attempts WHERE user_id=$1 AND status<>'in_progress'`, [u.id]);
    const subjects = await this.db.query(`SELECT coalesce(s.name,'General') AS subject, count(*)::int AS answered, round(100.0*sum((sa.is_correct)::int)/count(*),2) AS "accuracy"
      FROM student_answers sa JOIN test_attempts a ON a.id=sa.attempt_id JOIN questions q ON q.id=sa.question_id LEFT JOIN subjects s ON s.id=q.subject_id
      WHERE a.user_id=$1 AND sa.option_id IS NOT NULL GROUP BY 1`, [u.id]);
    const chapters = await this.db.query(`SELECT ch.title AS chapter, round(100.0*sum((sa.is_correct)::int)/count(*),2) AS "accuracy"
      FROM student_answers sa JOIN test_attempts a ON a.id=sa.attempt_id JOIN questions q ON q.id=sa.question_id JOIN chapters ch ON ch.id=q.chapter_id
      WHERE a.user_id=$1 AND sa.option_id IS NOT NULL GROUP BY 1`, [u.id]);
    const history = await this.db.query(`SELECT a.id, t.title, a.score, a.accuracy, a.submitted_at AS "submittedAt" FROM test_attempts a JOIN tests t ON t.id=a.test_id WHERE a.user_id=$1 AND a.status<>'in_progress' ORDER BY a.submitted_at DESC LIMIT 50`, [u.id]);
    const progress = await this.db.query(`SELECT c.title AS course, count(l.id)::int AS lectures, count(vp.lecture_id) FILTER (WHERE vp.completed)::int AS completed
      FROM course_enrollments e JOIN courses c ON c.id=e.course_id LEFT JOIN subjects s ON s.course_id=c.id LEFT JOIN chapters ch ON ch.subject_id=s.id LEFT JOIN topics t ON t.chapter_id=ch.id
      LEFT JOIN lectures l ON l.topic_id=t.id AND l.status='approved' LEFT JOIN video_progress vp ON vp.lecture_id=l.id AND vp.user_id=e.user_id WHERE e.user_id=$1 GROUP BY c.id`, [u.id]);
    return { ...sum, subjects, chapters, history, progress };
  }

  private async assertAccess(u: AuthUser, lectureId: string) {
    const [l] = await this.db.query(`SELECT l.*, s.course_id FROM lectures l JOIN topics t ON t.id=l.topic_id JOIN chapters ch ON ch.id=t.chapter_id JOIN subjects s ON s.id=ch.subject_id WHERE l.id=$1`, [lectureId]);
    if (!l || l.status !== 'approved') throw new NotFoundException();
    if (u.role === 'student' && !(await this.db.query('SELECT 1 FROM course_enrollments WHERE user_id=$1 AND course_id=$2', [u.id, l.course_id])).length) throw new ForbiddenException('Not enrolled');
    return l;
  }
  @Get('courses/:id/content') @UseGuards(AuthGuard)
  async content(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    if (u.role === 'student' && !(await this.db.query('SELECT 1 FROM course_enrollments WHERE user_id=$1 AND course_id=$2', [u.id, id])).length) throw new ForbiddenException('Not enrolled');
    return this.db.query(`SELECT s.name AS subject, ch.title AS chapter, t.title AS topic, l.id AS "lectureId", l.title AS lecture, l.duration_sec AS "durationSec", (l.pdf_key IS NOT NULL) AS "hasPdf", coalesce(vp.position_sec,0) AS "positionSec"
      FROM subjects s JOIN chapters ch ON ch.subject_id=s.id JOIN topics t ON t.chapter_id=ch.id JOIN lectures l ON l.topic_id=t.id AND l.status='approved'
      LEFT JOIN video_progress vp ON vp.lecture_id=l.id AND vp.user_id=$2 WHERE s.course_id=$1 ORDER BY s.name, ch.position, t.position`, [id, u.id]);
  }
  /** Tests of a course; free/practice visible to all logged-in users, others need enrollment (enforced again on /start). */
  @Get('courses/:id/tests') @UseGuards(AuthGuard)
  tests(@Param('id', ParseUUIDPipe) id: string) {
    return this.db.query(`SELECT t.id, t.title, t.duration_min AS "durationMin", s.category, s.title AS series FROM tests t JOIN test_series s ON s.id=t.series_id WHERE s.course_id=$1 AND t.is_published ORDER BY s.created_at, t.created_at`, [id]);
  }
  @Get('lectures/:id/playback') @UseGuards(AuthGuard)
  async playback(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const l = await this.assertAccess(u, id);
    if (!l.provider_video_id) throw new NotFoundException('No video');
    const [p] = await this.db.query('SELECT position_sec FROM video_progress WHERE user_id=$1 AND lecture_id=$2', [u.id, id]);
    return { ...signPlayback(l.provider_video_id, u.id), resumeAtSec: p?.position_sec ?? 0 };
  }
  @Put('lectures/:id/progress') @UseGuards(AuthGuard) @Roles('student')
  async progress(@Param('id', ParseUUIDPipe) id: string, @Body() d: ProgressDto, @CurrentUser() u: AuthUser) {
    await this.assertAccess(u, id);
    await this.db.query(`INSERT INTO video_progress(user_id, lecture_id, position_sec, completed) VALUES($1,$2,$3,$4) ON CONFLICT (user_id, lecture_id) DO UPDATE SET position_sec=$3, completed=video_progress.completed OR $4, updated_at=now()`, [u.id, id, d.positionSec, !!d.completed]);
    return { ok: true };
  }

  @Get('live/upcoming') @UseGuards(AuthGuard) @Roles('student')
  upcoming(@CurrentUser() u: AuthUser) {
    return this.db.query(`SELECT lc.id, lc.title, lc.starts_at AS "startsAt", lc.ends_at AS "endsAt", (lc.starts_at <= now() + interval '10 minutes' AND coalesce(lc.ends_at, lc.starts_at + interval '3 hours') > now()) AS "canJoin"
      FROM live_classes lc JOIN batch_students bs ON bs.batch_id=lc.batch_id WHERE bs.student_id=$1 AND coalesce(lc.ends_at, lc.starts_at + interval '3 hours') > now() ORDER BY lc.starts_at LIMIT 50`, [u.id]);
  }
  @Post('live/:id/join') @UseGuards(AuthGuard)
  async join(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    const [lc] = await this.db.query('SELECT * FROM live_classes WHERE id=$1', [id]);
    if (!lc) throw new NotFoundException();
    const teacher = u.role === 'admin' || lc.teacher_id === u.id;
    if (!teacher) {
      if (!(await this.db.query('SELECT 1 FROM batch_students WHERE batch_id=$1 AND student_id=$2', [lc.batch_id, u.id])).length) throw new ForbiddenException();
      await this.db.query('INSERT INTO attendance(live_class_id, student_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [id, u.id]);
    }
    const [usr] = await this.db.query('SELECT full_name FROM users WHERE id=$1', [u.id]);
    const p = liveProvider(); if (teacher) await p.createRoom(lc.room_name);
    return { ...(await p.joinToken(lc.room_name, u.id, usr.full_name, teacher)), room: lc.room_name, role: teacher ? 'host' : 'viewer' };
  }
}
