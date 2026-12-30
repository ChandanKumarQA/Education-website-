import { PoolClient } from 'pg';

const CATEGORIES = [
  { name: 'SSC / Staff Selection Commission', slug: 'ssc', desc: 'SSC JE, CGL, CHSL, MTS, GD & technical SSC recruitment', icon: 'Landmark', sort: 1 },
  { name: 'Railway Exams', slug: 'railway', desc: 'RRB JE, ALP, Technician, NTPC, Group D & Railway recruitment', icon: 'Train', sort: 2 },
  { name: 'GATE', slug: 'gate', desc: 'Graduate Aptitude Test in Engineering across EC, EE, CS, CE, ME, IN & more', icon: 'Cpu', sort: 3 },
  { name: 'State Government Exams', slug: 'state-psc', desc: 'UPPSC, BPSC, RPSC, MPPSC AE/JE & State SSC technical exams', icon: 'Building2', sort: 4 },
  { name: 'Engineering Government Exams', slug: 'engineering', desc: 'State JE, State AE, ESE, Technical Assistant & Engineer recruitment', icon: 'Wrench', sort: 5 },
  { name: 'PSU Recruitment', slug: 'psu', desc: 'BHEL, BEL, DRDO, ISRO, ONGC, NTPC, NHPC, IOCL & Maharatna PSUs', icon: 'Factory', sort: 6 },
  { name: 'Other Competitive Exams', slug: 'other', desc: 'UPSC, Banking, Teaching, Defence, Police & general competitive exams', icon: 'Compass', sort: 7 },
];

const EXAMS_BY_CAT: Array<{
  cat: string;
  name: string;
  slug: string;
  short: string;
  requiresBranch: boolean;
  branches?: string[];
  popular?: boolean;
  sort: number;
  desc?: string;
}> = [
  // SSC
  { cat: 'ssc', name: 'SSC JE', slug: 'ssc-je', short: 'SSC JE', requiresBranch: true, branches: ['CE', 'ME', 'EE'], popular: true, sort: 1, desc: 'Junior Engineer Paper 1 & Paper 2 (CE, ME, EE).' },
  { cat: 'ssc', name: 'SSC CGL', slug: 'ssc-cgl', short: 'CGL', requiresBranch: false, popular: true, sort: 2, desc: 'Combined Graduate Level Tier-I & Tier-II.' },
  { cat: 'ssc', name: 'SSC CHSL', slug: 'ssc-chsl', short: 'CHSL', requiresBranch: false, popular: true, sort: 3, desc: 'Combined Higher Secondary Level.' },
  { cat: 'ssc', name: 'SSC MTS', slug: 'ssc-mts', short: 'MTS', requiresBranch: false, sort: 4, desc: 'Multi Tasking Staff & Havaldar.' },
  { cat: 'ssc', name: 'SSC GD', slug: 'ssc-gd', short: 'GD', requiresBranch: false, sort: 5, desc: 'General Duty Constable.' },
  { cat: 'ssc', name: 'Other SSC Exams', slug: 'ssc-other', short: 'SSC Other', requiresBranch: false, sort: 6, desc: 'Selection Post, CPO, Stenographer & other SSC exams.' },

  // Railway
  { cat: 'railway', name: 'RRB JE', slug: 'rrb-je', short: 'RRB JE', requiresBranch: true, branches: ['CE', 'ME', 'EE', 'EC', 'CS'], popular: true, sort: 1, desc: 'Railway Junior Engineer CBT 1 & CBT 2.' },
  { cat: 'railway', name: 'RRB ALP', slug: 'rrb-alp', short: 'ALP', requiresBranch: false, popular: true, sort: 2, desc: 'Assistant Loco Pilot CBT 1 & CBT 2.' },
  { cat: 'railway', name: 'RRB Technician', slug: 'rrb-technician', short: 'Tech', requiresBranch: false, sort: 3, desc: 'Railway Technician Grade I & III.' },
  { cat: 'railway', name: 'RRB NTPC', slug: 'rrb-ntpc', short: 'NTPC', requiresBranch: false, popular: true, sort: 4, desc: 'Non-Technical Popular Categories.' },
  { cat: 'railway', name: 'RRB Group D', slug: 'rrb-group-d', short: 'Group D', requiresBranch: false, sort: 5, desc: 'Level 1 Track Maintainer & Technical Posts.' },
  { cat: 'railway', name: 'Other Railway Exams', slug: 'rrb-other', short: 'RRB Other', requiresBranch: false, sort: 6, desc: 'RPF SI, Constable, SSE & other Railway exams.' },

  // GATE
  { cat: 'gate', name: 'GATE', slug: 'gate', short: 'GATE', requiresBranch: true, branches: ['EC', 'EE', 'CS', 'CE', 'ME', 'IN'], popular: true, sort: 1, desc: 'Graduate Aptitude Test in Engineering (EC, EE, CS, CE, ME, IN).' },
  { cat: 'gate', name: 'Other GATE Papers', slug: 'gate-other', short: 'GATE Other', requiresBranch: false, sort: 2, desc: 'DA, CH, PI, XE, XL & additional GATE papers.' },

  // State Government Exams
  { cat: 'state-psc', name: 'UPPSC AE / JE', slug: 'uppsc-ae-je', short: 'UPPSC AE/JE', requiresBranch: true, branches: ['CE', 'ME', 'EE'], sort: 1 },
  { cat: 'state-psc', name: 'BPSC AE / JE', slug: 'bpsc-ae-je', short: 'BPSC AE/JE', requiresBranch: true, branches: ['CE', 'ME', 'EE'], sort: 2 },
  { cat: 'state-psc', name: 'RPSC AE / JE', slug: 'rpsc-ae-je', short: 'RPSC AE/JE', requiresBranch: true, branches: ['CE', 'ME', 'EE'], sort: 3 },
  { cat: 'state-psc', name: 'MPPSC AE / JE', slug: 'mppsc-ae-je', short: 'MPPSC AE/JE', requiresBranch: true, branches: ['CE', 'ME', 'EE'], sort: 4 },
  { cat: 'state-psc', name: 'State SSC / Technical Recruitment', slug: 'state-ssc-tech', short: 'State Tech', requiresBranch: true, branches: ['CE', 'ME', 'EE', 'EC', 'CS'], sort: 5 },
  { cat: 'state-psc', name: 'Other State-Level Exams', slug: 'state-other', short: 'State Other', requiresBranch: false, sort: 6 },

  // Engineering Government Exams
  { cat: 'engineering', name: 'State JE', slug: 'state-je', short: 'State JE', requiresBranch: true, branches: ['CE', 'ME', 'EE', 'EC'], sort: 1 },
  { cat: 'engineering', name: 'State AE', slug: 'state-ae', short: 'State AE', requiresBranch: true, branches: ['CE', 'ME', 'EE', 'EC'], sort: 2 },
  { cat: 'engineering', name: 'Engineering Services (ESE)', slug: 'ese', short: 'ESE', requiresBranch: true, branches: ['CE', 'ME', 'EE', 'EC'], popular: true, sort: 3 },
  { cat: 'engineering', name: 'Technical Assistant', slug: 'technical-assistant', short: 'Tech Asst', requiresBranch: true, branches: ['CE', 'ME', 'EE', 'EC', 'CS', 'IN'], sort: 4 },
  { cat: 'engineering', name: 'Junior Engineer', slug: 'junior-engineer', short: 'JE', requiresBranch: true, branches: ['CE', 'ME', 'EE'], sort: 5 },
  { cat: 'engineering', name: 'Assistant Engineer', slug: 'assistant-engineer', short: 'AE', requiresBranch: true, branches: ['CE', 'ME', 'EE'], sort: 6 },

  // PSU Recruitment
  { cat: 'psu', name: 'BHEL', slug: 'bhel', short: 'BHEL', requiresBranch: true, branches: ['ME', 'EE', 'CE', 'EC', 'CS'], sort: 1 },
  { cat: 'psu', name: 'BEL', slug: 'bel', short: 'BEL', requiresBranch: true, branches: ['EC', 'EE', 'CS', 'ME'], sort: 2 },
  { cat: 'psu', name: 'DRDO', slug: 'drdo', short: 'DRDO', requiresBranch: true, branches: ['EC', 'EE', 'CS', 'ME', 'CE', 'IN'], popular: true, sort: 3 },
  { cat: 'psu', name: 'ISRO', slug: 'isro', short: 'ISRO', requiresBranch: true, branches: ['EC', 'CS', 'ME', 'EE', 'CE'], popular: true, sort: 4 },
  { cat: 'psu', name: 'ONGC', slug: 'ongc', short: 'ONGC', requiresBranch: true, branches: ['ME', 'EE', 'CE', 'IN', 'EC'], sort: 5 },
  { cat: 'psu', name: 'NTPC', slug: 'psu-ntpc', short: 'NTPC PSU', requiresBranch: true, branches: ['EE', 'ME', 'EC', 'IN', 'CE'], sort: 6 },
  { cat: 'psu', name: 'NHPC', slug: 'nhpc', short: 'NHPC', requiresBranch: true, branches: ['CE', 'EE', 'ME'], sort: 7 },
  { cat: 'psu', name: 'IOCL', slug: 'iocl', short: 'IOCL', requiresBranch: true, branches: ['ME', 'EE', 'CE', 'IN', 'CS'], sort: 8 },
  { cat: 'psu', name: 'Other PSU Recruitment', slug: 'psu-other', short: 'PSU Other', requiresBranch: true, branches: ['CE', 'ME', 'EE', 'EC', 'CS', 'IN'], sort: 9 },

  // Other Competitive Exams
  { cat: 'other', name: 'UPSC CSE Prelims', slug: 'upsc-cse', short: 'UPSC', requiresBranch: false, popular: true, sort: 1 },
  { cat: 'other', name: 'IBPS PO', slug: 'ibps-po', short: 'IBPS PO', requiresBranch: false, sort: 2 },
  { cat: 'other', name: 'SBI Clerk', slug: 'sbi-clerk', short: 'SBI Clerk', requiresBranch: false, sort: 3 },
  { cat: 'other', name: 'CTET Paper I & II', slug: 'ctet', short: 'CTET', requiresBranch: false, sort: 4 },
  { cat: 'other', name: 'NDA & NA', slug: 'nda', short: 'NDA', requiresBranch: false, sort: 5 },
  { cat: 'other', name: 'UP Police Constable', slug: 'up-police', short: 'UPP', requiresBranch: false, sort: 6 },
];

export async function seedExamSelectionSystem(client: PoolClient) {
  // 1. Upsert all 7 categories cleanly
  const catId: Record<string, string> = {};
  for (const c of CATEGORIES) {
    const r = await client.query(
      `INSERT INTO exam_categories (name, slug, description, icon, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,true)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true
       RETURNING id`,
      [c.name, c.slug, c.desc, c.icon, c.sort],
    );
    catId[c.slug] = r.rows[0].id;
  }

  // Load branch IDs by code
  const branchRows = (await client.query(`SELECT id, code FROM exam_branches WHERE deleted_at IS NULL`)).rows;
  const branchId: Record<string, string> = {};
  for (const b of branchRows) branchId[b.code] = b.id;

  // 2. Upsert all exams & branch mappings
  const examId: Record<string, string> = {};
  for (const ex of EXAMS_BY_CAT) {
    const r = await client.query(
      `INSERT INTO exams (category_id, name, slug, short_name, description, requires_branch, is_popular, status, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8)
       ON CONFLICT (slug) DO UPDATE SET
         category_id = EXCLUDED.category_id,
         name = EXCLUDED.name,
         short_name = EXCLUDED.short_name,
         requires_branch = EXCLUDED.requires_branch,
         is_popular = COALESCE(exams.is_popular, EXCLUDED.is_popular),
         sort_order = EXCLUDED.sort_order
       RETURNING id`,
      [catId[ex.cat], ex.name, ex.slug, ex.short, ex.desc || `${ex.name} preparation with mock tests, notes & courses.`, ex.requiresBranch, Boolean(ex.popular), ex.sort],
    );
    examId[ex.slug] = r.rows[0].id;

    if (ex.branches?.length) {
      for (let i = 0; i < ex.branches.length; i++) {
        const bid = branchId[ex.branches[i]];
        if (!bid) continue;
        await client.query(
          `INSERT INTO exam_branch_map (exam_id, branch_id, sort_order, is_active) VALUES ($1,$2,$3,true) ON CONFLICT DO NOTHING`,
          [examId[ex.slug], bid, i + 1],
        );
      }
    }
  }

  // Deactivate empty legacy categories that have 0 active exams so Step 1 dropdown stays clean
  await client.query(`
    UPDATE exam_categories ec SET is_active = false
    WHERE ec.slug NOT IN ('ssc','railway','gate','state-psc','engineering','psu','other')
      AND NOT EXISTS (SELECT 1 FROM exams e WHERE e.category_id = ec.id AND e.status = 'active' AND e.deleted_at IS NULL)
  `);

  // 3. Backfill content_exam_mappings from existing courses, test_series, study_notes, books & lectures
  await client.query(`
    INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
    SELECT 'course', id, exam_id, branch_id FROM courses
    WHERE exam_id IS NOT NULL AND deleted_at IS NULL
    ON CONFLICT DO NOTHING;
  `);

  await client.query(`
    INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
    SELECT 'test_series', id, exam_id, branch_id FROM test_series
    WHERE exam_id IS NOT NULL AND deleted_at IS NULL
    ON CONFLICT DO NOTHING;
  `);

  await client.query(`
    INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
    SELECT 'study_note', id, exam_id, NULL FROM study_notes
    WHERE exam_id IS NOT NULL AND deleted_at IS NULL
    ON CONFLICT DO NOTHING;
  `);

  await client.query(`
    INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
    SELECT 'book', id, exam_id, NULL FROM books
    WHERE exam_id IS NOT NULL AND deleted_at IS NULL
    ON CONFLICT DO NOTHING;
  `);

  await client.query(`
    INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
    SELECT 'lecture', l.id, c.exam_id, c.branch_id
    FROM course_lectures l
    JOIN courses c ON c.id = l.course_id
    WHERE c.exam_id IS NOT NULL AND l.deleted_at IS NULL AND c.deleted_at IS NULL
    ON CONFLICT DO NOTHING;
  `);

  // Cross-map GATE EC Digital Electronics course / notes also to GATE EE (multi-exam mapping example from §5!)
  if (examId['gate'] && branchId['EE']) {
    const deCourse = await client.query(
      `SELECT id FROM courses WHERE title ILIKE '%GATE EC%' AND deleted_at IS NULL LIMIT 1`,
    );
    if (deCourse.rows.length) {
      await client.query(
        `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
         VALUES ('course', $1, $2, $3) ON CONFLICT DO NOTHING`,
        [deCourse.rows[0].id, examId['gate'], branchId['EE']],
      );
    }
    const deNotes = await client.query(
      `SELECT id FROM study_notes WHERE title ILIKE '%Boolean Algebra%' AND deleted_at IS NULL LIMIT 1`,
    );
    if (deNotes.rows.length) {
      await client.query(
        `INSERT INTO content_exam_mappings (content_type, content_id, exam_id, branch_id)
         VALUES ('study_note', $1, $2, $3) ON CONFLICT DO NOTHING`,
        [deNotes.rows[0].id, examId['gate'], branchId['EE']],
      );
    }
  }
}
