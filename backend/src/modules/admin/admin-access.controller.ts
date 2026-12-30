import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { DbService } from '../../database/db.service';
import {
  computeAccessStatus,
  computeRollingExpiry,
  DEFAULT_VALIDITY_DAYS,
  getDefaultValiditySettings,
} from '../../common/validity';

@Controller('admin/access')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin')
export class AdminAccessController {
  constructor(private db: DbService) {}

  @Get('settings')
  settings() {
    return getDefaultValiditySettings(this.db);
  }

  @Patch('settings')
  async updateSettings(
    @CurrentUser() admin: AuthUser,
    @Body() body: { defaultValidityDays?: number; renewalPolicy?: 'stack_after_expiry' | 'immediate' },
  ) {
    const cur = await getDefaultValiditySettings(this.db);
    const days = Number(body.defaultValidityDays ?? cur.defaultValidityDays);
    const next = {
      defaultValidityDays: Number.isFinite(days) && days > 0 ? Math.min(Math.floor(days), 3650) : DEFAULT_VALIDITY_DAYS,
      renewalPolicy: body.renewalPolicy === 'immediate' ? 'immediate' : 'stack_after_expiry',
    };
    await this.db.query(
      `INSERT INTO system_settings (key, value, updated_at)
       VALUES ('content_validity', $1, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(next)],
    );
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'update_validity_settings', 'system_settings', 'content_validity', $2)`,
      [admin.id, JSON.stringify(next)],
    );
    return next;
  }

  @Get('enrollments')
  async listEnrollments(@Query('search') search?: string) {
    const params: unknown[] = [];
    let whereSql = '';
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      whereSql = `WHERE (u.full_name ILIKE $1 OR u.email ILIKE $1 OR COALESCE(u.mobile, '') ILIKE $1 OR c.title ILIKE $1)`;
    }

    const rows = await this.db.query(
      `SELECT
         ce.user_id AS "studentId",
         u.full_name AS "studentName",
         u.email AS "studentEmail",
         u.mobile AS "studentMobile",
         ce.course_id AS "courseId",
         c.title AS "courseName",
         c.validity_days AS "validityDays",
         ce.enrollment_status AS "enrollmentStatus",
         ce.access_source AS "accessSource",
         ce.access_start_date AS "accessStartDate",
         ce.access_expiry_date AS "accessExpiryDate",
         ce.enrolled_at AS "enrolledAt",
         COALESCE(o.status::text, 'complimentary') AS "paymentStatus"
       FROM course_enrollments ce
       JOIN users u ON u.id = ce.user_id
       JOIN courses c ON c.id = ce.course_id
       LEFT JOIN orders o ON o.id = ce.order_id
       ${whereSql}
       ORDER BY ce.enrolled_at DESC
       LIMIT 200`,
      params,
    );
    return rows.map((r: any) => ({ ...r, ...computeAccessStatus(r.accessExpiryDate, r.enrollmentStatus) }));
  }

  @Get('test-series-enrollments')
  async listTestSeriesEnrollments(@Query('search') search?: string) {
    const params: unknown[] = [];
    let whereSql = '';
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      whereSql = `WHERE (u.full_name ILIKE $1 OR u.email ILIKE $1 OR COALESCE(u.mobile, '') ILIKE $1 OR ts.title ILIKE $1)`;
    }
    const rows = await this.db.query(
      `SELECT
         tse.student_id AS "studentId",
         u.full_name AS "studentName",
         u.email AS "studentEmail",
         u.mobile AS "studentMobile",
         tse.test_series_id AS "testSeriesId",
         ts.title AS "testSeriesName",
         ts.validity_days AS "validityDays",
         tse.enrollment_status AS "enrollmentStatus",
         tse.access_source AS "accessSource",
         tse.access_start_date AS "accessStartDate",
         tse.access_expiry_date AS "accessExpiryDate"
       FROM test_series_enrollments tse
       JOIN users u ON u.id = tse.student_id
       JOIN test_series ts ON ts.id = tse.test_series_id
       ${whereSql}
       ORDER BY tse.access_start_date DESC
       LIMIT 200`,
      params,
    );
    return rows.map((r: any) => ({ ...r, ...computeAccessStatus(r.accessExpiryDate, r.enrollmentStatus) }));
  }

  @Post('grant')
  async grantAccess(
    @CurrentUser() admin: AuthUser,
    @Body() body: { studentId: string; courseId: string; validityDays?: number; reason?: string },
  ) {
    const settings = await getDefaultValiditySettings(this.db);
    const { startsAt, expiresAt, validityDays } = computeRollingExpiry(
      new Date(),
      body.validityDays && body.validityDays > 0 ? body.validityDays : settings.defaultValidityDays,
      null,
      'immediate',
    );

    await this.db.query(
      `INSERT INTO course_enrollments (user_id, course_id, enrollment_status, access_start_date, access_expiry_date, access_source)
       VALUES ($1, $2, 'active', $3, $4, 'complimentary')
       ON CONFLICT (user_id, course_id) DO UPDATE
         SET enrollment_status = 'active',
             access_start_date = EXCLUDED.access_start_date,
             access_expiry_date = EXCLUDED.access_expiry_date,
             access_source = 'admin'`,
      [body.studentId, body.courseId, startsAt.toISOString(), expiresAt.toISOString()],
    );

    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'grant_course_access', 'course_enrollments', $2, $3)`,
      [
        admin.id,
        `${body.studentId}:${body.courseId}`,
        JSON.stringify({ reason: body.reason || 'Admin granted access', validityDays, expiresAt: expiresAt.toISOString() }),
      ],
    );

    return { ok: true, validityDays, startsAt: startsAt.toISOString(), expiresAt: expiresAt.toISOString() };
  }

  @Post('revoke')
  async revokeAccess(
    @CurrentUser() admin: AuthUser,
    @Body() body: { studentId: string; courseId: string; reason?: string },
  ) {
    await this.db.query(
      `UPDATE course_enrollments SET enrollment_status = 'revoked' WHERE user_id = $1 AND course_id = $2`,
      [body.studentId, body.courseId],
    );

    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'revoke_course_access', 'course_enrollments', $2, $3)`,
      [admin.id, `${body.studentId}:${body.courseId}`, JSON.stringify({ reason: body.reason || 'Admin revoked access' })],
    );

    return { ok: true };
  }

  @Post('extend')
  async extendValidity(
    @CurrentUser() admin: AuthUser,
    @Body() body: { studentId: string; courseId: string; expiryDate?: string; addDays?: number; reason?: string },
  ) {
    let nextExpiry: string;
    if (body.addDays && Number(body.addDays) > 0) {
      const [cur] = await this.db.query(
        `SELECT access_expiry_date FROM course_enrollments WHERE user_id = $1 AND course_id = $2`,
        [body.studentId, body.courseId],
      );
      nextExpiry = computeRollingExpiry(new Date(), Number(body.addDays), cur?.access_expiry_date, 'stack_after_expiry').expiresAt.toISOString();
    } else if (body.expiryDate) {
      nextExpiry = new Date(body.expiryDate).toISOString();
    } else {
      const settings = await getDefaultValiditySettings(this.db);
      nextExpiry = computeRollingExpiry(new Date(), settings.defaultValidityDays, null, 'immediate').expiresAt.toISOString();
    }

    await this.db.query(
      `UPDATE course_enrollments
       SET access_expiry_date = $3, enrollment_status = 'active'
       WHERE user_id = $1 AND course_id = $2`,
      [body.studentId, body.courseId, nextExpiry],
    );

    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'extend_course_validity', 'course_enrollments', $2, $3)`,
      [admin.id, `${body.studentId}:${body.courseId}`, JSON.stringify({ expiryDate: nextExpiry, addDays: body.addDays || null, reason: body.reason || 'Extended validity' })],
    );

    return { ok: true, expiryDate: nextExpiry };
  }

  @Post('test-series/extend')
  async extendTestSeriesValidity(
    @CurrentUser() admin: AuthUser,
    @Body() body: { studentId: string; testSeriesId: string; expiryDate?: string; addDays?: number; reason?: string },
  ) {
    let nextExpiry: string;
    if (body.addDays && Number(body.addDays) > 0) {
      const [cur] = await this.db.query(
        `SELECT access_expiry_date FROM test_series_enrollments WHERE student_id = $1 AND test_series_id = $2`,
        [body.studentId, body.testSeriesId],
      );
      nextExpiry = computeRollingExpiry(new Date(), Number(body.addDays), cur?.access_expiry_date, 'stack_after_expiry').expiresAt.toISOString();
    } else if (body.expiryDate) {
      nextExpiry = new Date(body.expiryDate).toISOString();
    } else {
      const settings = await getDefaultValiditySettings(this.db);
      nextExpiry = computeRollingExpiry(new Date(), settings.defaultValidityDays, null, 'immediate').expiresAt.toISOString();
    }

    await this.db.query(
      `UPDATE test_series_enrollments
       SET access_expiry_date = $3, enrollment_status = 'active'
       WHERE student_id = $1 AND test_series_id = $2`,
      [body.studentId, body.testSeriesId, nextExpiry],
    );
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'extend_test_series_validity', 'test_series_enrollments', $2, $3)`,
      [admin.id, `${body.studentId}:${body.testSeriesId}`, JSON.stringify({ expiryDate: nextExpiry, addDays: body.addDays || null, reason: body.reason || 'Extended validity' })],
    );
    return { ok: true, expiryDate: nextExpiry };
  }

  @Patch('course-validity/:id')
  async updateCourseValidity(@Param('id', ParseUUIDPipe) id: string, @Body() body: { validityDays: number }, @CurrentUser() admin: AuthUser) {
    const days = Math.max(1, Math.min(Math.floor(Number(body.validityDays || DEFAULT_VALIDITY_DAYS)), 3650));
    await this.db.query(`UPDATE courses SET validity_days = $2, updated_at = now() WHERE id = $1`, [id, days]);
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta) VALUES ($1, 'course_validity_update', 'courses', $2, $3)`,
      [admin.id, id, JSON.stringify({ validityDays: days })],
    );
    return { ok: true, validityDays: days };
  }

  @Patch('test-series-validity/:id')
  async updateSeriesValidity(@Param('id', ParseUUIDPipe) id: string, @Body() body: { validityDays: number }, @CurrentUser() admin: AuthUser) {
    const days = Math.max(1, Math.min(Math.floor(Number(body.validityDays || DEFAULT_VALIDITY_DAYS)), 3650));
    await this.db.query(`UPDATE test_series SET validity_days = $2, updated_at = now() WHERE id = $1`, [id, days]);
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta) VALUES ($1, 'test_series_validity_update', 'test_series', $2, $3)`,
      [admin.id, id, JSON.stringify({ validityDays: days })],
    );
    return { ok: true, validityDays: days };
  }
}
