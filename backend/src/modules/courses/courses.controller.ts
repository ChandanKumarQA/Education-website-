import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';

class CreateCourseDto {
  @IsString() @MinLength(3) title: string;
  @IsOptional() @IsString() description?: string;
  @IsInt() @Min(0) pricePaise: number;
  @IsOptional() @IsInt() @Min(0) originalPricePaise?: number;
  @IsOptional() @IsString() thumbnailUrl?: string;
  @IsOptional() @IsInt() @Min(1) validityDays?: number;
  @IsOptional() @IsString() validityLabel?: string;
}
class PageDto { @Type(() => Number) @IsOptional() @IsInt() @Min(1) page = 1; @Type(() => Number) @IsOptional() @IsInt() @Min(1) limit = 20; }

@Controller('courses')
export class CoursesController {
  constructor(private db: DbService) {}

  @Get() async list(@Query() q: PageDto) {
    const limit = Math.min(q.limit, 50);
    return this.db.query(
      `SELECT id, title, description, price_paise AS "pricePaise", original_price_paise AS "originalPricePaise",
              validity_days AS "validityDays", validity_label AS "validityLabel", thumbnail_url AS "thumbnailUrl",
              CASE WHEN original_price_paise > price_paise AND original_price_paise > 0
                THEN round(((original_price_paise - price_paise)::numeric / original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent"
       FROM courses WHERE is_published AND deleted_at IS NULL ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, (q.page - 1) * limit]);
  }

  @Get('mine') @UseGuards(AuthGuard) @Roles('student')
  mine(@CurrentUser() u: AuthUser) {
    return this.db.query(
      `SELECT c.id, c.title, c.thumbnail_url AS "thumbnailUrl", e.access_start_date AS "activatedAt", e.access_expiry_date AS "expiresAt"
       FROM course_enrollments e JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = $1 AND e.enrollment_status = 'active'
         AND (e.access_expiry_date IS NULL OR e.access_expiry_date > now())`, [u.id]);
  }

  @Get(':id') async one(@Param('id', ParseUUIDPipe) id: string) {
    const [c] = await this.db.query(
      `SELECT id, title, description, price_paise AS "pricePaise", original_price_paise AS "originalPricePaise",
              validity_days AS "validityDays", validity_label AS "validityLabel", thumbnail_url AS "thumbnailUrl",
              CASE WHEN original_price_paise > price_paise AND original_price_paise > 0
                THEN round(((original_price_paise - price_paise)::numeric / original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent"
       FROM courses WHERE id=$1 AND is_published AND deleted_at IS NULL`, [id]);
    if (!c) throw new NotFoundException();
    return c;
  }

  @Post() @UseGuards(AuthGuard) @Roles('admin')
  async create(@Body() d: CreateCourseDto, @CurrentUser() u: AuthUser) {
    const [c] = await this.db.query(
      `INSERT INTO courses(title, description, price_paise, original_price_paise, thumbnail_url, validity_days, validity_label, created_by, is_published, status)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,true,'published') RETURNING id`,
      [d.title, d.description ?? null, d.pricePaise, d.originalPricePaise ?? 0, d.thumbnailUrl?.trim() || null, d.validityDays ?? 365, d.validityLabel?.trim() || null, u.id]);
    await this.db.query(`INSERT INTO audit_logs(actor_id, action, entity, entity_id) VALUES($1,'course.create','course',$2)`, [u.id, c.id]);
    return c;
  }
}
