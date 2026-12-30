import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';

const VALID_CONTENT_TYPES = new Set([
  'course',
  'test_series',
  'lecture',
  'study_note',
  'book',
  'practice_set',
  'video',
]);

@Controller('admin/exam-selection')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin', 'content_manager')
export class ExamSelectionAdminController {
  constructor(private db: DbService) {}

  private audit(u: AuthUser, action: string, entity: string, entityId?: string, afterData?: any) {
    return this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, after_data)
       VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [u.id, action, entity, entityId ?? null, afterData ? JSON.stringify(afterData) : null],
    );
  }

  // ---- Categories CRUD ----
  @Get('categories')
  listCategories() {
    return this.db.query(
      `SELECT id, name, slug, description, icon, banner_url AS "bannerUrl", sort_order AS "sortOrder", is_active AS "isActive"
       FROM exam_categories WHERE deleted_at IS NULL ORDER BY sort_order, name`,
    );
  }

  @Post('categories')
  async createCategory(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.name?.trim()) throw new BadRequestException('Category name is required');
    const slug = (d.slug || d.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const [row] = await this.db.query(
      `INSERT INTO exam_categories (name, slug, description, icon, banner_url, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,true)
       RETURNING id, name, slug, sort_order AS "sortOrder"`,
      [d.name.trim(), slug, d.description || null, d.icon || null, d.bannerUrl || null, Number(d.sortOrder || 0)],
    );
    await this.audit(u, 'exam_category.create', 'exam_categories', row.id, row);
    return row;
  }

  @Patch('categories/:id')
  async updateCategory(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE exam_categories SET
         name = COALESCE($2, name),
         description = COALESCE($3, description),
         banner_url = COALESCE($4, banner_url),
         sort_order = COALESCE($5, sort_order),
         is_active = COALESCE($6, is_active),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, name, is_active AS "isActive"`,
      [id, d.name ?? null, d.description ?? null, d.bannerUrl ?? null, d.sortOrder != null ? Number(d.sortOrder) : null, d.isActive ?? null],
    );
    if (!row) throw new NotFoundException('Category not found');
    await this.audit(u, 'exam_category.update', 'exam_categories', id, row);
    return row;
  }

  @Delete('categories/:id')
  async deleteCategory(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE exam_categories SET deleted_at = now(), is_active = false WHERE id = $1`, [id]);
    await this.audit(u, 'exam_category.delete', 'exam_categories', id);
    return { ok: true };
  }

  // ---- Exams CRUD ----
  @Get('exams')
  listExams() {
    return this.db.query(
      `SELECT e.id, e.category_id AS "categoryId", ec.name AS "categoryName",
              e.name, e.slug, e.short_name AS "shortName", e.description,
              e.logo_url AS "logoUrl", e.banner_url AS "bannerUrl",
              e.requires_branch AS "requiresBranch", e.is_popular AS "isPopular",
              e.status, e.sort_order AS "sortOrder",
              (SELECT coalesce(json_agg(b.code ORDER BY ebm.sort_order), '[]'::json)
               FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
               WHERE ebm.exam_id = e.id AND ebm.is_active) AS "branchCodes"
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE e.deleted_at IS NULL
       ORDER BY ec.sort_order, e.sort_order, e.name`,
    );
  }

  @Post('exams')
  async createExam(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.categoryId || !d.name?.trim()) throw new BadRequestException('categoryId and name are required');
    const slug = (d.slug || d.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const [row] = await this.db.query(
      `INSERT INTO exams (category_id, name, slug, short_name, description, logo_url, banner_url, requires_branch, is_popular, status, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, name, slug, requires_branch AS "requiresBranch"`,
      [
        d.categoryId,
        d.name.trim(),
        slug,
        d.shortName || d.name.trim(),
        d.description || null,
        d.logoUrl || null,
        d.bannerUrl || null,
        Boolean(d.requiresBranch),
        Boolean(d.isPopular),
        d.status || 'active',
        Number(d.sortOrder || 0),
      ],
    );
    if (Array.isArray(d.branchIds) && d.branchIds.length) {
      for (let i = 0; i < d.branchIds.length; i++) {
        await this.db.query(
          `INSERT INTO exam_branch_map (exam_id, branch_id, sort_order, is_active) VALUES ($1,$2,$3,true) ON CONFLICT DO NOTHING`,
          [row.id, d.branchIds[i], i + 1],
        );
      }
    }
    await this.audit(u, 'exam.create', 'exams', row.id, row);
    return row;
  }

  @Patch('exams/:id')
  async updateExam(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE exams SET
         category_id = COALESCE($2, category_id),
         name = COALESCE($3, name),
         short_name = COALESCE($4, short_name),
         description = COALESCE($5, description),
         logo_url = COALESCE($6, logo_url),
         banner_url = COALESCE($7, banner_url),
         requires_branch = COALESCE($8, requires_branch),
         is_popular = COALESCE($9, is_popular),
         status = COALESCE($10, status),
         sort_order = COALESCE($11, sort_order),
         updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, name, status`,
      [
        id,
        d.categoryId ?? null,
        d.name ?? null,
        d.shortName ?? null,
        d.description ?? null,
        d.logoUrl ?? null,
        d.bannerUrl ?? null,
        d.requiresBranch ?? null,
        d.isPopular ?? null,
        d.status ?? null,
        d.sortOrder != null ? Number(d.sortOrder) : null,
      ],
    );
    if (!row) throw new NotFoundException('Exam not found');
    await this.audit(u, 'exam.update', 'exams', id, row);
    return row;
  }

  @Delete('exams/:id')
  async deleteExam(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`UPDATE exams SET deleted_at = now(), status = 'inactive' WHERE id = $1`, [id]);
    await this.audit(u, 'exam.delete', 'exams', id);
    return { ok: true };
  }

  // ---- Multi-Exam Content Mapping CRUD ----
  @Get('mappings')
  listMappings(@Query('examId') examId?: string, @Query('contentType') contentType?: string) {
    return this.db.query(
      `SELECT m.id, m.content_type AS "contentType", m.content_id AS "contentId",
              m.exam_id AS "examId", e.name AS "examName",
              m.branch_id AS "branchId", b.code AS "branchCode",
              COALESCE(c.title, ts.title, l.title, sn.title, bk.title) AS "contentTitle"
       FROM content_exam_mappings m
       JOIN exams e ON e.id = m.exam_id
       LEFT JOIN exam_branches b ON b.id = m.branch_id
       LEFT JOIN courses c ON m.content_type = 'course' AND c.id = m.content_id
       LEFT JOIN test_series ts ON m.content_type = 'test_series' AND ts.id = m.content_id
       LEFT JOIN course_lectures l ON m.content_type = 'lecture' AND l.id = m.content_id
       LEFT JOIN study_notes sn ON m.content_type = 'study_note' AND sn.id = m.content_id
       LEFT JOIN books bk ON m.content_type = 'book' AND bk.id = m.content_id
       WHERE ($1::uuid IS NULL OR m.exam_id = $1)
         AND ($2::text IS NULL OR m.content_type = $2)
       ORDER BY m.created_at DESC
       LIMIT 200`,
      [examId || null, contentType || null],
    );
  }

  @Post('mappings')
  async addMapping(
    @Body() d: { contentType: string; contentId: string; examId: string; branchId?: string | null },
    @CurrentUser() u: AuthUser,
  ) {
    if (!VALID_CONTENT_TYPES.has(d.contentType)) {
      throw new BadRequestException(`Invalid contentType. Allowed: ${[...VALID_CONTENT_TYPES].join(', ')}`);
    }
    if (!d.contentId || !d.examId) throw new BadRequestException('contentId and examId are required');
    const [row] = await this.db.query(
      `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [d.contentType, d.contentId, d.examId, d.branchId || null],
    );
    await this.audit(u, 'content_mapping.create', 'content_exam_mappings', row?.id, d);
    return { ok: true, id: row?.id ?? null };
  }

  @Delete('mappings/:id')
  async deleteMapping(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`DELETE FROM content_exam_mappings WHERE id = $1`, [id]);
    await this.audit(u, 'content_mapping.delete', 'content_exam_mappings', id);
    return { ok: true };
  }
}
