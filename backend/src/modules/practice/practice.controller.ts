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
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser, OptionalAuthGuard } from '../../common/auth';
import { EntitlementService } from '../../common/entitlement.service';
import { DbService } from '../../database/db.service';
import { normalizeNegativePenalty } from '../tests/grading';

function slugify(s: string) {
  return String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function gradeQuestion(type: string, correctObj: any, userRaw: string | null | undefined): { isCorrect: boolean; correctDisplay: string } {
  const raw = String(userRaw ?? '').trim();
  const cVal = correctObj?.value ?? correctObj;

  if (type === 'msq') {
    const expectedArr = (Array.isArray(cVal) ? cVal : String(cVal || '').split(','))
      .map((x) => String(x).trim().toUpperCase())
      .filter(Boolean)
      .sort();
    let userArr: string[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        userArr = (Array.isArray(parsed) ? parsed : String(parsed).split(',')).map((x) => String(x).trim().toUpperCase()).filter(Boolean).sort();
      } catch {
        userArr = raw.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean).sort();
      }
    }
    const isCorrect = expectedArr.length > 0 && expectedArr.length === userArr.length && expectedArr.every((v, i) => v === userArr[i]);
    return { isCorrect, correctDisplay: expectedArr.join(', ') };
  }

  if (type === 'nat') {
    const expectedNum = Number(cVal);
    const tol = Number(correctObj?.tolerance ?? 0.01);
    const userNum = Number(raw);
    const isCorrect = raw !== '' && !Number.isNaN(expectedNum) && !Number.isNaN(userNum) && Math.abs(userNum - expectedNum) <= tol;
    return { isCorrect, correctDisplay: String(cVal ?? '') };
  }

  const expected = String(cVal ?? '').trim().toUpperCase();
  const isCorrect = raw !== '' && raw.toUpperCase() === expected;
  return { isCorrect, correctDisplay: expected };
}

@Controller('practice-hub')
export class PracticeController {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  @Get('goals')
  @UseGuards(OptionalAuthGuard)
  async goals(@Query('q') q?: string, @Query('category') categorySlug?: string) {
    const search = q?.trim() || null;
    const [categories, exams] = await Promise.all([
      this.db.query(
        `SELECT ec.id, ec.name, ec.slug, ec.description, ec.icon, ec.sort_order AS "sortOrder",
                (SELECT count(*)::int FROM exams e WHERE e.category_id = ec.id AND e.status = 'active' AND e.deleted_at IS NULL) AS "examsCount",
                (SELECT count(*)::int FROM practice_sets ps JOIN exams e ON e.id = ps.exam_id
                 WHERE e.category_id = ec.id AND ps.status = 'published' AND ps.deleted_at IS NULL) AS "practiceSetsCount"
         FROM exam_categories ec
         WHERE ec.is_active = true
         ORDER BY ec.sort_order ASC, ec.name ASC`,
      ),
      this.db.query(
        `SELECT e.id, e.name, e.short_name AS "shortName", e.slug, e.category_id AS "categoryId",
                ec.name AS "categoryName", ec.slug AS "categorySlug", e.requires_branch AS "requiresBranch",
                e.logo_url AS "logoUrl",
                (SELECT count(*)::int FROM practice_sets ps WHERE ps.exam_id = e.id AND ps.status = 'published' AND ps.deleted_at IS NULL) AS "setsCount",
                (SELECT count(DISTINCT psq.question_id)::int
                 FROM practice_sets ps JOIN practice_set_questions psq ON psq.practice_set_id = ps.id
                 WHERE ps.exam_id = e.id AND ps.status = 'published' AND ps.deleted_at IS NULL) AS "questionsCount",
                (SELECT COALESCE(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name) ORDER BY b.sort_order), '[]'::json)
                 FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
                 WHERE ebm.exam_id = e.id AND b.is_active = true) AS branches
         FROM exams e
         JOIN exam_categories ec ON ec.id = e.category_id
         WHERE e.status = 'active' AND e.deleted_at IS NULL
           AND ($1::text IS NULL OR ec.slug = $1)
           AND ($2::text IS NULL OR e.name ILIKE '%' || $2 || '%' OR COALESCE(e.short_name,'') ILIKE '%' || $2 || '%' OR ec.name ILIKE '%' || $2 || '%')
         ORDER BY e.is_popular DESC, e.sort_order ASC, e.name ASC`,
        [categorySlug || null, search],
      ),
    ]);
    return { categories, exams };
  }

  @Get('exams/:slug')
  @UseGuards(OptionalAuthGuard)
  async examPractice(
    @Param('slug') slug: string,
    @Query('branch') branchCode?: string,
    @CurrentUser() u?: AuthUser,
  ) {
    const [exam] = await this.db.query(
      `SELECT e.id, e.name, e.short_name AS "shortName", e.slug, e.description,
              e.requires_branch AS "requiresBranch", e.logo_url AS "logoUrl",
              ec.name AS "categoryName", ec.slug AS "categorySlug"
       FROM exams e JOIN exam_categories ec ON ec.id = e.category_id
       WHERE lower(e.slug) = lower($1) AND e.deleted_at IS NULL`,
      [slug],
    );
    if (!exam) throw new NotFoundException('Exam not found');

    const branches = await this.db.query(
      `SELECT b.id, b.code, b.name
       FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
       WHERE ebm.exam_id = $1 AND b.is_active = true
       ORDER BY b.sort_order ASC, b.name ASC`,
      [exam.id],
    );

    const activeBranch = branchCode
      ? branches.find((b: any) => b.code.toLowerCase() === branchCode.toLowerCase()) || null
      : null;

    const sets = await this.db.query(
      `SELECT ps.id, ps.slug, ps.title, ps.description, ps.set_type AS "setType",
              ps.pyq_year AS "pyqYear", ps.pyq_shift AS "pyqShift",
              ps.difficulty, ps.duration_min AS "durationMin",
              ps.marks_per_question AS "marksPerQuestion", ps.negative_marks AS "negativeMarks",
              ps.access_type AS "accessType", ps.is_demo AS "isDemo",
              ps.subject_id AS "subjectId", COALESCE(s.name, 'Mixed Subjects') AS "subjectName",
              COALESCE(s.slug, lower(regexp_replace(COALESCE(s.name,'mixed'), '[^a-zA-Z0-9]+', '-', 'g'))) AS "subjectSlug",
              ps.chapter_id AS "chapterId", tn.name AS "chapterName",
              COALESCE(tn.slug, lower(regexp_replace(COALESCE(tn.name,'general'), '[^a-zA-Z0-9]+', '-', 'g'))) AS "chapterSlug",
              ps.branch_id AS "branchId", b.code AS "branchCode", b.name AS "branchName",
              (SELECT count(*)::int FROM practice_set_questions psq WHERE psq.practice_set_id = ps.id) AS "questionsCount"
       FROM practice_sets ps
       LEFT JOIN exam_subjects s ON s.id = ps.subject_id
       LEFT JOIN topic_nodes tn ON tn.id = ps.chapter_id
       LEFT JOIN exam_branches b ON b.id = ps.branch_id
       WHERE ps.exam_id = $1 AND ps.status = 'published' AND ps.deleted_at IS NULL
         AND (ps.scheduled_publish_at IS NULL OR ps.scheduled_publish_at <= now())
         AND ($2::uuid IS NULL OR ps.branch_id = $2::uuid OR ps.branch_id IS NULL)
       ORDER BY ps.set_type = 'pyq', ps.set_type = 'pyq_demo', s.sort_order NULLS LAST, ps.created_at ASC`,
      [exam.id, activeBranch?.id || null],
    );

    // Fetch user progress per set if logged in
    let progressMap: Record<string, { attempts: number; bestAccuracy: number; lastAttemptId: string; lastStatus: string }> = {};
    if (u && sets.length > 0) {
      const attRows = await this.db.query(
        `SELECT practice_set_id AS "setId", count(*)::int AS attempts,
                COALESCE(max(accuracy) FILTER (WHERE status = 'submitted'), 0)::float AS "bestAccuracy",
                (array_agg(id ORDER BY started_at DESC))[1] AS "lastAttemptId",
                (array_agg(status ORDER BY started_at DESC))[1] AS "lastStatus"
         FROM practice_attempts
         WHERE user_id = $1 AND practice_set_id = ANY($2::uuid[])
         GROUP BY practice_set_id`,
        [u.id, sets.map((s: any) => s.id)],
      );
      for (const r of attRows) progressMap[r.setId] = r;
    }

    // Group subjects & chapters
    const subjectMap = new Map<string, { id: string | null; name: string; slug: string; questionsCount: number; setsCount: number; chapters: Map<string, any> }>();
    for (const s of sets) {
      const enriched = {
        ...s,
        userProgress: progressMap[s.id] || null,
      };
      const key = s.subjectId || 'mixed';
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          id: s.subjectId,
          name: s.subjectName,
          slug: s.subjectSlug,
          questionsCount: 0,
          setsCount: 0,
          chapters: new Map(),
        });
      }
      const sub = subjectMap.get(key)!;
      sub.questionsCount += Number(s.questionsCount || 0);
      sub.setsCount += 1;

      const chKey = s.chapterId || s.id;
      if (!sub.chapters.has(chKey)) {
        sub.chapters.set(chKey, {
          id: s.chapterId || s.id,
          name: s.chapterName || s.title,
          slug: s.chapterSlug || s.slug,
          difficulty: s.difficulty,
          questionsCount: 0,
          setsCount: 0,
          practiceSetId: s.id,
          practiceSetSlug: s.slug,
          bestAccuracy: progressMap[s.id]?.bestAccuracy ?? null,
          attempts: progressMap[s.id]?.attempts ?? 0,
          isPyq: s.setType === 'pyq' || s.setType === 'pyq_demo',
        });
      }
      const ch = sub.chapters.get(chKey)!;
      ch.questionsCount += Number(s.questionsCount || 0);
      ch.setsCount += 1;
    }

    const subjects = Array.from(subjectMap.values()).map((sub) => ({
      id: sub.id,
      name: sub.name,
      slug: sub.slug,
      questionsCount: sub.questionsCount,
      setsCount: sub.setsCount,
      chapters: Array.from(sub.chapters.values()),
    }));

    const practiceSets = sets
      .filter((s: any) => s.setType !== 'pyq' && s.setType !== 'pyq_demo')
      .map((s: any) => ({ ...s, userProgress: progressMap[s.id] || null }));
    const pyqSets = sets
      .filter((s: any) => s.setType === 'pyq' || s.setType === 'pyq_demo')
      .map((s: any) => ({ ...s, userProgress: progressMap[s.id] || null }));

    return {
      exam,
      branches,
      activeBranch,
      subjects,
      practiceSets,
      pyqSets,
      totals: {
        sets: sets.length,
        questions: sets.reduce((sum: number, s: any) => sum + Number(s.questionsCount || 0), 0),
        subjects: subjects.length,
      },
    };
  }

  @Get('exams/:slug/subjects/:subjectSlug')
  @UseGuards(OptionalAuthGuard)
  async subjectPractice(
    @Param('slug') slug: string,
    @Param('subjectSlug') subjectSlug: string,
    @CurrentUser() u?: AuthUser,
  ) {
    const examData = await this.examPractice(slug, undefined, u);
    const subject = examData.subjects.find(
      (s: any) => s.slug.toLowerCase() === subjectSlug.toLowerCase() || slugify(s.name) === subjectSlug.toLowerCase(),
    );
    if (!subject) throw new NotFoundException('Subject not found for this exam');

    const topics = subject.id
      ? await this.db.query(
          `SELECT id, parent_id AS "parentId", name, node_type AS "nodeType",
                  COALESCE(slug, lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))) AS slug
           FROM topic_nodes WHERE subject_id = $1 ORDER BY sort_order ASC, name ASC`,
          [subject.id],
        )
      : [];

    const sets = [...examData.practiceSets, ...examData.pyqSets].filter(
      (s: any) => s.subjectSlug.toLowerCase() === subject.slug.toLowerCase(),
    );

    return {
      exam: examData.exam,
      subject,
      topics,
      sets,
    };
  }

  @Get('exams/:slug/subjects/:subjectSlug/chapters/:chapterSlug')
  @UseGuards(OptionalAuthGuard)
  async chapterPractice(
    @Param('slug') slug: string,
    @Param('subjectSlug') subjectSlug: string,
    @Param('chapterSlug') chapterSlug: string,
    @CurrentUser() u?: AuthUser,
  ) {
    const subData = await this.subjectPractice(slug, subjectSlug, u);
    const chapter = subData.subject.chapters.find(
      (c: any) => c.slug.toLowerCase() === chapterSlug.toLowerCase() || slugify(c.name) === chapterSlug.toLowerCase(),
    );
    const sets = subData.sets.filter(
      (s: any) =>
        s.chapterSlug?.toLowerCase() === chapterSlug.toLowerCase() ||
        s.slug?.toLowerCase() === chapterSlug.toLowerCase() ||
        slugify(s.chapterName || s.title) === chapterSlug.toLowerCase(),
    );
    if (!chapter && sets.length === 0) throw new NotFoundException('Chapter not found for this exam and subject');

    const childTopics = chapter?.id
      ? subData.topics.filter((t: any) => t.parentId === chapter.id)
      : [];

    return {
      exam: subData.exam,
      subject: subData.subject,
      chapter: chapter || { name: sets[0]?.chapterName || sets[0]?.title, slug: chapterSlug },
      topics: childTopics,
      sets,
    };
  }

  @Get('sets/:idOrSlug')
  @UseGuards(OptionalAuthGuard)
  async getSet(@Param('idOrSlug') idOrSlug: string, @CurrentUser() u?: AuthUser) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    const [set] = await this.db.query(
      `SELECT ps.id, ps.slug, ps.title, ps.description, ps.set_type AS "setType",
              ps.pyq_year AS "pyqYear", ps.pyq_shift AS "pyqShift",
              ps.difficulty, ps.duration_min AS "durationMin",
              ps.marks_per_question AS "marksPerQuestion", ps.negative_marks AS "negativeMarks",
              ps.access_type AS "accessType", ps.is_demo AS "isDemo",
              e.name AS "examName", e.slug AS "examSlug",
              s.name AS "subjectName", s.slug AS "subjectSlug",
              tn.name AS "chapterName", tn.slug AS "chapterSlug",
              b.code AS "branchCode", b.name AS "branchName",
              (SELECT count(*)::int FROM practice_set_questions psq WHERE psq.practice_set_id = ps.id) AS "questionsCount"
       FROM practice_sets ps
       JOIN exams e ON e.id = ps.exam_id
       LEFT JOIN exam_subjects s ON s.id = ps.subject_id
       LEFT JOIN topic_nodes tn ON tn.id = ps.chapter_id
       LEFT JOIN exam_branches b ON b.id = ps.branch_id
       WHERE ${isUuid ? 'ps.id = $1::uuid' : 'lower(ps.slug) = lower($1)'} AND ps.deleted_at IS NULL`,
      [idOrSlug],
    );
    if (!set) throw new NotFoundException('Practice set not found');

    let attempts: any[] = [];
    if (u) {
      attempts = await this.db.query(
        `SELECT id, mode, status, total_questions AS "totalQuestions", attempted_count AS "attemptedCount",
                correct_count AS "correctCount", incorrect_count AS "incorrectCount", skipped_count AS "skippedCount",
                score::float, max_score::float AS "maxScore", accuracy::float, time_taken_sec AS "timeTakenSec",
                started_at AS "startedAt", submitted_at AS "submittedAt"
         FROM practice_attempts
         WHERE user_id = $1 AND practice_set_id = $2
         ORDER BY started_at DESC LIMIT 15`,
        [u.id, set.id],
      );
    }
    return { set, attempts };
  }

  @Post('sets/:id/start')
  @UseGuards(AuthGuard)
  async startSet(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { mode?: 'full' | 'incorrect' | 'skipped' | 'bookmarked' },
    @CurrentUser() u: AuthUser,
  ) {
    const [set] = await this.db.query(
      `SELECT id, title, access_type AS "accessType", duration_min AS "durationMin",
              marks_per_question AS "marksPerQuestion", negative_marks AS "negativeMarks"
       FROM practice_sets WHERE id = $1 AND status = 'published' AND deleted_at IS NULL`,
      [id],
    );
    if (!set) throw new NotFoundException('Practice set not found');

    if (set.accessType === 'premium') {
      const hasPass = await this.entitlements.hasEntitlement(u.id, 'practice.unlimited');
      if (!hasPass && u.role !== 'admin' && u.role !== 'super_admin') {
        throw new ForbiddenException('Upgrade to EngineersGuru Pass to attempt premium practice sets.');
      }
    }

    const mode = ['full', 'incorrect', 'skipped', 'bookmarked'].includes(body?.mode || '') ? body!.mode! : 'full';
    let qIdsRows = await this.db.query<{ question_id: string }>(
      `SELECT question_id FROM practice_set_questions WHERE practice_set_id = $1 ORDER BY sort_order ASC`,
      [id],
    );
    let questionIds = qIdsRows.map((r) => r.question_id);

    if (mode === 'incorrect' || mode === 'skipped') {
      const [lastSub] = await this.db.query<{ id: string; question_ids: string[] }>(
        `SELECT id, question_ids FROM practice_attempts
         WHERE user_id = $1 AND practice_set_id = $2 AND status = 'submitted'
         ORDER BY submitted_at DESC LIMIT 1`,
        [u.id, id],
      );
      if (lastSub) {
        const ansRows = await this.db.query<{ question_id: string; answer_raw: string | null; is_correct: boolean | null }>(
          `SELECT question_id, answer_raw, is_correct FROM practice_attempt_answers WHERE attempt_id = $1`,
          [lastSub.id],
        );
        const byQ = new Map(ansRows.map((a) => [a.question_id, a]));
        if (mode === 'incorrect') {
          questionIds = (lastSub.question_ids || []).filter((qid) => byQ.get(qid)?.answer_raw && byQ.get(qid)?.is_correct === false);
        } else {
          questionIds = (lastSub.question_ids || []).filter((qid) => !byQ.get(qid)?.answer_raw);
        }
      }
      if (questionIds.length === 0) {
        throw new BadRequestException(`No ${mode} questions from your previous attempt.`);
      }
    } else if (mode === 'bookmarked') {
      const bm = await this.db.query<{ object_id: string }>(
        `SELECT object_id FROM bookmarks WHERE user_id = $1 AND object_type = 'question'`,
        [u.id],
      );
      const bmSet = new Set(bm.map((b) => b.object_id));
      questionIds = questionIds.filter((qid) => bmSet.has(qid));
      if (questionIds.length === 0) {
        throw new BadRequestException('No bookmarked questions found in this practice set.');
      }
    }

    if (questionIds.length === 0) {
      throw new BadRequestException('This practice set has no questions assigned yet.');
    }

    const questions = await this.db.query(
      `SELECT qb.id, qb.code, qb.type, qb.difficulty, qb.is_pyq AS "isPyq",
              qb.pyq_year AS "pyqYear", qb.pyq_shift AS "pyqShift",
              qb.image_url AS "imageUrl",
              s.name AS "subjectName", tn.name AS "topicName",
              qv.content, qv.marks, qv.negative_marks AS "negativeMarks"
       FROM question_bank qb
       JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
       LEFT JOIN exam_subjects s ON s.id = qb.subject_id
       LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
       WHERE qb.id = ANY($1::uuid[])`,
      [questionIds],
    );
    const qMap = new Map(questions.map((q: any) => [q.id, q]));
    const orderedQuestions = questionIds.map((qid) => qMap.get(qid)).filter(Boolean);
    const maxScore = orderedQuestions.reduce((sum: number, q: any) => sum + Number(q.marks ?? set.marksPerQuestion), 0);

    const [attempt] = await this.db.query(
      `INSERT INTO practice_attempts (user_id, practice_set_id, mode, question_ids, status, total_questions, max_score)
       VALUES ($1,$2,$3,$4::uuid[],'in_progress',$5,$6)
       RETURNING id, mode, status, total_questions AS "totalQuestions", max_score::float AS "maxScore", started_at AS "startedAt"`,
      [u.id, id, mode, questionIds, orderedQuestions.length, maxScore],
    );

    const bmRows = await this.db.query<{ object_id: string }>(
      `SELECT object_id FROM bookmarks WHERE user_id = $1 AND object_type = 'question' AND object_id = ANY($2::text[])`,
      [u.id, questionIds],
    );
    const bookmarkedIds = bmRows.map((b) => b.object_id);

    return {
      attempt,
      set,
      bookmarkedIds,
      questions: orderedQuestions.map((q: any) => ({
        id: q.id,
        code: q.code,
        type: q.type,
        difficulty: q.difficulty,
        isPyq: q.isPyq,
        pyqYear: q.pyqYear,
        pyqShift: q.pyqShift,
        imageUrl: q.imageUrl,
        subjectName: q.subjectName,
        topicName: q.topicName,
        marks: Number(q.marks ?? set.marksPerQuestion),
        negativeMarks: Number(q.negativeMarks ?? set.negativeMarks),
        content: q.content, // NO answer/explanation exposed during attempt
      })),
    };
  }

  @Put('attempts/:attemptId/answer')
  @UseGuards(AuthGuard)
  async saveAnswer(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() body: { questionId: string; answer?: string | null; markedForReview?: boolean; timeSec?: number },
    @CurrentUser() u: AuthUser,
  ) {
    const [att] = await this.db.query(
      `SELECT id, user_id, status FROM practice_attempts WHERE id = $1`,
      [attemptId],
    );
    if (!att) throw new NotFoundException('Attempt not found');
    if (att.user_id !== u.id) throw new ForbiddenException();
    if (att.status !== 'in_progress') throw new BadRequestException('Attempt already submitted');

    await this.db.query(
      `INSERT INTO practice_attempt_answers (attempt_id, question_id, answer_raw, marked_for_review, time_sec, answered_at)
       VALUES ($1,$2,$3,$4,$5,now())
       ON CONFLICT (attempt_id, question_id) DO UPDATE SET
         answer_raw = $3,
         marked_for_review = $4,
         time_sec = GREATEST(practice_attempt_answers.time_sec, $5),
         answered_at = now()`,
      [attemptId, body.questionId, body.answer ?? null, Boolean(body.markedForReview), Math.max(0, Number(body.timeSec || 0))],
    );
    return { ok: true };
  }

  @Post('attempts/:attemptId/submit')
  @UseGuards(AuthGuard)
  async submitAttempt(
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Body() body: { timeTakenSec?: number },
    @CurrentUser() u: AuthUser,
  ) {
    const [att] = await this.db.query(
      `SELECT id, user_id, practice_set_id, question_ids, status, started_at FROM practice_attempts WHERE id = $1`,
      [attemptId],
    );
    if (!att) throw new NotFoundException('Attempt not found');
    if (att.user_id !== u.id) throw new ForbiddenException();
    if (att.status === 'submitted') return this.reviewAttempt(attemptId, u);

    const [set] = await this.db.query(
      `SELECT marks_per_question AS "marksPerQuestion", negative_marks AS "negativeMarks" FROM practice_sets WHERE id = $1`,
      [att.practice_set_id],
    );
    const qIds: string[] = att.question_ids || [];
    const [qRows, ansRows] = await Promise.all([
      this.db.query(
        `SELECT qb.id, qb.type, qb.topic_id, qv.answer, qv.marks, qv.negative_marks
         FROM question_bank qb
         JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
         WHERE qb.id = ANY($1::uuid[])`,
        [qIds],
      ),
      this.db.query(
        `SELECT question_id, answer_raw, time_sec FROM practice_attempt_answers WHERE attempt_id = $1`,
        [attemptId],
      ),
    ]);
    const ansMap = new Map(ansRows.map((a: any) => [a.question_id, a]));

    let correct = 0;
    let incorrect = 0;
    let skipped = 0;
    let score = 0;
    let maxScore = 0;

    await this.db.tx(async (c) => {
      for (const q of qRows) {
        const marks = Number(q.marks ?? set?.marksPerQuestion ?? 2);
        const neg = normalizeNegativePenalty(Number(q.negative_marks ?? set?.negativeMarks ?? 0.5));
        maxScore += marks;
        const a = ansMap.get(q.id);
        const raw = a?.answer_raw;
        if (raw == null || String(raw).trim() === '') {
          skipped++;
          continue;
        }
        const { isCorrect } = gradeQuestion(q.type, q.answer, raw);
        if (isCorrect) {
          correct++;
          score += marks;
        } else {
          incorrect++;
          score -= neg;
        }
        await c.query(
          `UPDATE practice_attempt_answers SET is_correct = $3 WHERE attempt_id = $1 AND question_id = $2`,
          [attemptId, q.id, isCorrect],
        );
        await c.query(
          `INSERT INTO practice_answers (user_id, question_id, topic_id, is_correct, time_ms)
           VALUES ($1,$2,$3,$4,$5)`,
          [u.id, q.id, q.topic_id ?? null, isCorrect, Number(a?.time_sec || 0) * 1000],
        );
        if (q.topic_id) {
          await c.query(
            `INSERT INTO topic_stats (user_id, topic_id, attempted, correct, total_time_ms, updated_at)
             VALUES ($1,$2,1,$3,$4,now())
             ON CONFLICT (user_id, topic_id) DO UPDATE SET
               attempted = topic_stats.attempted + 1,
               correct = topic_stats.correct + $3,
               total_time_ms = topic_stats.total_time_ms + $4,
               updated_at = now()`,
            [u.id, q.topic_id, isCorrect ? 1 : 0, Number(a?.time_sec || 0) * 1000],
          );
        }
      }
      const attempted = correct + incorrect;
      const accuracy = attempted > 0 ? Math.round((correct * 10000) / attempted) / 100 : 0;
      const elapsed = Math.max(1, Number(body?.timeTakenSec || Math.floor((Date.now() - new Date(att.started_at).getTime()) / 1000)));
      await c.query(
        `UPDATE practice_attempts SET
           status = 'submitted',
           attempted_count = $2,
           correct_count = $3,
           incorrect_count = $4,
           skipped_count = $5,
           score = $6,
           max_score = $7,
           accuracy = $8,
           time_taken_sec = $9,
           submitted_at = now()
         WHERE id = $1`,
        [attemptId, attempted, correct, incorrect, skipped, Math.round(score * 100) / 100, maxScore, accuracy, elapsed],
      );
    });

    return this.reviewAttempt(attemptId, u);
  }

  @Get('attempts/:attemptId/review')
  @UseGuards(AuthGuard)
  async reviewAttempt(@Param('attemptId', ParseUUIDPipe) attemptId: string, @CurrentUser() u: AuthUser) {
    const [att] = await this.db.query(
      `SELECT pa.*, ps.title AS "setTitle", ps.slug AS "setSlug", e.slug AS "examSlug", e.name AS "examName"
       FROM practice_attempts pa
       JOIN practice_sets ps ON ps.id = pa.practice_set_id
       JOIN exams e ON e.id = ps.exam_id
       WHERE pa.id = $1`,
      [attemptId],
    );
    if (!att) throw new NotFoundException('Attempt not found');
    if (att.user_id !== u.id && u.role !== 'admin' && u.role !== 'super_admin') throw new ForbiddenException();

    const qIds: string[] = att.question_ids || [];
    const [prevAttRows, qRows, ansRows] = await Promise.all([
      this.db.query(
        `SELECT accuracy::float, score::float FROM practice_attempts
         WHERE user_id = $1 AND practice_set_id = $2 AND status = 'submitted' AND id <> $3
         ORDER BY submitted_at DESC LIMIT 1`,
        [att.user_id, att.practice_set_id, attemptId],
      ),
      this.db.query(
        `SELECT qb.id, qb.code, qb.type, qb.difficulty, qb.is_pyq AS "isPyq",
                qb.pyq_year AS "pyqYear", qb.pyq_shift AS "pyqShift",
                qb.image_url AS "imageUrl", qb.explanation_image_url AS "explanationImageUrl",
                qb.video_solution_url AS "videoSolutionUrl", qb.formula_text AS "formulaText",
                s.name AS "subjectName", tn.name AS "topicName",
                qv.content, qv.answer, qv.explanation, qv.marks, qv.negative_marks AS "negativeMarks"
         FROM question_bank qb
         JOIN question_versions qv ON qv.question_id = qb.id AND qv.version = qb.current_version
         LEFT JOIN exam_subjects s ON s.id = qb.subject_id
         LEFT JOIN topic_nodes tn ON tn.id = qb.topic_id
         WHERE qb.id = ANY($1::uuid[])`,
        [qIds],
      ),
      this.db.query(
        `SELECT question_id, answer_raw, is_correct, marked_for_review, time_sec FROM practice_attempt_answers WHERE attempt_id = $1`,
        [attemptId],
      ),
    ]);
    const ansMap = new Map(ansRows.map((a: any) => [a.question_id, a]));
    const qMap = new Map(qRows.map((q: any) => [q.id, q]));

    const subjectStats: Record<string, { name: string; total: number; correct: number; incorrect: number; skipped: number }> = {};
    const topicStats: Record<string, { name: string; total: number; correct: number; incorrect: number; skipped: number }> = {};

    const questions = qIds
      .map((qid) => qMap.get(qid))
      .filter(Boolean)
      .map((q: any) => {
        const a = ansMap.get(q.id);
        const { correctDisplay } = gradeQuestion(q.type, q.answer, a?.answer_raw);
        const subName = q.subjectName || 'General';
        const topName = q.topicName || 'General';
        if (!subjectStats[subName]) subjectStats[subName] = { name: subName, total: 0, correct: 0, incorrect: 0, skipped: 0 };
        if (!topicStats[topName]) topicStats[topName] = { name: topName, total: 0, correct: 0, incorrect: 0, skipped: 0 };
        subjectStats[subName].total++;
        topicStats[topName].total++;
        if (!a?.answer_raw) {
          subjectStats[subName].skipped++;
          topicStats[topName].skipped++;
        } else if (a.is_correct) {
          subjectStats[subName].correct++;
          topicStats[topName].correct++;
        } else {
          subjectStats[subName].incorrect++;
          topicStats[topName].incorrect++;
        }
        return {
          id: q.id,
          code: q.code,
          type: q.type,
          difficulty: q.difficulty,
          isPyq: q.isPyq,
          pyqYear: q.pyqYear,
          pyqShift: q.pyqShift,
          subjectName: subName,
          topicName: topName,
          content: q.content,
          imageUrl: q.imageUrl,
          userAnswer: a?.answer_raw || '',
          correctAnswer: correctDisplay,
          isCorrect: a?.answer_raw ? Boolean(a.is_correct) : null,
          explanation: q.explanation,
          formulaText: q.formulaText,
          explanationImageUrl: q.explanationImageUrl,
          videoSolutionUrl: q.videoSolutionUrl,
          timeSec: Number(a?.time_sec || 0),
        };
      });

    const subjectBreakdown = Object.values(subjectStats).map((s) => ({
      ...s,
      accuracy: s.correct + s.incorrect > 0 ? Math.round((s.correct * 100) / (s.correct + s.incorrect)) : 0,
    }));
    const topicBreakdown = Object.values(topicStats).map((t) => ({
      ...t,
      accuracy: t.correct + t.incorrect > 0 ? Math.round((t.correct * 100) / (t.correct + t.incorrect)) : 0,
    }));
    const weakTopics = topicBreakdown.filter((t) => t.incorrect > 0 || t.accuracy < 60).sort((a, b) => a.accuracy - b.accuracy);
    const prev = prevAttRows[0] || null;
    const accuracyDelta = prev ? Math.round((Number(att.accuracy) - Number(prev.accuracy)) * 10) / 10 : null;

    return {
      attempt: {
        id: att.id,
        practiceSetId: att.practice_set_id,
        setTitle: att.setTitle,
        setSlug: att.setSlug,
        examSlug: att.examSlug,
        examName: att.examName,
        mode: att.mode,
        totalQuestions: Number(att.total_questions),
        attemptedCount: Number(att.attempted_count),
        correctCount: Number(att.correct_count),
        incorrectCount: Number(att.incorrect_count),
        skippedCount: Number(att.skipped_count),
        score: Number(att.score),
        maxScore: Number(att.max_score),
        accuracy: Number(att.accuracy),
        timeTakenSec: Number(att.time_taken_sec),
        avgTimePerQuestionSec: att.total_questions > 0 ? Math.round((Number(att.time_taken_sec) / Number(att.total_questions)) * 10) / 10 : 0,
        submittedAt: att.submitted_at,
        improvementAccuracyDelta: accuracyDelta,
      },
      subjectBreakdown,
      topicBreakdown,
      weakTopics,
      questions,
    };
  }

  @Post('sets/:id/reset')
  @UseGuards(AuthGuard)
  async resetSet(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthUser) {
    await this.db.query(`DELETE FROM practice_attempts WHERE user_id = $1 AND practice_set_id = $2`, [u.id, id]);
    return { ok: true };
  }

  @Get('my-analytics')
  @UseGuards(AuthGuard)
  async myAnalytics(@CurrentUser() u: AuthUser) {
    const [summaryRows, historyRows, weakRows] = await Promise.all([
      this.db.query(
        `SELECT count(*)::int AS "totalAttempts",
                COALESCE(SUM(correct_count), 0)::int AS "totalCorrect",
                COALESCE(SUM(incorrect_count), 0)::int AS "totalIncorrect",
                COALESCE(avg(accuracy), 0)::numeric(5,1) AS "avgAccuracy",
                COALESCE(SUM(time_taken_sec), 0)::int AS "totalTimeSec"
         FROM practice_attempts WHERE user_id = $1 AND status = 'submitted'`,
        [u.id],
      ),
      this.db.query(
        `SELECT pa.id, pa.practice_set_id AS "practiceSetId", ps.title AS "setTitle",
                e.name AS "examName", e.slug AS "examSlug",
                pa.correct_count AS "correctCount", pa.incorrect_count AS "incorrectCount",
                pa.total_questions AS "totalQuestions", pa.accuracy::float, pa.score::float,
                pa.submitted_at AS "submittedAt"
         FROM practice_attempts pa
         JOIN practice_sets ps ON ps.id = pa.practice_set_id
         JOIN exams e ON e.id = ps.exam_id
         WHERE pa.user_id = $1 AND pa.status = 'submitted'
         ORDER BY pa.submitted_at DESC LIMIT 20`,
        [u.id],
      ),
      this.db.query(
        `SELECT tn.name AS "topicName", ts.attempted, ts.correct,
                round(100.0 * ts.correct / NULLIF(ts.attempted, 0), 1)::float AS accuracy
         FROM topic_stats ts JOIN topic_nodes tn ON tn.id = ts.topic_id
         WHERE ts.user_id = $1 AND ts.attempted >= 2
         ORDER BY accuracy ASC LIMIT 8`,
        [u.id],
      ),
    ]);
    return {
      summary: summaryRows[0],
      recentAttempts: historyRows,
      weakTopics: weakRows,
    };
  }
}
