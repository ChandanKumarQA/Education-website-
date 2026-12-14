import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { DbService } from '../../database/db.service';

@Controller('admin/access')
@UseGuards(AuthGuard)
@Roles('admin')
export class AdminAccessController {
  constructor(private db: DbService) {}

  @Get('enrollments')
  async listEnrollments(@Query('search') search?: string) {
    const params: unknown[] = [];
    let whereSql = '';
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      whereSql = `WHERE (u.full_name ILIKE $1 OR u.email ILIKE $1 OR COALESCE(u.mobile, '') ILIKE $1 OR c.title ILIKE $1)`;
    }

    return this.db.query(
      `SELECT
         ce.user_id AS "studentId",
         u.full_name AS "studentName",
         u.email AS "studentEmail",
         u.mobile AS "studentMobile",
         ce.course_id AS "courseId",
         c.title AS "courseName",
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
  }

  @Post('grant')
  async grantAccess(
    @CurrentUser() admin: AuthUser,
    @Body() body: { studentId: string; courseId: string; validityDays?: number; reason?: string },
  ) {
    const expiryDate =
      body.validityDays && body.validityDays > 0
        ? new Date(Date.now() + body.validityDays * 86400000).toISOString()
        : null;

    await this.db.query(
      `INSERT INTO course_enrollments (user_id, course_id, enrollment_status, access_start_date, access_expiry_date, access_source)
       VALUES ($1, $2, 'active', now(), $3, 'complimentary')
       ON CONFLICT (user_id, course_id) DO UPDATE
         SET enrollment_status = 'active',
             access_expiry_date = EXCLUDED.access_expiry_date,
             access_source = 'admin'`,
      [body.studentId, body.courseId, expiryDate],
    );

    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'grant_course_access', 'course_enrollments', $2, $3)`,
      [
        admin.id,
        `${body.studentId}:${body.courseId}`,
        JSON.stringify({ reason: body.reason || 'Admin granted access', validityDays: body.validityDays || 'lifetime' }),
      ],
    );

    return { ok: true };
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
    @Body() body: { studentId: string; courseId: string; expiryDate: string; reason?: string },
  ) {
    await this.db.query(
      `UPDATE course_enrollments
       SET access_expiry_date = $3, enrollment_status = 'active'
       WHERE user_id = $1 AND course_id = $2`,
      [body.studentId, body.courseId, body.expiryDate],
    );

    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'extend_course_validity', 'course_enrollments', $2, $3)`,
      [admin.id, `${body.studentId}:${body.courseId}`, JSON.stringify({ expiryDate: body.expiryDate, reason: body.reason || 'Extended validity' })],
    );

    return { ok: true };
  }
}
