import { Body, ConflictException, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min, MinLength, IsEmail } from 'class-validator';
import { Type } from 'class-transformer';
import * as bcrypt from 'bcrypt';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { NotifyService } from '../platform/notify.service';

class TeacherDto { @IsEmail() email: string; @IsString() @MinLength(8) password: string; @IsString() fullName: string; @IsOptional() @IsString() mobile?: string; @IsOptional() @IsString() bio?: string }
class NameDto { @IsString() @MinLength(2) name: string; @IsOptional() @IsUUID() courseId?: string; @IsOptional() @IsUUID() subjectId?: string }
class TitleDto { @IsString() @MinLength(2) title: string; @IsUUID() parentId: string; @IsOptional() @Type(() => Number) @IsInt() position?: number }
class CoursePatch {
  @IsOptional() @IsInt() @Min(0) pricePaise?: number;
  @IsOptional() @IsInt() @Min(0) originalPricePaise?: number;
  @IsOptional() @IsInt() @Min(1) validityDays?: number;
  @IsOptional() @IsString() validityLabel?: string;
  @IsOptional() @IsString() thumbnailUrl?: string;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsIn(['free', 'pass', 'paid']) accessType?: string;
}
class BatchDto {
  @IsUUID() courseId: string;
  @IsOptional() @IsUUID() teacherId?: string;
  @IsString() name: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsString() thumbnailUrl?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) originalPricePaise?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) pricePaise?: number;
  @IsOptional() @IsString() validityLabel?: string;
}
class BatchPatchDto {
  @IsOptional() @IsUUID() courseId?: string;
  @IsOptional() @IsUUID() teacherId?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsString() thumbnailUrl?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) originalPricePaise?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) pricePaise?: number;
  @IsOptional() @IsString() validityLabel?: string;
}
class StudentDto { @IsUUID() studentId: string }
class EnrollDto { @IsUUID() studentId: string; @IsUUID() courseId: string }
class CouponDto { @IsString() code: string; @IsOptional() @IsInt() @Min(1) @Max(100) percentOff?: number; @IsOptional() @IsInt() @Min(1) flatOffPaise?: number; @IsOptional() @IsInt() maxUses?: number; @IsOptional() @IsDateString() expiresAt?: string }
class StatusDto { @IsIn(['approved', 'rejected']) status: 'approved' | 'rejected' }
class BroadcastDto { @IsString() title: string; @IsString() body: string; @IsOptional() @IsUUID() batchId?: string }
class BannerDto { @IsString() imageUrl: string; @IsOptional() @IsString() linkUrl?: string }
class SettingDto { @IsString() key: string; @IsString() value: string }
class RefundDto { @IsIn(['refunded', 'paid']) status: 'refunded' | 'paid' }
class ListQ { @IsOptional() @IsIn(['student', 'teacher', 'admin']) role?: string; @Type(() => Number) @IsOptional() @IsInt() @Min(1) page = 1 }

const PAGE = 25;

@Controller('admin') @UseGuards(AuthGuard) @Roles('admin')
export class AdminController {
  constructor(private db: DbService, private notify: NotifyService) {}
  private audit(u: AuthUser, action: string, entity: string, id?: string, meta?: any) {
    return this.db.query('INSERT INTO audit_logs(actor_id, action, entity, entity_id, meta) VALUES($1,$2,$3,$4,$5)', [u.id, action, entity, id ?? null, meta ?? null]);
  }

  @Get('stats') async stats() {
    const [r] = await this.db.query(`SELECT
      (SELECT count(*)::int FROM users WHERE role='student') AS students,
      (SELECT count(*)::int FROM users WHERE role='teacher') AS teachers,
      (SELECT count(*)::int FROM courses) AS courses,
      (SELECT count(*)::int FROM batches) AS batches,
      (SELECT count(*)::int FROM course_enrollments) AS enrollments,
      (SELECT coalesce(sum(amount_paise),0)::bigint FROM orders WHERE status='paid') AS "revenuePaise"`);
    return r;
  }

  @Get('users') users(@Query() q: ListQ) {
    return this.db.query(`SELECT id, email, mobile, full_name AS "fullName", role, is_active AS "isActive", created_at AS "createdAt" FROM users
      WHERE ($1::user_role IS NULL OR role=$1::user_role) ORDER BY created_at DESC LIMIT ${PAGE} OFFSET $2`, [q.role ?? null, (q.page - 1) * PAGE]);
  }
  @Post('teachers') async teacher(@Body() d: TeacherDto, @CurrentUser() u: AuthUser) {
    const email = d.email.trim().toLowerCase();
    const mobile = d.mobile?.trim() || null;
    const pw = await bcrypt.hash(d.password, 12);
    try {
      return await this.db.tx(async (c) => {
        const { rows: [t] } = await c.query(
          `INSERT INTO users(email, mobile, password_hash, full_name, role)
           VALUES($1,$2,$3,$4,'teacher')
           RETURNING id, email, mobile, full_name AS "fullName", role, is_active AS "isActive", created_at AS "createdAt"`,
          [email, mobile, pw, d.fullName.trim()],
        );
        await c.query(
          `INSERT INTO teacher_profiles(user_id, bio) VALUES($1,$2) ON CONFLICT (user_id) DO UPDATE SET bio = EXCLUDED.bio`,
          [t.id, d.bio?.trim() || null],
        );
        await c.query(
          `INSERT INTO audit_logs(actor_id, action, entity, entity_id, meta) VALUES($1,$2,$3,$4,$5)`,
          [u.id, 'teacher.create', 'user', t.id, { email }],
        );
        return t;
      });
    } catch (e: any) {
      if (e?.code === '23505') {
        throw new ConflictException('A user with this email or mobile number already exists.');
      }
      throw e;
    }
  }
  @Patch('users/:id/active') async active(@Param('id', ParseUUIDPipe) id: string, @Body() d: { isActive: boolean }, @CurrentUser() u: AuthUser) {
    await this.db.query('UPDATE users SET is_active=$2, updated_at=now() WHERE id=$1', [id, !!d.isActive]);
    await this.audit(u, 'user.active', 'user', id, { active: !!d.isActive }); return { ok: true };
  }

  @Get('categories') cats() { return this.db.query('SELECT id, name FROM categories ORDER BY name'); }
  @Post('categories') async cat(@Body() d: NameDto) { return (await this.db.query('INSERT INTO categories(name) VALUES($1) RETURNING id', [d.name]))[0]; }
  @Post('subjects') async subject(@Body() d: NameDto) { return (await this.db.query('INSERT INTO subjects(course_id, name) VALUES($1,$2) RETURNING id', [d.courseId, d.name]))[0]; }
  @Post('chapters') async chapter(@Body() d: TitleDto) { return (await this.db.query('INSERT INTO chapters(subject_id, title, position) VALUES($1,$2,$3) RETURNING id', [d.parentId, d.title, d.position ?? 0]))[0]; }
  @Post('topics') async topic(@Body() d: TitleDto) { return (await this.db.query('INSERT INTO topics(chapter_id, title, position) VALUES($1,$2,$3) RETURNING id', [d.parentId, d.title, d.position ?? 0]))[0]; }

  @Get('courses')
  @Roles('admin', 'teacher')
  courses() {
    return this.db.query(
      `SELECT id, title, description, thumbnail_url AS "thumbnailUrl",
              price_paise AS "pricePaise", original_price_paise AS "originalPricePaise",
              validity_days AS "validityDays", validity_label AS "validityLabel",
              access_type AS "accessType", status, is_published AS "isPublished",
              exam_id AS "examId", subject_id AS "subjectId", teacher_id AS "teacherId",
              CASE WHEN original_price_paise > price_paise AND original_price_paise > 0
                THEN round(((original_price_paise - price_paise)::numeric / original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent"
       FROM courses WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 200`,
    );
  }
  @Patch('courses/:id')
  @Roles('admin', 'teacher')
  async patchCourse(@Param('id', ParseUUIDPipe) id: string, @Body() d: CoursePatch, @CurrentUser() u: AuthUser) {
    const statusVal = d.isPublished === true ? 'published' : d.isPublished === false ? 'unpublished' : null;
    await this.db.query(
      `UPDATE courses SET
         price_paise = COALESCE($2, price_paise),
         original_price_paise = COALESCE($3, original_price_paise),
         validity_days = COALESCE($4, validity_days),
         validity_label = CASE WHEN $5::boolean THEN NULLIF($6, '') ELSE validity_label END,
         thumbnail_url = CASE WHEN $7::boolean THEN NULLIF($8, '') ELSE thumbnail_url END,
         is_published = COALESCE($9, is_published),
         status = COALESCE($10, status),
         title = COALESCE($11, title),
         description = COALESCE($12, description),
         access_type = COALESCE($13, access_type),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL`,
      [
        id,
        d.pricePaise ?? null,
        d.originalPricePaise ?? null,
        d.validityDays ?? null,
        d.validityLabel !== undefined,
        d.validityLabel?.trim() ?? '',
        d.thumbnailUrl !== undefined,
        d.thumbnailUrl?.trim() ?? '',
        d.isPublished ?? null,
        statusVal,
        d.title ?? null,
        d.description ?? null,
        d.accessType ?? null,
      ],
    );
    if (d.isPublished) await this.notify.toAllStudents('New course available', d.title ?? 'A new course was published');
    await this.audit(u, 'course.update', 'course', id, d); return { ok: true };
  }

  @Get('batches')
  @Roles('admin', 'teacher')
  batches() {
    return this.db.query(
      `SELECT b.id, b.name, b.course_id AS "courseId", c.title AS course,
              b.teacher_id AS "teacherId", t.full_name AS teacher,
              b.start_date AS "startDate", b.end_date AS "endDate",
              COALESCE(b.thumbnail_url, c.thumbnail_url) AS "thumbnailUrl",
              b.thumbnail_url AS "batchThumbnailUrl",
              b.original_price_paise AS "originalPricePaise",
              b.price_paise AS "pricePaise",
              b.validity_label AS "validityLabel",
              c.original_price_paise AS "courseOriginalPricePaise",
              c.price_paise AS "coursePricePaise",
              c.validity_label AS "courseValidityLabel",
              CASE WHEN b.original_price_paise > b.price_paise AND b.original_price_paise > 0
                THEN round(((b.original_price_paise - b.price_paise)::numeric / b.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              (SELECT count(*)::int FROM batch_students s WHERE s.batch_id = b.id) AS students
       FROM batches b
       JOIN courses c ON c.id = b.course_id
       LEFT JOIN users t ON t.id = b.teacher_id
       ORDER BY b.created_at DESC LIMIT 200`,
    );
  }
  @Post('batches')
  @Roles('admin', 'teacher')
  async batch(@Body() d: BatchDto, @CurrentUser() u: AuthUser) {
    const teacherId = d.teacherId ?? (u.role === 'teacher' ? u.id : null);
    const [b] = await this.db.query(
      `INSERT INTO batches(course_id, teacher_id, name, start_date, end_date, thumbnail_url, original_price_paise, price_paise, validity_label)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        d.courseId,
        teacherId,
        d.name.trim(),
        d.startDate ?? null,
        d.endDate ?? null,
        d.thumbnailUrl?.trim() || null,
        d.originalPricePaise ?? 0,
        d.pricePaise ?? 0,
        d.validityLabel?.trim() || null,
      ],
    );
    await this.audit(u, 'batch.create', 'batch', b.id, d); return b;
  }
  @Patch('batches/:id')
  @Roles('admin', 'teacher')
  async patchBatch(@Param('id', ParseUUIDPipe) id: string, @Body() d: BatchPatchDto, @CurrentUser() u: AuthUser) {
    await this.db.query(
      `UPDATE batches SET
         course_id = COALESCE($2, course_id),
         teacher_id = COALESCE($3, teacher_id),
         name = COALESCE($4, name),
         start_date = COALESCE($5, start_date),
         end_date = COALESCE($6, end_date),
         thumbnail_url = CASE WHEN $7::boolean THEN NULLIF($8, '') ELSE thumbnail_url END,
         original_price_paise = COALESCE($9, original_price_paise),
         price_paise = COALESCE($10, price_paise),
         validity_label = CASE WHEN $11::boolean THEN NULLIF($12, '') ELSE validity_label END,
         updated_at = now()
       WHERE id = $1`,
      [
        id,
        d.courseId ?? null,
        d.teacherId ?? null,
        d.name?.trim() ?? null,
        d.startDate ?? null,
        d.endDate ?? null,
        d.thumbnailUrl !== undefined,
        d.thumbnailUrl?.trim() ?? '',
        d.originalPricePaise ?? null,
        d.pricePaise ?? null,
        d.validityLabel !== undefined,
        d.validityLabel?.trim() ?? '',
      ],
    );
    await this.audit(u, 'batch.update', 'batch', id, d);
    return { ok: true };
  }
  @Patch('batches/:id/teacher') async assign(@Param('id', ParseUUIDPipe) id: string, @Body() d: { teacherId: string }) {
    await this.db.query(`UPDATE batches SET teacher_id=$2, updated_at=now() WHERE id=$1 AND EXISTS (SELECT 1 FROM users WHERE id=$2 AND role='teacher')`, [id, d.teacherId]); return { ok: true };
  }
  @Post('batches/:id/students') async addStudent(@Param('id', ParseUUIDPipe) id: string, @Body() d: StudentDto) {
    await this.db.tx(async c => {
      await c.query('INSERT INTO batch_students(batch_id, student_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [id, d.studentId]);
      await c.query(`INSERT INTO course_enrollments(user_id, course_id) SELECT $2, course_id FROM batches WHERE id=$1 ON CONFLICT DO NOTHING`, [id, d.studentId]);
    }); return { ok: true };
  }
  @Delete('batches/:id/students/:sid') async rmStudent(@Param('id', ParseUUIDPipe) id: string, @Param('sid', ParseUUIDPipe) sid: string) {
    await this.db.query('DELETE FROM batch_students WHERE batch_id=$1 AND student_id=$2', [id, sid]); return { ok: true };
  }
  @Post('enrollments') async enroll(@Body() d: EnrollDto, @CurrentUser() u: AuthUser) {
    await this.db.query('INSERT INTO course_enrollments(user_id, course_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [d.studentId, d.courseId]);
    await this.audit(u, 'enrollment.manual', 'course', d.courseId, d); return { ok: true };
  }
  @Delete('enrollments/:uid/:cid') async unenroll(@Param('uid', ParseUUIDPipe) uid: string, @Param('cid', ParseUUIDPipe) cid: string) {
    await this.db.query('DELETE FROM course_enrollments WHERE user_id=$1 AND course_id=$2', [uid, cid]); return { ok: true };
  }

  @Get('coupons') coupons() { return this.db.query('SELECT id, code, percent_off AS "percentOff", flat_off_paise AS "flatOffPaise", used_count AS "usedCount", max_uses AS "maxUses", expires_at AS "expiresAt" FROM coupons ORDER BY created_at DESC'); }
  @Post('coupons') async coupon(@Body() d: CouponDto) {
    return (await this.db.query('INSERT INTO coupons(code, percent_off, flat_off_paise, max_uses, expires_at) VALUES($1,$2,$3,$4,$5) RETURNING id', [d.code.toUpperCase(), d.percentOff ?? null, d.flatOffPaise ?? null, d.maxUses ?? null, d.expiresAt ?? null]))[0];
  }

  @Get('lectures/pending') pending() { return this.db.query(`SELECT l.id, l.title, u.full_name AS teacher FROM lectures l LEFT JOIN users u ON u.id=l.uploaded_by WHERE l.status='pending_approval' ORDER BY l.created_at`); }
  @Post('lectures/:id/status') async lectureStatus(@Param('id', ParseUUIDPipe) id: string, @Body() d: StatusDto, @CurrentUser() u: AuthUser) {
    const [l] = await this.db.query(`UPDATE lectures SET status=$2, updated_at=now() WHERE id=$1 RETURNING title, topic_id`, [id, d.status]);
    if (l && d.status === 'approved') {
      const ids = (await this.db.query(`SELECT e.user_id FROM topics t JOIN chapters ch ON ch.id=t.chapter_id JOIN subjects s ON s.id=ch.subject_id JOIN course_enrollments e ON e.course_id=s.course_id WHERE t.id=$1`, [l.topic_id])).map(r => r.user_id);
      await this.notify.send(ids, 'New lecture', l.title);
    }
    await this.audit(u, 'lecture.' + d.status, 'lecture', id); return { ok: true };
  }

  @Get('orders') orders(@Query() q: ListQ) {
    return this.db.query(`SELECT o.id, u.full_name AS student, c.title AS course, o.amount_paise AS "amountPaise", o.status, o.created_at AS "createdAt" FROM orders o JOIN users u ON u.id=o.user_id JOIN courses c ON c.id=o.course_id ORDER BY o.created_at DESC LIMIT ${PAGE} OFFSET $1`, [(q.page - 1) * PAGE]);
  }
  /** Records refund status only; the actual refund is issued from the Razorpay dashboard/API. */
  @Post('orders/:id/refund-status') async refund(@Param('id', ParseUUIDPipe) id: string, @Body() d: RefundDto, @CurrentUser() u: AuthUser) {
    await this.db.query('UPDATE orders SET status=$2, updated_at=now() WHERE id=$1', [id, d.status]);
    if (d.status === 'refunded') await this.db.query(`DELETE FROM course_enrollments WHERE order_id=$1`, [id]);
    await this.audit(u, 'order.refund_status', 'order', id, d); return { ok: true };
  }

  @Post('notifications') async broadcast(@Body() d: BroadcastDto, @CurrentUser() u: AuthUser) {
    d.batchId ? await this.notify.toBatch(d.batchId, d.title, d.body) : await this.notify.toAllStudents(d.title, d.body);
    await this.audit(u, 'notification.broadcast', 'notification'); return { ok: true };
  }
  @Post('announcements') async announce(@Body() d: BroadcastDto, @CurrentUser() u: AuthUser) {
    await this.db.query('INSERT INTO announcements(title, body, batch_id, created_by) VALUES($1,$2,$3,$4)', [d.title, d.body, d.batchId ?? null, u.id]);
    d.batchId ? await this.notify.toBatch(d.batchId, d.title, d.body) : await this.notify.toAllStudents(d.title, d.body); return { ok: true };
  }
  @Post('banners') async banner(@Body() d: BannerDto) { return (await this.db.query('INSERT INTO banners(image_url, link_url) VALUES($1,$2) RETURNING id', [d.imageUrl, d.linkUrl ?? null]))[0]; }
  @Post('settings') async setting(@Body() d: SettingDto) {
    await this.db.query('INSERT INTO system_settings(key,value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=now()', [d.key, d.value]); return { ok: true };
  }
  @Get('settings') settings() { return this.db.query('SELECT key, value FROM system_settings ORDER BY key'); }

  @Get('reports/revenue') revenue() {
    return this.db.query(`SELECT to_char(date_trunc('month', created_at),'YYYY-MM') AS month, count(*)::int AS orders, sum(amount_paise)::bigint AS "revenuePaise" FROM orders WHERE status='paid' GROUP BY 1 ORDER BY 1 DESC LIMIT 24`);
  }
  @Get('reports/students') studentPerf() {
    return this.db.query(`SELECT u.id, u.full_name AS name, count(a.id)::int AS attempts, round(avg(a.score),2) AS "avgScore", round(avg(a.accuracy),2) AS "avgAccuracy" FROM users u LEFT JOIN test_attempts a ON a.user_id=u.id AND a.status<>'in_progress' WHERE u.role='student' GROUP BY u.id ORDER BY "avgScore" DESC NULLS LAST LIMIT 200`);
  }
  @Get('reports/revenue.csv') async csv(@Res() res: any) {
    const rows = await this.revenue();
    res.setHeader('Content-Type', 'text/csv'); res.setHeader('Content-Disposition', 'attachment; filename="revenue.csv"');
    res.send('month,orders,revenue_inr\n' + rows.map((r: any) => `${r.month},${r.orders},${(Number(r.revenuePaise) / 100).toFixed(2)}`).join('\n'));
  }
}
