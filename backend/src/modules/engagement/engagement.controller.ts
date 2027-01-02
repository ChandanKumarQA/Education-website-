import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { randomBytes } from 'crypto';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, OptionalAuthGuard } from '../../common/auth';
import { EntitlementService } from '../../common/entitlement.service';
import { buildStudyNotePdfBuffer } from '../../common/pdf-generator';
import { predictRank } from './rank-predictor';

class BookmarkDto {
  @IsString() objectType: string;
  @IsString() objectId: string;
  @IsOptional() @IsString() title?: string;
}

class BookProgressDto {
  @IsInt() @Min(1) lastPage: number;
}

class CreateDoubtDto {
  @IsOptional() @IsUUID() subjectId?: string;
  @IsOptional() @IsString() subjectLabel?: string;
  @IsString() @MinLength(10) body: string;
}

class DoubtReplyDto {
  @IsString() @MinLength(2) body: string;
}

class DoubtRateDto {
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() comment?: string;
}

class RankEstimateDto {
  @IsUUID() configId: string;
  @IsNumber() marks: number;
  @IsString() category: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @IsString() rollNumber?: string;
}

class TrainingApplyDto {
  @IsString() @MinLength(2) fullName: string;
  @IsEmail() email: string;
  @IsString() @MinLength(10) phone: string;
  @IsString() @MinLength(2) qualification: string;
  @IsString() @MinLength(2) subject: string;
  @IsNumber() @Min(0) experienceYears: number;
}

class NotifPrefDto {
  @IsString() category: string;
  @IsString() channel: string;
  @IsBoolean() enabled: boolean;
}

@Controller()
export class EngagementController {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  // Study Notes (NOTE-001..005 + Real PDF Viewer & Download)
  @Get('notes')
  notes(
    @Query('examId') examId?: string,
    @Query('type') type?: string,
    @Query('lang') lang?: string,
    @Query('q') q?: string,
  ) {
    return this.db.query(
      `SELECT n.id, n.title, n.note_type AS "noteType", n.language, n.summary,
              n.access_type AS "accessType", n.revised_at AS "revisedAt",
              n.pdf_url AS "pdfUrl", n.thumbnail_url AS "thumbnailUrl", n.exam_id AS "examId",
              e.name AS "examName", e.slug AS "examSlug", e.short_name AS "examShort",
              s.name AS "subjectName"
       FROM study_notes n
       LEFT JOIN exams e ON e.id = n.exam_id
       LEFT JOIN exam_subjects s ON s.id = n.subject_id
       WHERE n.status = 'published' AND n.deleted_at IS NULL
         AND ($1::uuid IS NULL OR n.exam_id = $1::uuid)
         AND ($2::text IS NULL OR n.note_type = $2)
         AND ($3::text IS NULL OR n.language = $3)
         AND ($4::text IS NULL OR n.title ILIKE '%' || $4 || '%' OR COALESCE(n.summary,'') ILIKE '%' || $4 || '%' OR COALESCE(e.name,'') ILIKE '%' || $4 || '%')
       ORDER BY n.revised_at DESC LIMIT 300`,
      [examId || null, type || null, lang || null, q?.trim() || null],
    );
  }

  @Get('notes/:id')
  @UseGuards(OptionalAuthGuard)
  async noteDetail(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u?: AuthUser) {
    const [n] = await this.db.query(
      `SELECT n.*, e.name AS "examName", e.short_name AS "examShort"
       FROM study_notes n LEFT JOIN exams e ON e.id = n.exam_id
       WHERE n.id = $1 AND n.status = 'published' AND n.deleted_at IS NULL`,
      [id],
    );
    if (!n) throw new NotFoundException('Study note not found');
    const unlocked =
      n.access_type === 'free' ||
      (u && (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher' || (await this.entitlements.hasEntitlement(u.id, 'notes', n.exam_id))));
    return {
      id: n.id,
      title: n.title,
      noteType: n.note_type,
      language: n.language,
      summary: n.summary,
      accessType: n.access_type,
      revisedAt: n.revised_at,
      examName: n.examName,
      pdfUrl: n.pdf_url || null,
      hasPdf: true,
      locked: !unlocked,
      body: unlocked ? n.body : (n.body || '').slice(0, 260) + (n.body?.length > 260 ? '…' : ''),
    };
  }

  @Get('notes/:id/pdf')
  @UseGuards(OptionalAuthGuard)
  async notePdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('download') download: string,
    @CurrentUser() u: AuthUser | undefined,
    @Res() res: any,
  ) {
    const [n] = await this.db.query(
      `SELECT n.*, e.name AS "examName", e.short_name AS "examShort"
       FROM study_notes n LEFT JOIN exams e ON e.id = n.exam_id
       WHERE n.id = $1 AND n.status = 'published' AND n.deleted_at IS NULL`,
      [id],
    );
    if (!n) throw new NotFoundException('Study note not found');
    const unlocked =
      n.access_type === 'free' ||
      (u && (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher' || (await this.entitlements.hasEntitlement(u.id, 'notes', n.exam_id))));
    if (!unlocked) {
      throw new ForbiddenException('Upgrade to EngineersGuru Pass to open or download this premium PDF note.');
    }

    // If Admin uploaded an external real PDF/DOC URL or internal /api/v1/documents/:id file, serve it directly
    if (n.pdf_url) {
      const urlStr = String(n.pdf_url).trim();
      const docMatch = urlStr.match(/\/documents\/([0-9a-f-]{36})/i);
      if (docMatch) {
        const [doc] = await this.db.query(
          `SELECT original_filename, mime_type, data FROM uploaded_documents WHERE id = $1`,
          [docMatch[1]],
        );
        if (doc) {
          const disp = download === '1' || doc.mime_type !== 'application/pdf' ? 'attachment' : 'inline';
          res.setHeader('Content-Type', doc.mime_type);
          res.setHeader('Content-Disposition', `${disp}; filename="${String(doc.original_filename).replace(/["\r\n]/g, '')}"`);
          res.setHeader('Content-Length', doc.data.length);
          return res.status(200).send(doc.data);
        }
      }
      if (/^https?:\/\//i.test(urlStr) && !urlStr.includes(`/notes/${id}/pdf`)) {
        return res.redirect(302, urlStr);
      }
    }

    const pdfBuffer = buildStudyNotePdfBuffer({
      title: n.title,
      examLabel: n.examShort || n.examName || 'Competitive Exams',
      noteType: n.note_type,
      summary: n.summary,
      body: n.body || '',
      updatedAt: n.revised_at ? new Date(n.revised_at).toISOString() : undefined,
    });
    const safeName = String(n.title || 'engineersguru-notes')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'engineersguru-notes';
    const disposition = download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    return res.status(200).send(pdfBuffer);
  }

  @Get('documents/:id')
  @UseGuards(OptionalAuthGuard)
  async serveUploadedDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('download') download: string,
    @CurrentUser() u: AuthUser | undefined,
    @Res() res: any,
  ) {
    const [noteRef] = await this.db.query(
      `SELECT access_type, exam_id FROM study_notes WHERE pdf_url LIKE '%' || $1 || '%' AND deleted_at IS NULL LIMIT 1`,
      [id],
    );
    if (noteRef && noteRef.access_type !== 'free') {
      const ok = u && (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher' || (await this.entitlements.hasEntitlement(u.id, 'notes', noteRef.exam_id)));
      if (!ok) throw new ForbiddenException('Upgrade to EngineersGuru Pass to access this document.');
    }
    const [bookRef] = await this.db.query(
      `SELECT access_type, exam_id FROM books WHERE pdf_url LIKE '%' || $1 || '%' AND deleted_at IS NULL LIMIT 1`,
      [id],
    );
    if (bookRef && bookRef.access_type !== 'free') {
      const ok = u && (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher' || (await this.entitlements.hasEntitlement(u.id, 'notes', bookRef.exam_id)));
      if (!ok) throw new ForbiddenException('Upgrade to EngineersGuru Pass to read this E-Book.');
    }
    const [doc] = await this.db.query(
      `SELECT original_filename, mime_type, data FROM uploaded_documents WHERE id = $1`,
      [id],
    );
    if (!doc) throw new NotFoundException('Document not found');
    const isImage = typeof doc.mime_type === 'string' && /^image\/(png|jpeg|webp|gif)$/.test(doc.mime_type);
    const isPdf = doc.mime_type === 'application/pdf';
    const isBookPdf = Boolean(bookRef && isPdf);
    // E-Book PDFs are ALWAYS served inline with no-store (in-app reading only; never attachment download).
    const disp = isBookPdf ? 'inline' : (download === '1' || (!isPdf && !isImage) ? 'attachment' : 'inline');
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (isBookPdf) {
      res.setHeader('Cache-Control', 'private, no-store');
    } else if (isImage) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
    res.setHeader('Content-Disposition', `${disp}; filename="${String(doc.original_filename).replace(/["\r\n]/g, '')}"`);
    res.setHeader('Content-Length', doc.data.length);
    return res.status(200).send(doc.data);
  }

  // Books / E-Books (BOOK-001..005 — In-App PDF Streaming Only)
  @Get('books')
  books(
    @Query('examId') examId?: string,
    @Query('access') access?: string,
    @Query('category') category?: string,
    @Query('q') q?: string,
  ) {
    return this.db.query(
      `SELECT b.id, b.title, b.author, b.description, b.cover_url AS "coverUrl",
              b.book_category AS "bookCategory", b.is_featured AS "isFeatured", b.badge_label AS "badgeLabel",
              (b.pdf_url IS NOT NULL AND btrim(b.pdf_url) <> '') AS "hasPdf",
              b.language, b.pages, b.access_type AS "accessType",
              b.original_price_paise AS "originalPricePaise", b.price_paise AS "pricePaise",
              b.validity_days AS "validityDays", b.validity_label AS "validityLabel",
              CASE WHEN b.original_price_paise > b.price_paise AND b.original_price_paise > 0
                THEN round(((b.original_price_paise - b.price_paise)::numeric / b.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              b.allow_download AS "allowDownload",
              e.id AS "examId", e.name AS "examName", e.short_name AS "examShort", e.slug AS "examSlug",
              ec.slug AS "categorySlug",
              s.name AS "subjectName"
       FROM books b
       LEFT JOIN exams e ON e.id = b.exam_id
       LEFT JOIN exam_categories ec ON ec.id = e.category_id
       LEFT JOIN exam_subjects s ON s.id = b.subject_id
       WHERE b.status = 'published' AND b.deleted_at IS NULL
         AND ($1::uuid IS NULL OR b.exam_id = $1::uuid)
         AND ($2::text IS NULL OR b.access_type = $2)
         AND ($3::text IS NULL OR lower(coalesce(b.book_category, '')) = lower($3))
         AND ($4::text IS NULL OR b.title ILIKE '%' || $4 || '%' OR coalesce(b.author,'') ILIKE '%' || $4 || '%' OR coalesce(e.name,'') ILIKE '%' || $4 || '%')
       ORDER BY b.is_featured DESC, b.created_at DESC LIMIT 150`,
      [examId || null, access || null, category || null, q?.trim() || null],
    );
  }

  @Get('books/:id')
  @UseGuards(OptionalAuthGuard)
  async bookDetail(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u?: AuthUser) {
    const [b] = await this.db.query(
      `SELECT b.id, b.title, b.author, b.description, b.cover_url AS "coverUrl",
              b.book_category AS "bookCategory", b.is_featured AS "isFeatured", b.badge_label AS "badgeLabel",
              b.exam_id AS "examId", b.language, b.pages, b.access_type AS "accessType",
              b.original_price_paise AS "originalPricePaise", b.price_paise AS "pricePaise",
              b.validity_days AS "validityDays", b.validity_label AS "validityLabel",
              b.allow_download AS "allowDownload", b.status,
              (b.pdf_url IS NOT NULL AND btrim(b.pdf_url) <> '') AS "hasPdf",
              CASE WHEN b.original_price_paise > b.price_paise AND b.original_price_paise > 0
                THEN round(((b.original_price_paise - b.price_paise)::numeric / b.original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              e.name AS "examName", e.short_name AS "examShort"
       FROM books b
       LEFT JOIN exams e ON e.id = b.exam_id
       WHERE b.id = $1 AND b.deleted_at IS NULL`,
      [id],
    );
    if (!b) throw new NotFoundException('Book not found');
    const isAdminOrTeacher = Boolean(u && (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher'));
    if (b.status !== 'published' && !isAdminOrTeacher) {
      throw new NotFoundException('Book not found');
    }
    const chapters = await this.db.query(
      `SELECT id, title, start_page AS "startPage" FROM book_chapters WHERE book_id = $1 ORDER BY sort_order, start_page`,
      [id],
    );
    let lastPage = 1;
    if (u) {
      const [p] = await this.db.query(`SELECT last_page FROM book_progress WHERE user_id = $1 AND book_id = $2`, [u.id, id]);
      if (p) lastPage = p.last_page;
    }
    const unlocked = b.accessType === 'free' || isAdminOrTeacher || Boolean(u && (await this.entitlements.hasEntitlement(u.id, 'notes', b.examId)));
    return {
      ...b,
      chapters,
      lastPage,
      locked: !unlocked,
      pdfStreamPath: unlocked && b.hasPdf ? `/books/${b.id}/pdf` : null,
    };
  }

  /**
   * Streams E-Book PDF inline ONLY (never Content-Disposition: attachment, private no-store).
   * Raw pdf_url is never exposed to clients so e-books stay inside website/app readers.
   */
  @Get('books/:id/pdf')
  @UseGuards(OptionalAuthGuard)
  async streamBookPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() u: AuthUser | undefined,
    @Res() res: any,
  ) {
    const [b] = await this.db.query(
      `SELECT id, title, exam_id, pdf_url, access_type, status
       FROM books WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    if (!b) throw new NotFoundException('E-Book not found');
    const isAdminOrTeacher = Boolean(u && (u.role === 'admin' || u.role === 'super_admin' || u.role === 'teacher'));
    if (b.status !== 'published' && !isAdminOrTeacher) {
      throw new NotFoundException('E-Book not found');
    }
    const unlocked =
      b.access_type === 'free' ||
      isAdminOrTeacher ||
      Boolean(u && (await this.entitlements.hasEntitlement(u.id, 'notes', b.exam_id)));
    if (!unlocked) {
      throw new ForbiddenException('Upgrade to EngineersGuru Pass to read this E-Book inside the app.');
    }
    if (!b.pdf_url || !String(b.pdf_url).trim()) {
      throw new NotFoundException('No PDF uploaded for this E-Book yet.');
    }

    const urlStr = String(b.pdf_url).trim();
    const docMatch = urlStr.match(/\/documents\/([0-9a-f-]{36})/i);
    if (docMatch) {
      const [doc] = await this.db.query(
        `SELECT original_filename, mime_type, data FROM uploaded_documents WHERE id = $1`,
        [docMatch[1]],
      );
      if (doc) {
        res.setHeader('Content-Type', doc.mime_type || 'application/pdf');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('Content-Disposition', `inline; filename="${String(doc.original_filename || 'ebook.pdf').replace(/["\r\n]/g, '')}"`);
        res.setHeader('Content-Length', doc.data.length);
        return res.status(200).send(doc.data);
      }
    }

    if (/^https?:\/\//i.test(urlStr)) {
      return res.redirect(302, urlStr);
    }
    throw new NotFoundException('E-Book PDF file could not be found.');
  }

  @Put('books/:id/progress')
  @UseGuards(AuthGuard)
  async saveBookProgress(@Param('id', ParseUUIDPipe) id: string, @Body() d: BookProgressDto, @CurrentUser() u: AuthUser) {
    await this.db.query(
      `INSERT INTO book_progress (user_id, book_id, last_page, updated_at)
       VALUES ($1,$2,$3,now())
       ON CONFLICT (user_id, book_id) DO UPDATE SET last_page = $3, updated_at = now()`,
      [u.id, id, d.lastPage],
    );
    return { ok: true };
  }

  // Current Affairs & Jobs (CA-001..005, HOME-006)
  @Get('current-affairs')
  currentAffairs(@Query('category') category?: string, @Query('month') month?: string) {
    return this.db.query(
      `SELECT id, category, title, summary, body, language, source_url AS "sourceUrl", tags,
              thumbnail_url AS "thumbnailUrl", access_type AS "accessType",
              original_price_paise AS "originalPricePaise", price_paise AS "pricePaise",
              validity_days AS "validityDays", validity_label AS "validityLabel",
              CASE WHEN original_price_paise > price_paise AND original_price_paise > 0
                THEN round(((original_price_paise - price_paise)::numeric / original_price_paise::numeric) * 100)::int
                ELSE 0 END AS "discountPercent",
              published_on AS "publishedOn", correction_note AS "correctionNote",
              corrected_at AS "correctedAt", related_quiz_id AS "relatedQuizId"
       FROM current_affairs
       WHERE status = 'published'
         AND ($1::text IS NULL OR category = $1)
         AND ($2::text IS NULL OR to_char(published_on, 'YYYY-MM') = $2)
       ORDER BY published_on DESC, created_at DESC LIMIT 100`,
      [category || null, month || null],
    );
  }

  @Get('jobs')
  jobs() {
    return this.db.query(
      `SELECT j.id, j.title, j.organization, j.vacancies, j.eligibility,
              j.apply_start AS "applyStart", j.apply_end AS "applyEnd",
              j.official_url AS "officialUrl",
              CASE WHEN j.apply_end IS NOT NULL AND j.apply_end < CURRENT_DATE THEN 'expired' ELSE j.status END AS status,
              e.name AS "examName"
       FROM job_notifications j LEFT JOIN exams e ON e.id = j.exam_id
       ORDER BY j.apply_end DESC NULLS LAST, j.created_at DESC LIMIT 50`,
    );
  }

  // Bookmarks
  @Get('bookmarks')
  @UseGuards(AuthGuard)
  bookmarks(@CurrentUser() u: AuthUser, @Query('type') type?: string) {
    return this.db.query(
      `SELECT id, object_type AS "objectType", object_id AS "objectId", title, created_at AS "createdAt"
       FROM bookmarks WHERE user_id = $1 AND ($2::text IS NULL OR object_type = $2) ORDER BY created_at DESC`,
      [u.id, type || null],
    );
  }

  @Post('bookmarks/toggle')
  @UseGuards(AuthGuard)
  async toggleBookmark(@CurrentUser() u: AuthUser, @Body() d: BookmarkDto) {
    const existing = await this.db.query(
      `DELETE FROM bookmarks WHERE user_id = $1 AND object_type = $2 AND object_id = $3 RETURNING id`,
      [u.id, d.objectType, d.objectId],
    );
    if (existing.length) return { bookmarked: false };
    await this.db.query(
      `INSERT INTO bookmarks (user_id, object_type, object_id, title) VALUES ($1,$2,$3,$4)`,
      [u.id, d.objectType, d.objectId, d.title ?? null],
    );
    return { bookmarked: true };
  }

  // Doubt Support (DOUBT-001..005)
  @Get('doubts')
  @UseGuards(AuthGuard)
  async myDoubts(@CurrentUser() u: AuthUser) {
    const doubts = await this.db.query(
      `SELECT d.id, d.subject_label AS "subjectLabel", d.body, d.status, d.rating,
              d.reopen_count AS "reopenCount", d.created_at AS "createdAt",
              d.answered_at AS "answeredAt", t.full_name AS "assigneeName"
       FROM doubts d LEFT JOIN users t ON t.id = d.assignee_id
       WHERE d.user_id = $1 ORDER BY d.created_at DESC LIMIT 50`,
      [u.id],
    );
    const messages = doubts.length
      ? await this.db.query(
          `SELECT m.doubt_id AS "doubtId", m.body, m.created_at AS "createdAt", u.full_name AS "senderName", u.role AS "senderRole"
           FROM doubt_messages m JOIN users u ON u.id = m.sender_id
           WHERE m.doubt_id = ANY($1::uuid[]) ORDER BY m.created_at ASC`,
          [doubts.map((d) => d.id)],
        )
      : [];
    const map = new Map<string, any[]>();
    for (const m of messages) {
      const arr = map.get(m.doubtId) || [];
      arr.push(m);
      map.set(m.doubtId, arr);
    }
    return doubts.map((d) => ({ ...d, replies: map.get(d.id) || [] }));
  }

  @Post('doubts')
  @UseGuards(AuthGuard)
  async createDoubt(@CurrentUser() u: AuthUser, @Body() d: CreateDoubtDto) {
    const isPremium = await this.entitlements.hasActivePass(u.id);
    const limit = isPremium
      ? Number(process.env.DOUBT_DAILY_PREMIUM_LIMIT || 10)
      : Number(process.env.DOUBT_DAILY_FREE_LIMIT || 2);
    const [cnt] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM doubts WHERE user_id = $1 AND created_at::date = CURRENT_DATE`,
      [u.id],
    );
    if ((cnt?.n ?? 0) >= limit) {
      throw new ForbiddenException(`Daily doubt limit (${limit}/day) reached. ${isPremium ? '' : 'Upgrade to Pass for up to 10 doubts/day.'}`);
    }

    // Auto-assign to least-loaded teacher
    const [teacher] = await this.db.query<{ id: string }>(
      `SELECT u.id FROM users u
       LEFT JOIN doubts dt ON dt.assignee_id = u.id AND dt.status IN ('open','assigned','reopened')
       WHERE u.role = 'teacher' AND u.is_active
       GROUP BY u.id ORDER BY count(dt.id) ASC LIMIT 1`,
    );

    const [created] = await this.db.query(
      `INSERT INTO doubts (user_id, subject_id, subject_label, body, assignee_id, status)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id, status, created_at AS "createdAt"`,
      [u.id, d.subjectId ?? null, d.subjectLabel ?? 'General', d.body.trim(), teacher?.id ?? null, teacher ? 'assigned' : 'open'],
    );
    return created;
  }

  @Post('doubts/:id/reply')
  @UseGuards(AuthGuard)
  async replyDoubt(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser, @Body() d: DoubtReplyDto) {
    const [doubt] = await this.db.query(`SELECT * FROM doubts WHERE id = $1`, [id]);
    if (!doubt) throw new NotFoundException('Doubt not found');
    const isStaff = u.role === 'teacher' || u.role === 'admin' || u.role === 'super_admin';
    if (!isStaff && doubt.user_id !== u.id) throw new ForbiddenException();

    await this.db.query(`INSERT INTO doubt_messages (doubt_id, sender_id, body) VALUES ($1,$2,$3)`, [id, u.id, d.body.trim()]);
    if (isStaff) {
      await this.db.query(`UPDATE doubts SET status = 'answered', answered_at = now(), updated_at = now() WHERE id = $1`, [id]);
    } else if (doubt.status === 'answered' && doubt.reopen_count < 1) {
      await this.db.query(`UPDATE doubts SET status = 'reopened', reopen_count = reopen_count + 1, updated_at = now() WHERE id = $1`, [id]);
    }
    return { ok: true };
  }

  @Post('doubts/:id/rate')
  @UseGuards(AuthGuard)
  async rateDoubt(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser, @Body() d: DoubtRateDto) {
    const [doubt] = await this.db.query(`SELECT user_id FROM doubts WHERE id = $1`, [id]);
    if (!doubt || doubt.user_id !== u.id) throw new NotFoundException('Doubt not found');
    await this.db.query(
      `UPDATE doubts SET rating = $2, rating_comment = $3, status = 'resolved', resolved_at = now(), updated_at = now() WHERE id = $1`,
      [id, d.rating, d.comment ?? null],
    );
    return { ok: true };
  }

  // Refer & Earn (REF-001..005 + UPI Profile + Invites + Real Contest Leaderboard)
  @Get('referrals/me')
  @UseGuards(AuthGuard)
  async myReferrals(@CurrentUser() u: AuthUser) {
    let [rc] = await this.db.query<{ code: string }>(`SELECT code FROM referral_codes WHERE user_id = $1`, [u.id]);
    if (!rc) {
      const code = `PA${randomBytes(3).toString('hex').toUpperCase()}`;
      [rc] = await this.db.query<{ code: string }>(
        `INSERT INTO referral_codes (user_id, code) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET code = referral_codes.code RETURNING code`,
        [u.id, code],
      );
    }
    const [referrals, wallet, payoutRows, invites] = await Promise.all([
      this.db.query(
        `SELECT r.id, r.status, r.reward_paise AS "rewardPaise", r.created_at AS "createdAt",
                u.full_name AS "friendName"
         FROM referrals r JOIN users u ON u.id = r.referee_id
         WHERE r.referrer_id = $1 ORDER BY r.created_at DESC`,
        [u.id],
      ),
      this.db.query<{ balance: string }>(
        `SELECT COALESCE(SUM(amount_paise), 0)::bigint AS balance FROM wallet_ledger
         WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > now())`,
        [u.id],
      ),
      this.db.query<{ upi_id: string; verified: boolean; updated_at: string }>(
        `SELECT upi_id, verified, updated_at FROM referral_payout_profiles WHERE user_id = $1`,
        [u.id],
      ),
      this.db.query(
        `SELECT id, contact, channel, status, created_at AS "createdAt"
         FROM referral_invites WHERE referrer_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [u.id],
      ),
    ]);
    const totalCashbackPaise = referrals.reduce((sum: number, r: any) => sum + Number(r.rewardPaise || 0), 0);
    const webBase = (process.env.WEB_URL || 'https://preparena-web.vercel.app').replace(/\/$/, '');
    return {
      code: rc.code,
      inviteLink: `${webBase}/register?ref=${rc.code}`,
      upiId: payoutRows[0]?.upi_id || '',
      upiVerified: Boolean(payoutRows[0]?.verified),
      upiUpdatedAt: payoutRows[0]?.updated_at || null,
      payoutGatewayConfigured: Boolean(process.env.RAZORPAYX_KEY_ID && process.env.RAZORPAYX_KEY_SECRET),
      rewardPerReferralPaise: Number(process.env.REFERRAL_REWARD_PAISE || 5000),
      monthlyCap: Number(process.env.REFERRAL_MONTHLY_CAP || 20),
      walletBalancePaise: Math.max(0, Number(wallet[0]?.balance || 0)),
      totalCashbackPaise,
      signupsCount: referrals.length,
      referrals,
      invites,
      contest: {
        title: 'Earn upto 10% Cashback for every referral purchase on EngineersGuru',
        period: '12:00 PM, 01 Dec, 2026 – 11:59 PM, 31 Dec, 2026',
        maxExtraIncentivePaise: 600000,
        cashbackRates: { pass: 10, courses: 10, books: 5 },
        friendDiscounts: { pass: 12, courses: 10, books: 5 },
        milestones: [
          { referrals: 2, bonusRupees: 50 },
          { referrals: 5, bonusRupees: 100 },
          { referrals: 25, bonusRupees: 250 },
          { referrals: 100, bonusRupees: 600 },
          { referrals: 300, bonusRupees: 2000 },
          { referrals: 750, bonusRupees: 3000 },
        ],
      },
    };
  }

  @Put('referrals/upi')
  @UseGuards(AuthGuard)
  async saveUpiId(@CurrentUser() u: AuthUser, @Body() body: { upiId?: string }) {
    const upi = String(body.upiId || '').trim();
    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upi)) {
      throw new BadRequestException('Please enter a valid UPI ID (e.g. yourname@oksbi, 9876543210@ybl).');
    }
    const [row] = await this.db.query(
      `INSERT INTO referral_payout_profiles (user_id, upi_id, verified, updated_at)
       VALUES ($1, $2, false, now())
       ON CONFLICT (user_id) DO UPDATE SET upi_id = EXCLUDED.upi_id, verified = false, updated_at = now()
       RETURNING upi_id AS "upiId", verified, updated_at AS "updatedAt"`,
      [u.id, upi],
    );
    return { ok: true, ...row };
  }

  @Post('referrals/invite')
  @UseGuards(AuthGuard)
  async inviteFriend(@CurrentUser() u: AuthUser, @Body() body: { contact?: string }) {
    const raw = String(body.contact || '').trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
    const digits = raw.replace(/\D/g, '');
    const isMobile = digits.length >= 10 && digits.length <= 13;
    if (!isEmail && !isMobile) {
      throw new BadRequestException('Enter a valid email address or 10-digit mobile number.');
    }
    const channel = isEmail ? 'email' : 'mobile';
    const [row] = await this.db.query(
      `INSERT INTO referral_invites (referrer_id, contact, channel, status)
       VALUES ($1, $2, $3, 'invited')
       RETURNING id, contact, channel, status, created_at AS "createdAt"`,
      [u.id, isEmail ? raw.toLowerCase() : digits, channel],
    );
    return { ok: true, invite: row };
  }

  @Get('referrals/leaderboard')
  @UseGuards(OptionalAuthGuard)
  async referralLeaderboard(@CurrentUser() u?: AuthUser) {
    const leaders = await this.db.query(
      `SELECT u.id, u.full_name AS name,
              count(r.id)::int AS signups,
              COALESCE(SUM(r.reward_paise), 0)::bigint AS "cashbackPaise"
       FROM referrals r
       JOIN users u ON u.id = r.referrer_id
       WHERE r.fraud_flag = false
       GROUP BY u.id, u.full_name
       ORDER BY COALESCE(SUM(r.reward_paise), 0) DESC, count(r.id) DESC
       LIMIT 20`,
    );
    const formatted = leaders.map((row: any, idx: number) => ({
      rank: idx + 1,
      name: row.name || 'EngineersGuru Learner',
      signups: Number(row.signups || 0),
      cashbackPaise: Number(row.cashbackPaise || 0),
      points: Math.floor(Number(row.cashbackPaise || 0) / 100),
      isMe: Boolean(u && row.id === u.id),
    }));

    let me: any = null;
    if (u) {
      const existing = formatted.find((x: any) => x.isMe);
      if (existing) {
        me = { ...existing, name: 'You' };
      } else {
        const [myStats] = await this.db.query(
          `SELECT count(*)::int AS signups, COALESCE(SUM(reward_paise), 0)::bigint AS "cashbackPaise"
           FROM referrals WHERE referrer_id = $1 AND fraud_flag = false`,
          [u.id],
        );
        const [rankRow] = await this.db.query(
          `SELECT (count(*) + 1)::int AS rank
           FROM (
             SELECT referrer_id, COALESCE(SUM(reward_paise), 0) AS cb, count(*) AS cnt
             FROM referrals WHERE fraud_flag = false GROUP BY referrer_id
           ) agg
           WHERE agg.cb > $1 OR (agg.cb = $1 AND agg.cnt > $2)`,
          [Number(myStats?.cashbackPaise || 0), Number(myStats?.signups || 0)],
        );
        me = {
          rank: Number(rankRow?.rank || formatted.length + 1),
          name: 'You',
          signups: Number(myStats?.signups || 0),
          cashbackPaise: Number(myStats?.cashbackPaise || 0),
          points: Math.floor(Number(myStats?.cashbackPaise || 0) / 100),
          isMe: true,
        };
      }
    }
    return { leaders: formatted, me };
  }

  // Rank Predictor (RANK-001..006)
  @Get('rank-predictor/configs')
  predictorConfigs() {
    return this.db.query(
      `SELECT id, title, year, shift, max_marks AS "maxMarks", mark_step AS "markStep",
              category_cutoffs AS "categoryCutoffs", historical_cutoffs AS "historicalCutoffs",
              disclaimer,
              (SELECT count(*)::int FROM predictor_submissions ps WHERE ps.config_id = predictor_configs.id) AS "submissionsCount"
       FROM predictor_configs WHERE is_active = true ORDER BY year DESC, title ASC`,
    );
  }

  @Post('rank-predictor/estimate')
  @UseGuards(OptionalAuthGuard)
  async estimateRank(@Body() d: RankEstimateDto, @CurrentUser() u?: AuthUser) {
    const [cfg] = await this.db.query(`SELECT * FROM predictor_configs WHERE id = $1 AND is_active = true`, [d.configId]);
    if (!cfg) throw new NotFoundException('Rank predictor configuration not found');
    const maxMarks = Number(cfg.max_marks);
    if (d.marks < 0 || d.marks > maxMarks) {
      throw new BadRequestException(`Marks must be between 0 and ${maxMarks}`);
    }

    if (u) {
      await this.db.query(
        `INSERT INTO predictor_submissions (config_id, user_id, roll_number, marks, category, state)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (config_id, user_id) DO UPDATE
           SET marks = CASE WHEN predictor_submissions.edit_count < 1 THEN EXCLUDED.marks ELSE predictor_submissions.marks END,
               category = EXCLUDED.category,
               edit_count = predictor_submissions.edit_count + 1,
               updated_at = now()`,
        [cfg.id, u.id, d.rollNumber ?? null, d.marks, d.category, d.state ?? null],
      );
    }

    const peers = await this.db.query<{ marks: string }>(
      `SELECT marks FROM predictor_submissions WHERE config_id = $1 AND NOT is_outlier`,
      [cfg.id],
    );
    const estimate = predictRank({
      marks: d.marks,
      maxMarks,
      markStep: Number(cfg.mark_step || 0.25),
      category: d.category,
      totalCandidates: Number(cfg.total_candidates || 100000),
      distribution: Array.isArray(cfg.distribution) ? cfg.distribution : [],
      categoryCutoffs: cfg.category_cutoffs || {},
      peerMarks: peers.map((p) => Number(p.marks)),
    });

    return {
      ...estimate,
      examTitle: cfg.title,
      year: cfg.year,
      shift: cfg.shift,
      historicalCutoffs: cfg.historical_cutoffs || [],
      disclaimer: cfg.disclaimer,
    };
  }

  // Teacher Training (TT-001..004)
  @Get('teacher-training')
  trainingPrograms() {
    return this.db.query(
      `SELECT id, title, description, curriculum, eligibility, schedule, fee_paise AS "feePaise", seats, status
       FROM training_programs ORDER BY created_at DESC`,
    );
  }

  @Post('teacher-training/:id/apply')
  @UseGuards(AuthGuard)
  async applyTraining(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser, @Body() d: TrainingApplyDto) {
    const [prog] = await this.db.query(`SELECT id, status FROM training_programs WHERE id = $1`, [id]);
    if (!prog || prog.status !== 'open') throw new BadRequestException('Program is not open for applications');
    const [row] = await this.db.query(
      `INSERT INTO training_applications (program_id, user_id, full_name, email, phone, qualification, subject, experience_years, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'submitted')
       RETURNING id, status, created_at AS "createdAt"`,
      [id, u.id, d.fullName, d.email, d.phone, d.qualification, d.subject, d.experienceYears],
    );
    return row;
  }

  @Get('teacher-training/my/applications')
  @UseGuards(AuthGuard)
  myApplications(@CurrentUser() u: AuthUser) {
    return this.db.query(
      `SELECT a.id, a.status, a.created_at AS "createdAt", a.reviewer_note AS "reviewerNote", p.title AS "programTitle"
       FROM training_applications a JOIN training_programs p ON p.id = a.program_id
       WHERE a.user_id = $1 ORDER BY a.created_at DESC`,
      [u.id],
    );
  }

  // Our Selections (SEL-001..003: consent required)
  @Get('selections')
  selections(@Query('examId') examId?: string, @Query('year') year?: string) {
    return this.db.query(
      `SELECT s.id, s.student_name AS "studentName", s.year, s.rank_label AS "rankLabel",
              s.post_name AS "postName", s.testimonial, s.photo_url AS "photoUrl", e.name AS "examName"
       FROM selections s LEFT JOIN exams e ON e.id = s.exam_id
       WHERE s.status = 'published' AND s.consent_verified = true
         AND ($1::uuid IS NULL OR s.exam_id = $1::uuid)
         AND ($2::int IS NULL OR s.year = $2::int)
       ORDER BY s.year DESC, s.created_at DESC LIMIT 100`,
      [examId || null, year ? Number(year) : null],
    );
  }

  // CMS Pages
  @Get('cms/:slug')
  async cmsPage(@Param('slug') slug: string) {
    const [p] = await this.db.query(
      `SELECT slug, title, body, language, version, updated_at AS "updatedAt"
       FROM cms_pages WHERE slug = $1 AND status = 'published'`,
      [slug],
    );
    if (!p) throw new NotFoundException('Page not found');
    return p;
  }

  // Notification Preferences
  @Get('me/notification-preferences')
  @UseGuards(AuthGuard)
  notifPrefs(@CurrentUser() u: AuthUser) {
    return this.db.query(
      `SELECT category, channel, enabled FROM notification_preferences WHERE user_id = $1`,
      [u.id],
    );
  }

  @Put('me/notification-preferences')
  @UseGuards(AuthGuard)
  async saveNotifPref(@CurrentUser() u: AuthUser, @Body() d: NotifPrefDto) {
    await this.db.query(
      `INSERT INTO notification_preferences (user_id, category, channel, enabled)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_id, category, channel) DO UPDATE SET enabled = $4`,
      [u.id, d.category, d.channel, d.enabled],
    );
    return { ok: true };
  }
}
