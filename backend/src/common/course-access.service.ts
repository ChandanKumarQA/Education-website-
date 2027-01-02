import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DbService } from '../database/db.service';

@Injectable()
export class CourseAccessService {
  constructor(private db: DbService) {}

  async checkCourseEnrollment(studentId: string, courseId: string): Promise<boolean> {
    const rows = await this.db.query(
      `SELECT 1 FROM course_enrollments
       WHERE user_id = $1 AND course_id = $2 AND enrollment_status = 'active'
       LIMIT 1`,
      [studentId, courseId],
    );
    return rows.length > 0;
  }

  async checkCourseValidity(studentId: string, courseId: string): Promise<boolean> {
    const rows = await this.db.query(
      `SELECT enrollment_status, access_expiry_date
       FROM course_enrollments
       WHERE user_id = $1 AND course_id = $2
       LIMIT 1`,
      [studentId, courseId],
    );
    const row = rows[0];
    if (!row || row.enrollment_status !== 'active') return false;
    if (row.access_expiry_date && new Date(row.access_expiry_date) < new Date()) {
      return false;
    }
    return true;
  }

  async checkLiveClassAccess(studentId: string, liveClassId: string): Promise<boolean> {
    const rows = await this.db.query(
      `SELECT lc.course_id, lc.access_type, b.course_id AS batch_course_id, c.exam_id
       FROM live_classes lc
       JOIN batches b ON b.id = lc.batch_id
       LEFT JOIN courses c ON c.id = COALESCE(lc.course_id, b.course_id)
       WHERE lc.id = $1`,
      [liveClassId],
    );
    const lc = rows[0];
    if (!lc) throw new NotFoundException('Live class not found');
    if (String(lc.access_type || '').toLowerCase() === 'free') {
      return true;
    }
    const courseId = lc.course_id || lc.batch_course_id;
    const valid = await this.checkCourseValidity(studentId, courseId);
    if (valid) return true;

    // Also allow active EngineersGuru Pass / complimentary test Pass holders (respecting exam scope).
    const passRows = await this.db.query(
      `SELECT 1 FROM entitlements
       WHERE user_id = $1
         AND revoked_at IS NULL
         AND starts_at <= now()
         AND ends_at > now()
         AND (
           scope IS NULL
           OR scope->>'type' = 'all'
           OR ($2::text IS NOT NULL AND scope->'ids' ? $2::text)
         )
       LIMIT 1`,
      [studentId, lc.exam_id || null],
    );
    if (passRows.length > 0) return true;

    throw new ForbiddenException(
      'This content is available only to enrolled students or Pass holders. Please purchase the course or activate Pass to join.',
    );
  }

  async checkVideoAccess(studentId: string, lectureId: string): Promise<boolean> {
    const rows = await this.db.query(
      `SELECT s.course_id
       FROM lectures l
       JOIN topics t ON t.id = l.topic_id
       JOIN chapters ch ON ch.id = t.chapter_id
       JOIN subjects s ON s.id = ch.subject_id
       WHERE l.id = $1`,
      [lectureId],
    );
    const lec = rows[0];
    if (!lec) throw new NotFoundException('Lecture not found');
    const valid = await this.checkCourseValidity(studentId, lec.course_id);
    if (!valid) {
      throw new ForbiddenException(
        'This content is available only to enrolled students. Please purchase the course to access it.',
      );
    }
    return true;
  }

  async checkTestAccess(studentId: string, testId: string): Promise<boolean> {
    const rows = await this.db.query(
      `SELECT t.course_id, t.access_type, ts.course_id AS series_course_id, ts.category
       FROM tests t
       JOIN test_series ts ON ts.id = t.series_id
       WHERE t.id = $1`,
      [testId],
    );
    const test = rows[0];
    if (!test) throw new NotFoundException('Test not found');
    if (test.access_type === 'free' || test.category === 'free') return true;

    const courseId = test.course_id || test.series_course_id;
    if (!courseId) return true;

    const valid = await this.checkCourseValidity(studentId, courseId);
    if (!valid) {
      throw new ForbiddenException(
        'This content is available only to enrolled students. Please purchase the course to access it.',
      );
    }
    return true;
  }

  async getStudentCourses(studentId: string) {
    return this.db.query(
      `SELECT c.id, c.title, c.description, c.price_paise AS "pricePaise",
              ce.enrollment_status AS "enrollmentStatus", ce.access_expiry_date AS "accessExpiryDate",
              ce.enrolled_at AS "enrolledAt"
       FROM course_enrollments ce
       JOIN courses c ON c.id = ce.course_id
       WHERE ce.user_id = $1 AND ce.enrollment_status = 'active'
         AND (ce.access_expiry_date IS NULL OR ce.access_expiry_date > now())
       ORDER BY ce.enrolled_at DESC`,
      [studentId],
    );
  }

  async checkBatchAccess(studentId: string, batchId: string): Promise<boolean> {
    const rows = await this.db.query(
      `SELECT 1 FROM batch_students WHERE student_id = $1 AND batch_id = $2 LIMIT 1`,
      [studentId, batchId],
    );
    return rows.length > 0;
  }

  async getCourseLiveClasses(studentId: string, courseId: string) {
    const valid = await this.checkCourseValidity(studentId, courseId);
    if (!valid) {
      throw new ForbiddenException(
        'This content is available only to enrolled students. Please purchase the course to access it.',
      );
    }
    return this.db.query(
      `SELECT lc.id, lc.title, lc.description, lc.starts_at AS "startsAt",
              lc.start_time AS "startTime", lc.end_time AS "endTime",
              lc.provider, lc.status, b.name AS "batchName", u.full_name AS "teacherName"
       FROM live_classes lc
       JOIN batches b ON b.id = lc.batch_id
       JOIN users u ON u.id = lc.teacher_id
       WHERE COALESCE(lc.course_id, b.course_id) = $1
       ORDER BY lc.starts_at ASC`,
      [courseId],
    );
  }

  async getCourseRecordedVideos(studentId: string, courseId: string) {
    const valid = await this.checkCourseValidity(studentId, courseId);
    if (!valid) {
      throw new ForbiddenException(
        'This content is available only to enrolled students. Please purchase the course to access it.',
      );
    }
    return this.db.query(
      `SELECT l.id, l.title, l.description, l.duration_sec AS "durationSec",
              l.display_order AS "displayOrder", l.status, s.name AS "subjectName", ch.title AS "chapterTitle"
       FROM lectures l
       LEFT JOIN topics t ON t.id = l.topic_id
       LEFT JOIN chapters ch ON ch.id = COALESCE(l.chapter_id, t.chapter_id)
       LEFT JOIN subjects s ON s.id = COALESCE(l.subject_id, ch.subject_id)
       WHERE COALESCE(l.course_id, s.course_id) = $1
       ORDER BY l.display_order ASC, l.created_at ASC`,
      [courseId],
    );
  }
}
