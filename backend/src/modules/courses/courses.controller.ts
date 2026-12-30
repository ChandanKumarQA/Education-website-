import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';

class CreateCourseDto {
  @IsString() @MinLength(3) title: string;
  @IsOptional() @IsString() description?: string;
  @IsInt() @Min(0) pricePaise: number;
}
class PageDto { @Type(() => Number) @IsOptional() @IsInt() @Min(1) page = 1; @Type(() => Number) @IsOptional() @IsInt() @Min(1) limit = 20; }

@Controller('courses')
export class CoursesController {
  constructor(private db: DbService) {}

  @Get() async list(@Query() q: PageDto) {
    const limit = Math.min(q.limit, 50);
    return this.db.query(
      `SELECT id, title, description, price_paise AS "pricePaise", thumbnail_url AS "thumbnailUrl"
       FROM courses WHERE is_published ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, (q.page - 1) * limit]);
  }

  @Get('mine') @UseGuards(AuthGuard) @Roles('student')
  mine(@CurrentUser() u: AuthUser) {
    return this.db.query(
      `SELECT c.id, c.title, e.access_start_date AS "activatedAt", e.access_expiry_date AS "expiresAt"
       FROM course_enrollments e JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = $1 AND e.enrollment_status = 'active'
         AND (e.access_expiry_date IS NULL OR e.access_expiry_date > now())`, [u.id]);
  }

  @Get(':id') async one(@Param('id', ParseUUIDPipe) id: string) {
    const [c] = await this.db.query(`SELECT id, title, description, price_paise AS "pricePaise" FROM courses WHERE id=$1 AND is_published`, [id]);
    if (!c) throw new NotFoundException();
    return c;
  }

  @Post() @UseGuards(AuthGuard) @Roles('admin')
  async create(@Body() d: CreateCourseDto, @CurrentUser() u: AuthUser) {
    const [c] = await this.db.query(
      `INSERT INTO courses(title, description, price_paise, created_by, is_published) VALUES($1,$2,$3,$4,true) RETURNING id`,
      [d.title, d.description ?? null, d.pricePaise, u.id]);
    await this.db.query(`INSERT INTO audit_logs(actor_id, action, entity, entity_id) VALUES($1,'course.create','course',$2)`, [u.id, c.id]);
    return c;
  }
}
