import { PoolClient } from 'pg';
import * as bcrypt from 'bcrypt';
import {
  BRANCH_PLANS,
  BranchPlanItem,
  makeThumbUrl,
  QUESTION_BANKS,
  VERIFIED_DEMO_VIDEOS,
} from './demo-question-banks';

const BRANCH_COLORS: Record<string, string> = {
  EC: '4338ca',
  EE: '0f766e',
  CS: '1d4ed8',
  CE: 'b45309',
  ME: 'b91c1c',
  IN: '7c3aed',
  NON_TECH: '0369a1',
};

/**
 * Dynamically seeds >= 5 playable DEMO video lectures AND >= 5 DEMO tests (each with 10 realistic,
 * subject-relevant sample MCQs + explanations + negative marking + duration) for EVERY active
 * (exam, branch) combination in PostgreSQL!
 * - Zero hardcoded exam IDs: reads active exams & branches straight from the database.
 * - Clearly labelled [DEMO] / SAMPLE (never claims official previous-year questions).
 * - Fully idempotent: safe to run on every deploy/seed without duplicating content.
 */
export async function seedDemoContentForAllExams(client: PoolClient) {
  // 1. Ensure Demo Instructor account exists
  const demoHash = await bcrypt.hash('DemoInstructor@123', 10);
  const instRes = await client.query(
    `INSERT INTO users (email, password_hash, full_name, role, email_verified, is_active)
     VALUES ('demo.instructor@preparena.in', $1, 'Demo Instructor', 'teacher', true, true)
     ON CONFLICT (email) DO UPDATE SET full_name = 'Demo Instructor'
     RETURNING id`,
    [demoHash],
  );
  const instructorId = instRes.rows[0].id;
  await client.query(
    `INSERT INTO teacher_profiles (user_id, bio, qualification)
     VALUES ($1, 'Demo / sample faculty profile for platform preview. Admin can reassign any lecture to real teachers.', 'Sample Content Educator')
     ON CONFLICT (user_id) DO NOTHING`,
    [instructorId],
  );

  // 2. Heal any old broken commondatastorage.googleapis.com URLs in existing video_assets
  await client.query(
    `UPDATE video_assets
     SET external_url = $1, status = 'ready', updated_at = now()
     WHERE external_url LIKE '%commondatastorage.googleapis.com%'`,
    [VERIFIED_DEMO_VIDEOS[0]],
  );

  // 3. Load subject code -> id lookup
  const subjRows = (await client.query(`SELECT id, code FROM exam_subjects WHERE deleted_at IS NULL`)).rows;
  const subjId: Record<string, string> = {};
  for (const r of subjRows) subjId[r.code] = r.id;

  // 4. Fetch ALL active exams and their mapped branches from PostgreSQL
  const exams = (
    await client.query(
      `SELECT e.id, e.name, e.short_name, e.slug, e.requires_branch,
              (SELECT coalesce(json_agg(json_build_object('id', b.id, 'code', b.code, 'name', b.name) ORDER BY ebm.sort_order, b.sort_order), '[]'::json)
               FROM exam_branch_map ebm JOIN exam_branches b ON b.id = ebm.branch_id
               WHERE ebm.exam_id = e.id AND ebm.is_active AND b.is_active AND b.deleted_at IS NULL) AS branches
       FROM exams e
       WHERE e.status = 'active' AND e.deleted_at IS NULL
       ORDER BY e.sort_order, e.name`,
    )
  ).rows;

  // Build list of (exam, branch | null) targets
  const targets: Array<{ exam: any; branch: { id: string; code: string; name: string } | null }> = [];
  for (const ex of exams) {
    const brs = (ex.branches || []) as Array<{ id: string; code: string; name: string }>;
    if (ex.requires_branch && brs.length > 0) {
      for (const b of brs) targets.push({ exam: ex, branch: b });
    } else {
      targets.push({ exam: ex, branch: null });
    }
  }

  let coursesCreated = 0;
  let lecturesCreated = 0;
  let seriesCreated = 0;
  let testsCreated = 0;
  let questionsCreated = 0;

  for (let tIdx = 0; tIdx < targets.length; tIdx++) {
    const { exam, branch } = targets[tIdx];
    const brCode = branch?.code || 'NON_TECH';
    const planKey = BRANCH_PLANS[brCode] ? brCode : 'NON_TECH';
    const baseItems: BranchPlanItem[] = BRANCH_PLANS[planKey];
    const displayLabel = `${exam.short_name || exam.name}${branch ? ` ${branch.code}` : ''}`.trim();
    const colorHex = BRANCH_COLORS[brCode] || '4338ca';
    const isJe = exam.slug === 'ssc-je' || exam.slug === 'rrb-je';

    const courseTitle = `[DEMO] ${displayLabel} — Sample Video Course`;
    const seriesTitle = `[DEMO] ${displayLabel} — Sample Test Series`;
    const seriesSlug = `demo-${exam.slug}-${branch ? branch.code.toLowerCase() : 'general'}-ts`;

    // ---- A. DEMO COURSE + 5+ DEMO VIDEO LECTURES ----
    const existingCourse = await client.query(
      `SELECT id FROM courses WHERE title = $1 AND deleted_at IS NULL LIMIT 1`,
      [courseTitle],
    );
    let courseId: string;
    if (existingCourse.rows.length) {
      courseId = existingCourse.rows[0].id;
    } else {
      const lecList: BranchPlanItem[] = isJe
        ? [
            ...baseItems,
            BRANCH_PLANS.NON_TECH[0],
            BRANCH_PLANS.NON_TECH[1],
          ]
        : baseItems;
      const totalDur = lecList.reduce((acc, x) => acc + x.durationSec, 0);
      const thumb = makeThumbUrl(`DEMO ${displayLabel}`, colorHex);

      const cr = await client.query(
        `INSERT INTO courses
         (title, description, thumbnail_url, exam_id, branch_id, subject_id, teacher_id,
          course_type, stage_label, original_price_paise, price_paise, total_lectures, total_duration_sec,
          access_type, status, is_published, is_popular, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'full','DEMO / SAMPLE',0,0,$8,$9,'free','published',true,false,$7)
         RETURNING id`,
        [
          courseTitle,
          `[DEMO / SAMPLE] ${lecList.length} playable sample video lectures for ${displayLabel}. Replace URLs, thumbnails, or convert to paid anytime from Admin CMS.`,
          thumb,
          exam.id,
          branch?.id || null,
          subjId[baseItems[0].subjectCode] || null,
          instructorId,
          lecList.length,
          totalDur,
        ],
      );
      courseId = cr.rows[0].id;
      coursesCreated++;

      // Map course to (exam, branch)
      await client.query(
        `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
         VALUES ('course', $1, $2, $3) ON CONFLICT DO NOTHING`,
        [courseId, exam.id, branch?.id || null],
      );

      // Single Demo Section
      const secRes = await client.query(
        `INSERT INTO course_sections (course_id, subject_id, title, description, sort_order)
         VALUES ($1,$2,$3,$4,1) RETURNING id`,
        [courseId, subjId[baseItems[0].subjectCode] || null, `[DEMO] ${displayLabel} Core Lectures`, 'Sample video lectures for preview and testing.'],
      );
      const sectionId = secRes.rows[0].id;

      // Batch insert video_assets + course_lectures + content_exam_mappings
      for (let i = 0; i < lecList.length; i++) {
        const item = lecList[i];
        const videoUrl = VERIFIED_DEMO_VIDEOS[(tIdx + i) % VERIFIED_DEMO_VIDEOS.length];
        const lecThumb = makeThumbUrl(`DEMO: ${item.lectureTitle.split('–')[0].trim()}`, colorHex);
        const vr = await client.query(
          `INSERT INTO video_assets
           (title, source_type, provider, external_url, thumbnail_url, duration_sec,
            upload_progress, processing_progress, status, created_by)
           VALUES ($1,'external','external',$2,$3,$4,100,100,'ready',$5)
           RETURNING id`,
          [`[DEMO] ${displayLabel} — ${item.lectureTitle}`, videoUrl, lecThumb, item.durationSec, instructorId],
        );
        const lr = await client.query(
          `INSERT INTO course_lectures
           (course_id, section_id, video_asset_id, teacher_id, title, description,
            thumbnail_url, sort_order, access_type, allow_download, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'free',false,'published')
           RETURNING id`,
          [
            courseId,
            sectionId,
            vr.rows[0].id,
            instructorId,
            `[DEMO] ${item.lectureTitle}`,
            `[SAMPLE / DEMO] Chapter: ${item.chapter}. Instructor: Demo Instructor. ${item.desc}`,
            lecThumb,
            i + 1,
          ],
        );
        await client.query(
          `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
           VALUES ('lecture', $1, $2, $3) ON CONFLICT DO NOTHING`,
          [lr.rows[0].id, exam.id, branch?.id || null],
        );
        lecturesCreated++;
      }
    }

    // ---- B. DEMO TEST SERIES + 5 DEMO TESTS (10 MCQs each, fast batch insert) ----
    const existingSeries = await client.query(
      `SELECT id FROM test_series WHERE slug = $1 LIMIT 1`,
      [seriesSlug],
    );
    if (!existingSeries.rows.length) {
      const sr = await client.query(
        `INSERT INTO test_series
         (slug, title, description, exam_id, branch_id, series_type, stage_label,
          category, access_type, original_price_paise, discount_price_paise,
          thumbnail_url, is_published, is_featured, status, created_by)
         VALUES ($1,$2,$3,$4,$5,'full_mock','DEMO / SAMPLE','free','FREE',0,0,$6,true,false,'published',$7)
         RETURNING id`,
        [
          seriesSlug,
          seriesTitle,
          `[DEMO / SAMPLE] 5 realistic sample tests (4 chapter tests + 1 full-length demo mock) with 10 MCQs each, explanations & negative marking for ${displayLabel}. Not official PYQs.`,
          exam.id,
          branch?.id || null,
          makeThumbUrl(`DEMO TEST ${displayLabel}`, colorHex),
          instructorId,
        ],
      );
      const seriesId = sr.rows[0].id;
      seriesCreated++;

      await client.query(
        `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
         VALUES ('test_series', $1, $2, $3) ON CONFLICT DO NOTHING`,
        [seriesId, exam.id, branch?.id || null],
      );

      // 4 chapter tests + 1 full-length demo mock test
      const testsSpec = [
        ...baseItems.slice(0, 4).map((b) => ({
          title: `[DEMO] ${displayLabel} — ${b.testTitle}`,
          dur: 15,
          marks: 2,
          neg: 0.5,
          subjectCode: b.subjectCode,
          testType: 'chapter_test',
          stage: 'Chapter Test',
          questions: QUESTION_BANKS[b.bankKey] || QUESTION_BANKS.NT_QUANT,
        })),
        {
          title: `[DEMO] ${displayLabel} – Full-Length Demo Mock Test`,
          dur: 25,
          marks: 2,
          neg: 0.5,
          subjectCode: baseItems[0].subjectCode,
          testType: 'full_mock',
          stage: 'Full-Length Demo Mock',
          // Mix 2 questions from each of the 5 branch banks = 10 distinct multi-subject questions!
          questions: baseItems.flatMap((b) => (QUESTION_BANKS[b.bankKey] || QUESTION_BANKS.NT_QUANT).slice(0, 2)).slice(0, 10),
        },
      ];

      for (const spec of testsSpec) {
        const tr = await client.query(
          `INSERT INTO tests
           (series_id, exam_id, branch_id, subject_id, title, duration_min, marks_per_question, negative_marks,
            access_type, test_type, paper_stage, is_published, status, shuffle_questions, shuffle_options, instructions)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'free',$9,$10,true,'published',false,false,$11)
           RETURNING id`,
          [
            seriesId,
            exam.id,
            branch?.id || null,
            subjId[spec.subjectCode] || null,
            spec.title,
            spec.dur,
            spec.marks,
            spec.neg,
            spec.testType,
            spec.stage,
            `[DEMO / SAMPLE TEST] 10 sample MCQs · +${spec.marks} marks for correct, -${spec.neg} negative marking for wrong answer. Not an official previous-year paper.`,
          ],
        );
        const testId = tr.rows[0].id;
        testsCreated++;

        // Batch-insert 10 questions in ONE query using unnest/returning
        const bodies = spec.questions.map((x) => x.q);
        const exps = spec.questions.map((x) => `[SAMPLE] ${x.exp}`);
        const orders = spec.questions.map((_, i) => i + 1);

        const qIns = await client.query<{ id: string }>(
          `INSERT INTO questions (test_id, exam_subject_id, question_type, marks, negative_marks, body, explanation, sort_order, created_by)
           SELECT $1, $2, 'single_mcq', $3, $4, b, e, o, $5
           FROM unnest($6::text[], $7::text[], $8::int[]) AS t(b, e, o)
           ORDER BY o
           RETURNING id`,
          [testId, subjId[spec.subjectCode] || null, spec.marks, spec.neg, instructorId, bodies, exps, orders],
        );
        questionsCreated += qIns.rows.length;

        // Batch-insert 40 options in ONE query
        const optQids: string[] = [];
        const optBodies: string[] = [];
        const optCorrect: boolean[] = [];
        for (let qi = 0; qi < qIns.rows.length; qi++) {
          const qid = qIns.rows[qi].id;
          const qDef = spec.questions[qi];
          for (let oi = 0; oi < qDef.opts.length; oi++) {
            optQids.push(qid);
            optBodies.push(qDef.opts[oi]);
            optCorrect.push(oi === qDef.ans);
          }
        }
        await client.query(
          `INSERT INTO question_options (question_id, body, is_correct)
           SELECT qid, body, ok FROM unnest($1::uuid[], $2::text[], $3::boolean[]) AS t(qid, body, ok)`,
          [optQids, optBodies, optCorrect],
        );
      }
    }
  }

  console.log(
    `Demo content seeded for ${targets.length} exam/branch combos: +${coursesCreated} courses, +${lecturesCreated} demo videos, +${seriesCreated} test series, +${testsCreated} demo tests, +${questionsCreated} MCQs.`,
  );
}
