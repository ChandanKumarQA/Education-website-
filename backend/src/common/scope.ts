import { ForbiddenException } from '@nestjs/common';
import { DbService } from '../database/db.service';
import { AuthUser } from './auth';

/** Teachers may only touch courses/batches assigned to them. Admins pass. */
export async function assertTeacherCourse(db: DbService, u: AuthUser, courseId: string) {
  if (u.role === 'admin') return;
  const r = await db.query('SELECT 1 FROM batches WHERE teacher_id=$1 AND course_id=$2 LIMIT 1', [u.id, courseId]);
  if (!r.length) throw new ForbiddenException('Course not assigned to you');
}
export async function assertTeacherBatch(db: DbService, u: AuthUser, batchId: string) {
  if (u.role === 'admin') return;
  const r = await db.query('SELECT 1 FROM batches WHERE id=$1 AND teacher_id=$2', [batchId, u.id]);
  if (!r.length) throw new ForbiddenException('Batch not assigned to you');
}
