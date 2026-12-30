import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, OptionalAuthGuard } from '../../common/auth';
import { EntitlementService } from '../../common/entitlement.service';
import { signPlayback } from '../platform/video.signer';
import { calcWatchProgress } from './video-storage.service';

@Controller('learn')
export class StudentVideoController {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  private async hasCourseAccess(u: AuthUser | undefined, courseId: string): Promise<boolean> {
    if (!u) return false;
    if (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher') return true;
    if (await this.entitlements.hasEntitlement(u.id, 'coaching.premium')) return true;
    const enrolled = await this.db.query(
      `SELECT 1 FROM course_enrollments
       WHERE user_id = $1 AND course_id = $2 AND enrollment_status = 'active'
         AND (access_expiry_date IS NULL OR access_expiry_date > now())`,
      [u.id, courseId],
    );
    if (enrolled.length > 0) return true;
    const viaPackage = await this.db.query(
      `SELECT 1 FROM package_enrollments pe
       JOIN course_package_items pi ON pi.package_id = pe.package_id
       WHERE pe.user_id = $1 AND pe.status = 'active' AND pe.expires_at > now()
         AND pi.item_type = 'course' AND pi.item_id = $2`,
      [u.id, courseId],
    );
    return viaPackage.length > 0;
  }

  @Get('courses/:courseId/curriculum')
  @UseGuards(OptionalAuthGuard)
  async curriculum(@Param('courseId', ParseUUIDPipe) courseId: string, @CurrentUser() u?: AuthUser) {
    const [course] = await this.db.query(
      `SELECT id, title, description, thumbnail_url AS "thumbnailUrl", price_paise AS "pricePaise", access_type AS "accessType"
       FROM courses WHERE id = $1 AND deleted_at IS NULL`,
      [courseId],
    );
    if (!course) throw new NotFoundException('Course not found');
    const courseUnlocked = course.accessType === 'free' || (await this.hasCourseAccess(u, courseId));

    const sections = await this.db.query(
      `SELECT id, title, description, sort_order AS "sortOrder"
       FROM course_sections WHERE course_id = $1 AND deleted_at IS NULL ORDER BY sort_order, created_at`,
      [courseId],
    );

    const lectures = await this.db.query(
      `SELECT l.id, l.section_id AS "sectionId", l.title, l.description,
              l.thumbnail_url AS "thumbnailUrl", l.access_type AS "accessType",
              l.allow_download AS "allowDownload", l.sort_order AS "sortOrder",
              v.duration_sec AS "durationSec", v.status AS "videoStatus",
              wh.position_sec AS "positionSec", wh.watched_percent AS "watchedPercent",
              wh.completed
       FROM course_lectures l
       LEFT JOIN video_assets v ON v.id = l.video_asset_id AND v.deleted_at IS NULL
       LEFT JOIN video_watch_history wh ON wh.lecture_id = l.id AND wh.user_id = $2
       WHERE l.course_id = $1 AND l.status = 'published' AND l.deleted_at IS NULL
       ORDER BY l.sort_order, l.created_at`,
      [courseId, u?.id || '00000000-0000-0000-0000-000000000000'],
    );

    const map = new Map<string, any[]>();
    for (const l of lectures) {
      const unlocked = l.accessType === 'free' || courseUnlocked;
      const arr = map.get(l.sectionId) || [];
      arr.push({ ...l, locked: !unlocked });
      map.set(l.sectionId, arr);
    }

    return {
      course,
      courseUnlocked,
      sections: sections.map((s) => ({ ...s, lectures: map.get(s.id) || [] })),
    };
  }

  @Get('lectures/:lectureId/playback')
  @UseGuards(OptionalAuthGuard)
  async playback(@Param('lectureId', ParseUUIDPipe) lectureId: string, @CurrentUser() u?: AuthUser) {
    const [l] = await this.db.query(
      `SELECT l.*, v.source_type, v.provider, v.provider_asset_id, v.storage_key,
              v.external_url, v.hls_playback_url, v.duration_sec, v.resolutions,
              v.status AS "videoStatus", v.thumbnail_url AS "videoThumb",
              t.full_name AS "teacherName"
       FROM course_lectures l
       LEFT JOIN video_assets v ON v.id = l.video_asset_id AND v.deleted_at IS NULL
       LEFT JOIN users t ON t.id = l.teacher_id
       WHERE l.id = $1 AND l.status = 'published' AND l.deleted_at IS NULL`,
      [lectureId],
    );
    if (!l) throw new NotFoundException('Lecture not found');

    const unlocked = l.access_type === 'free' || (await this.hasCourseAccess(u, l.course_id));
    if (!unlocked) {
      throw new ForbiddenException('Active Pass or course enrollment required to watch this lecture');
    }

    // Determine Prev / Next lecture inside the same course
    const ordered = await this.db.query<{ id: string }>(
      `SELECT l.id FROM course_lectures l
       JOIN course_sections s ON s.id = l.section_id
       WHERE l.course_id = $1 AND l.status = 'published' AND l.deleted_at IS NULL
       ORDER BY s.sort_order, l.sort_order, l.created_at`,
      [l.course_id],
    );
    const idx = ordered.findIndex((o) => o.id === lectureId);
    const prevLectureId = idx > 0 ? ordered[idx - 1].id : null;
    const nextLectureId = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1].id : null;

    let playbackUrl: string | null = null;
    let playbackType: 'hls' | 'mp4' | 'youtube' | 'vimeo' | 'none' = 'none';
    let expiresAt: number | null = null;

    if (l.source_type === 'external' && l.external_url) {
      playbackUrl = l.external_url;
      if (l.external_url.includes('youtube')) playbackType = 'youtube';
      else if (l.external_url.includes('vimeo')) playbackType = 'vimeo';
      else if (l.external_url.toLowerCase().includes('.m3u8')) playbackType = 'hls';
      else playbackType = 'mp4';
    } else if (l.hls_playback_url) {
      playbackUrl = l.hls_playback_url;
      playbackType = 'hls';
    } else if ((l.provider_asset_id || l.storage_key) && process.env.VIDEO_SIGNING_SECRET) {
      const signed = signPlayback(l.provider_asset_id || l.storage_key, u?.id || 'guest', 900);
      playbackUrl = signed.url;
      expiresAt = signed.expiresAt;
      playbackType = 'hls';
    }

    let resumePositionSec = 0;
    let bookmarks: any[] = [];
    if (u) {
      const [wh] = await this.db.query(
        `SELECT position_sec FROM video_watch_history WHERE user_id = $1 AND lecture_id = $2`,
        [u.id, lectureId],
      );
      resumePositionSec = wh?.position_sec ?? 0;
      bookmarks = await this.db.query(
        `SELECT id, timestamp_sec AS "timestampSec", label, created_at AS "createdAt"
         FROM video_bookmarks WHERE user_id = $1 AND lecture_id = $2 ORDER BY timestamp_sec ASC`,
        [u.id, lectureId],
      );
    }

    return {
      lectureId: l.id,
      courseId: l.course_id,
      title: l.title,
      description: l.description,
      teacherName: l.teacherName,
      allowDownload: Boolean(l.allow_download),
      attachmentPdfUrl: l.attachment_pdf_url,
      durationSec: l.duration_sec,
      resolutions: l.resolutions || [],
      playbackType,
      playbackUrl,
      expiresAt,
      watermark: u ? u.id.slice(0, 8).toUpperCase() : null,
      resumePositionSec,
      prevLectureId,
      nextLectureId,
      bookmarks,
    };
  }

  @Put('lectures/:lectureId/progress')
  @UseGuards(AuthGuard)
  async saveProgress(
    @Param('lectureId', ParseUUIDPipe) lectureId: string,
    @Body() d: { positionSec: number; durationSec?: number },
    @CurrentUser() u: AuthUser,
  ) {
    const { watchedPercent, completed } = calcWatchProgress(d.positionSec, d.durationSec || 0);
    await this.db.query(
      `INSERT INTO video_watch_history (user_id, lecture_id, position_sec, duration_sec, watched_percent, completed, last_watched_at)
       VALUES ($1,$2,$3,$4,$5,$6,now())
       ON CONFLICT (user_id, lecture_id) DO UPDATE
         SET position_sec = $3,
             duration_sec = GREATEST(video_watch_history.duration_sec, $4),
             watched_percent = GREATEST(video_watch_history.watched_percent, $5),
             completed = video_watch_history.completed OR $6,
             last_watched_at = now()`,
      [u.id, lectureId, Math.max(0, Math.round(d.positionSec || 0)), Math.max(0, Math.round(d.durationSec || 0)), watchedPercent, completed],
    );
    return { ok: true, watchedPercent, completed };
  }

  @Post('lectures/:lectureId/bookmarks')
  @UseGuards(AuthGuard)
  async addBookmark(
    @Param('lectureId', ParseUUIDPipe) lectureId: string,
    @Body() d: { timestampSec: number; label: string },
    @CurrentUser() u: AuthUser,
  ) {
    const [row] = await this.db.query(
      `INSERT INTO video_bookmarks (user_id, lecture_id, timestamp_sec, label)
       VALUES ($1,$2,$3,$4) RETURNING id, timestamp_sec AS "timestampSec", label`,
      [u.id, lectureId, Math.max(0, Math.round(d.timestampSec || 0)), (d.label || 'Bookmark').slice(0, 120)],
    );
    return row;
  }

  @Delete('lectures/:lectureId/bookmarks/:id')
  @UseGuards(AuthGuard)
  async deleteBookmark(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`DELETE FROM video_bookmarks WHERE id = $1 AND user_id = $2`, [id, u.id]);
    return { ok: true };
  }

  @Get('history')
  @UseGuards(AuthGuard)
  watchHistory(@CurrentUser() u: AuthUser) {
    return this.db.query(
      `SELECT wh.lecture_id AS "lectureId", l.title AS "lectureTitle", l.course_id AS "courseId",
              c.title AS "courseTitle", wh.position_sec AS "positionSec",
              wh.duration_sec AS "durationSec", wh.watched_percent AS "watchedPercent",
              wh.completed, wh.last_watched_at AS "lastWatchedAt"
       FROM video_watch_history wh
       JOIN course_lectures l ON l.id = wh.lecture_id
       JOIN courses c ON c.id = l.course_id
       WHERE wh.user_id = $1
       ORDER BY wh.last_watched_at DESC LIMIT 50`,
      [u.id],
    );
  }
}
