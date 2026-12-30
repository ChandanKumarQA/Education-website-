import { PoolClient } from 'pg';

interface SeedContext {
  adminId: string;
  teacherId: string;
  studentId: string;
}

const BRANCHES = [
  { code: 'CE', name: 'Civil Engineering', slug: 'civil', icon: 'HardHat', sort: 1, desc: 'Structures, Geotech, Fluid, Hydrology, Environment, Transportation & Surveying' },
  { code: 'ME', name: 'Mechanical Engineering', slug: 'mechanical', icon: 'Cog', sort: 2, desc: 'SOM, TOM, Machine Design, Thermodynamics, Heat Transfer & Manufacturing' },
  { code: 'EE', name: 'Electrical Engineering', slug: 'electrical', icon: 'Zap', sort: 3, desc: 'Networks, Machines, Power Systems, Power Electronics & Control Systems' },
  { code: 'EC', name: 'Electronics & Communication', slug: 'ec', icon: 'Cpu', sort: 4, desc: 'EDC, Analog, Digital, Signals, Control, Communications & EMT' },
  { code: 'CS', name: 'Computer Science & IT', slug: 'cs', icon: 'Code2', sort: 5, desc: 'DSA, Algorithms, TOC, Compiler, OS, DBMS, CN & COA' },
  { code: 'IN', name: 'Instrumentation Engineering', slug: 'instrumentation', icon: 'Gauge', sort: 6, desc: 'Measurements, Sensors, Process, Analytical, Industrial & Biomedical Instrumentation' },
];

const TECH_SUBJECTS: Array<{ name: string; code: string; branches: string[]; sort: number }> = [
  // Common / shared engineering subjects
  { name: 'Network Theory', code: 'ENG-NT', branches: ['EC', 'EE'], sort: 1 },
  { name: 'Analog Electronics', code: 'ENG-AE', branches: ['EC', 'IN', 'EE'], sort: 3 },
  { name: 'Digital Electronics', code: 'ENG-DE', branches: ['EC', 'IN', 'EE'], sort: 4 },
  { name: 'Signals and Systems', code: 'ENG-SS', branches: ['EC', 'IN', 'EE'], sort: 5 },
  { name: 'Control Systems', code: 'ENG-CS', branches: ['EC', 'IN', 'EE'], sort: 6 },
  { name: 'Engineering Mechanics', code: 'ENG-EM', branches: ['CE', 'ME'], sort: 1 },
  { name: 'Strength of Materials', code: 'ENG-SOM', branches: ['CE', 'ME'], sort: 2 },
  { name: 'Fluid Mechanics', code: 'ENG-FM', branches: ['CE', 'ME'], sort: 8 },
  { name: 'Engineering Mathematics', code: 'ENG-MATH', branches: ['EC', 'IN', 'CS', 'CE', 'ME', 'EE'], sort: 90 },

  // EC
  { name: 'Electronic Devices', code: 'EC-EDC', branches: ['EC'], sort: 2 },
  { name: 'Communication Systems', code: 'EC-COMM', branches: ['EC'], sort: 7 },
  { name: 'Electromagnetic Theory', code: 'EC-EMT', branches: ['EC'], sort: 8 },
  { name: 'Microprocessors and Microcontrollers', code: 'EC-MPMC', branches: ['EC'], sort: 9 },
  { name: 'Measurements and Instrumentation', code: 'EC-MI', branches: ['EC'], sort: 10 },

  // IN
  { name: 'Electrical and Electronic Measurements', code: 'IN-EEM', branches: ['IN'], sort: 1 },
  { name: 'Sensors and Transducers', code: 'IN-ST', branches: ['IN'], sort: 2 },
  { name: 'Process Control', code: 'IN-PC', branches: ['IN'], sort: 7 },
  { name: 'Analytical Instrumentation', code: 'IN-AI', branches: ['IN'], sort: 8 },
  { name: 'Industrial Instrumentation', code: 'IN-II', branches: ['IN'], sort: 9 },
  { name: 'Biomedical Instrumentation', code: 'IN-BMI', branches: ['IN'], sort: 10 },

  // CS
  { name: 'Programming and Data Structures', code: 'CS-PDS', branches: ['CS'], sort: 1 },
  { name: 'Algorithms', code: 'CS-ALGO', branches: ['CS'], sort: 2 },
  { name: 'Theory of Computation', code: 'CS-TOC', branches: ['CS'], sort: 3 },
  { name: 'Compiler Design', code: 'CS-CD', branches: ['CS'], sort: 4 },
  { name: 'Operating Systems', code: 'CS-OS', branches: ['CS'], sort: 5 },
  { name: 'DBMS', code: 'CS-DBMS', branches: ['CS'], sort: 6 },
  { name: 'Computer Networks', code: 'CS-CN', branches: ['CS'], sort: 7 },
  { name: 'Computer Organization and Architecture', code: 'CS-COA', branches: ['CS'], sort: 8 },
  { name: 'Digital Logic', code: 'CS-DL', branches: ['CS'], sort: 9 },
  { name: 'Discrete Mathematics', code: 'CS-DM', branches: ['CS'], sort: 10 },

  // CE
  { name: 'Structural Analysis', code: 'CE-SA', branches: ['CE'], sort: 3 },
  { name: 'RCC', code: 'CE-RCC', branches: ['CE'], sort: 4 },
  { name: 'Steel Structures', code: 'CE-STEEL', branches: ['CE'], sort: 5 },
  { name: 'Geotechnical Engineering', code: 'CE-GEO', branches: ['CE'], sort: 6 },
  { name: 'Soil Mechanics', code: 'CE-SOIL', branches: ['CE'], sort: 7 },
  { name: 'Hydrology', code: 'CE-HYDRO', branches: ['CE'], sort: 9 },
  { name: 'Environmental Engineering', code: 'CE-ENV', branches: ['CE'], sort: 10 },
  { name: 'Transportation Engineering', code: 'CE-TRANS', branches: ['CE'], sort: 11 },
  { name: 'Surveying', code: 'CE-SURV', branches: ['CE'], sort: 12 },
  { name: 'Building Materials and Construction', code: 'CE-BMC', branches: ['CE'], sort: 13 },

  // ME
  { name: 'Theory of Machines', code: 'ME-TOM', branches: ['ME'], sort: 3 },
  { name: 'Machine Design', code: 'ME-MD', branches: ['ME'], sort: 4 },
  { name: 'Thermodynamics', code: 'ME-THERMO', branches: ['ME'], sort: 5 },
  { name: 'Heat Transfer', code: 'ME-HT', branches: ['ME'], sort: 7 },
  { name: 'Manufacturing Engineering', code: 'ME-MFG', branches: ['ME'], sort: 8 },
  { name: 'Industrial Engineering', code: 'ME-IE', branches: ['ME'], sort: 9 },
  { name: 'Engineering Materials', code: 'ME-MAT', branches: ['ME'], sort: 10 },
  { name: 'Refrigeration and Air Conditioning', code: 'ME-RAC', branches: ['ME'], sort: 11 },
  { name: 'IC Engines', code: 'ME-ICE', branches: ['ME'], sort: 12 },

  // EE
  { name: 'Electrical Machines', code: 'EE-EM', branches: ['EE'], sort: 2 },
  { name: 'Power Systems', code: 'EE-PS', branches: ['EE'], sort: 3 },
  { name: 'Power Electronics', code: 'EE-PE', branches: ['EE'], sort: 4 },
  { name: 'Electrical Measurements', code: 'EE-MEAS', branches: ['EE'], sort: 6 },
  { name: 'Electromagnetic Fields', code: 'EE-EMF', branches: ['EE'], sort: 10 },
];

const NON_TECH_SUBJECTS: Array<{ name: string; code: string; type: 'non_technical' | 'common'; sort: number }> = [
  { name: 'General Aptitude', code: 'NT-GA-GATE', type: 'common', sort: 1 },
  { name: 'Quantitative Aptitude', code: 'QUANT', type: 'non_technical', sort: 2 },
  { name: 'General Mathematics', code: 'NT-GMATH', type: 'non_technical', sort: 3 },
  { name: 'Reasoning', code: 'NT-REAS-S', type: 'non_technical', sort: 4 },
  { name: 'General Intelligence & Reasoning', code: 'REAS', type: 'non_technical', sort: 5 },
  { name: 'General Awareness', code: 'GK', type: 'non_technical', sort: 6 },
  { name: 'Current Affairs', code: 'NT-CA', type: 'non_technical', sort: 7 },
  { name: 'General Science', code: 'NT-GSCI', type: 'non_technical', sort: 8 },
  { name: 'English Language', code: 'ENG', type: 'non_technical', sort: 9 },
  { name: 'Basic Computer Knowledge', code: 'NT-COMP', type: 'non_technical', sort: 10 },
  { name: 'Static GK', code: 'NT-SGK', type: 'non_technical', sort: 11 },
  { name: 'Environment and Pollution Control', code: 'NT-ENV', type: 'common', sort: 12 },
];

const CHAPTER_SEEDS: Array<{ subjectCode: string; chapter: string; topics: string[] }> = [
  { subjectCode: 'ENG-DE', chapter: 'Boolean Algebra', topics: ['Logic Gates', 'Boolean Laws & Simplification', 'Karnaugh Maps (K-Map)'] },
  { subjectCode: 'ENG-DE', chapter: 'Combinational Circuits', topics: ['Multiplexers & Demultiplexers', 'Adders & Subtractors'] },
  { subjectCode: 'ENG-NT', chapter: 'Network Theorems', topics: ['Thevenin & Norton Theorem', 'Superposition & Maximum Power Transfer'] },
  { subjectCode: 'ENG-SOM', chapter: 'Stress, Strain & Torsion', topics: ['Axial Stress & Strain', 'Shear Force & Bending Moment'] },
  { subjectCode: 'CS-PDS', chapter: 'Trees, Heaps & Graphs', topics: ['Binary Search Trees', 'Graph Traversal (BFS/DFS)'] },
  { subjectCode: 'EE-EM', chapter: 'Transformers', topics: ['Equivalent Circuit & Phasor Diagram', 'Efficiency & Voltage Regulation'] },
  { subjectCode: 'ME-THERMO', chapter: 'Laws of Thermodynamics', topics: ['First Law & Control Volume', 'Second Law & Entropy'] },
  { subjectCode: 'IN-ST', chapter: 'Resistive & Capacitive Transducers', topics: ['Strain Gauges & LVDT', 'Thermistors & RTDs'] },
  { subjectCode: 'CE-RCC', chapter: 'Limit State Design of Beams', topics: ['Singly Reinforced Beams', 'Shear & Bond Design'] },
];

async function ensureSubject(client: PoolClient, name: string, code: string, subjectType: string, sort: number): Promise<string> {
  const r = await client.query(
    `INSERT INTO exam_subjects (name, code, subject_type, sort_order, is_active)
     VALUES ($1,$2,$3,$4,true)
     ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, subject_type = EXCLUDED.subject_type, sort_order = EXCLUDED.sort_order
     RETURNING id`,
    [name, code, subjectType, sort],
  );
  return r.rows[0].id;
}

async function ensureChapter(client: PoolClient, subjectId: string, name: string, sortOrder: number): Promise<string> {
  const ex = await client.query(
    `SELECT id FROM topic_nodes WHERE subject_id = $1 AND parent_id IS NULL AND name = $2 AND deleted_at IS NULL`,
    [subjectId, name],
  );
  if (ex.rows.length) return ex.rows[0].id;
  const r = await client.query(
    `INSERT INTO topic_nodes (subject_id, parent_id, name, node_type, sort_order) VALUES ($1,NULL,$2,'chapter',$3) RETURNING id`,
    [subjectId, name, sortOrder],
  );
  return r.rows[0].id;
}

async function ensureTopic(client: PoolClient, subjectId: string, chapterId: string, name: string, sortOrder: number): Promise<string> {
  const ex = await client.query(
    `SELECT id FROM topic_nodes WHERE subject_id = $1 AND parent_id = $2 AND name = $3 AND deleted_at IS NULL`,
    [subjectId, chapterId, name],
  );
  if (ex.rows.length) return ex.rows[0].id;
  const r = await client.query(
    `INSERT INTO topic_nodes (subject_id, parent_id, name, node_type, sort_order) VALUES ($1,$2,$3,'topic',$4) RETURNING id`,
    [subjectId, chapterId, name, sortOrder],
  );
  return r.rows[0].id;
}

async function ensureSyllabus(
  client: PoolClient,
  examId: string,
  branchId: string | null,
  subjectId: string,
  categoryType: string,
  stageLabel: string | null,
  sortOrder: number,
) {
  await client.query(
    `INSERT INTO syllabus_mappings (exam_id, branch_id, subject_id, category_type, stage_label, sort_order, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,true)
     ON CONFLICT DO NOTHING`,
    [examId, branchId, subjectId, categoryType, stageLabel, sortOrder],
  );
}

export async function seedEngineeringPlatform(client: PoolClient, ctx: SeedContext) {
  // 1. Engineering Exam Category
  const catRes = await client.query(
    `INSERT INTO exam_categories (name, slug, description, icon, sort_order, is_active)
     VALUES ('Engineering Exams', 'engineering', 'SSC JE, GATE, RRB JE, State JE, AE & PSU Technical Exam Preparation', 'Cpu', 1, true)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description
     RETURNING id`,
  );
  const engCatId = catRes.rows[0].id;

  // 2. Branches
  const branchId: Record<string, string> = {};
  for (const b of BRANCHES) {
    const r = await client.query(
      `INSERT INTO exam_branches (code, name, slug, description, icon, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,true)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description
       RETURNING id`,
      [b.code, b.name, b.slug, b.desc, b.icon, b.sort],
    );
    branchId[b.code] = r.rows[0].id;
  }

  // 3. Engineering Exams (SSC JE, GATE, RRB JE)
  const engExams = [
    {
      slug: 'ssc-je',
      name: 'SSC JE (Junior Engineer)',
      short: 'SSC JE',
      desc: 'Paper 1 & Paper 2 preparation for Civil (CE), Mechanical (ME) and Electrical (EE) branches.',
      branches: ['CE', 'ME', 'EE'],
      pattern: { stages: ['Paper 1', 'Paper 2'], questionTypes: ['single_mcq'] },
      sort: 1,
    },
    {
      slug: 'gate',
      name: 'GATE (Graduate Aptitude Test in Engineering)',
      short: 'GATE',
      desc: 'Complete GATE syllabus with MCQ, MSQ & NAT tests for EC, EE, CS, CE, ME and IN branches.',
      branches: ['EC', 'EE', 'CS', 'CE', 'ME', 'IN'],
      pattern: { stages: ['General Aptitude', 'Engineering Mathematics', 'Technical'], questionTypes: ['single_mcq', 'multiple_correct', 'numerical'] },
      sort: 2,
    },
    {
      slug: 'rrb-je',
      name: 'RRB JE (Railway Junior Engineer)',
      short: 'RRB JE',
      desc: 'CBT 1 & CBT 2 preparation for CE, ME, EE, EC and CS/IT branches with technical & non-technical modules.',
      branches: ['CE', 'ME', 'EE', 'EC', 'CS'],
      pattern: { stages: ['CBT 1', 'CBT 2'], questionTypes: ['single_mcq'] },
      sort: 3,
    },
  ];

  const examId: Record<string, string> = {};
  for (const ex of engExams) {
    const r = await client.query(
      `INSERT INTO exams (category_id, name, slug, short_name, description, pattern, is_popular, is_upcoming, status, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,true,true,'active',$7)
       ON CONFLICT (slug) DO UPDATE SET
         category_id = EXCLUDED.category_id,
         name = EXCLUDED.name,
         short_name = EXCLUDED.short_name,
         description = EXCLUDED.description,
         pattern = EXCLUDED.pattern,
         is_popular = true
       RETURNING id`,
      [engCatId, ex.name, ex.slug, ex.short, ex.desc, JSON.stringify(ex.pattern), ex.sort],
    );
    examId[ex.slug] = r.rows[0].id;

    for (let i = 0; i < ex.branches.length; i++) {
      await client.query(
        `INSERT INTO exam_branch_map (exam_id, branch_id, sort_order, is_active)
         VALUES ($1,$2,$3,true) ON CONFLICT DO NOTHING`,
        [examId[ex.slug], branchId[ex.branches[i]], i + 1],
      );
    }
  }

  // 4. Subjects (all requested technical + non-technical)
  const subjId: Record<string, string> = {};
  for (const s of TECH_SUBJECTS) {
    subjId[s.code] = await ensureSubject(client, s.name, s.code, 'technical', s.sort);
  }
  for (const s of NON_TECH_SUBJECTS) {
    subjId[s.code] = await ensureSubject(client, s.name, s.code, s.type, s.sort);
  }

  // 5. Dynamic Syllabus Mappings (so UI shows ONLY relevant subjects per Exam + Branch!)
  // SSC JE: Paper 1 non-tech + branch-specific technical (Paper 1 & 2)
  for (const [code, stage] of [
    ['REAS', 'Paper 1'],
    ['GK', 'Paper 1'],
    ['NT-CA', 'Paper 1'],
    ['NT-GSCI', 'Paper 1'],
  ] as const) {
    await ensureSyllabus(client, examId['ssc-je'], null, subjId[code], 'non_technical', stage, 1);
  }
  for (const b of ['CE', 'ME', 'EE']) {
    for (const s of TECH_SUBJECTS.filter((x) => x.branches.includes(b) && x.code !== 'ENG-MATH')) {
      await ensureSyllabus(client, examId['ssc-je'], branchId[b], subjId[s.code], 'technical', 'Paper 1 & Paper 2', s.sort);
    }
  }

  // GATE: Common General Aptitude + Engineering Mathematics + Branch Technical subjects
  await ensureSyllabus(client, examId['gate'], null, subjId['NT-GA-GATE'], 'common', 'General Aptitude', 1);
  await ensureSyllabus(client, examId['gate'], null, subjId['ENG-MATH'], 'common', 'Engineering Mathematics', 2);
  for (const b of ['EC', 'EE', 'CS', 'CE', 'ME', 'IN']) {
    for (const s of TECH_SUBJECTS.filter((x) => x.branches.includes(b) && x.code !== 'ENG-MATH')) {
      await ensureSyllabus(client, examId['gate'], branchId[b], subjId[s.code], 'technical', 'Technical', s.sort);
    }
  }

  // RRB JE: CBT 1 non-tech + CBT 2 common (Computers, Environment, GA) + Branch Technical
  for (const [code, stage, cat] of [
    ['NT-GMATH', 'CBT 1', 'non_technical'],
    ['REAS', 'CBT 1', 'non_technical'],
    ['GK', 'CBT 1', 'non_technical'],
    ['NT-GSCI', 'CBT 1', 'non_technical'],
    ['NT-CA', 'CBT 1', 'non_technical'],
    ['NT-COMP', 'CBT 2', 'common'],
    ['NT-ENV', 'CBT 2', 'common'],
  ] as const) {
    await ensureSyllabus(client, examId['rrb-je'], null, subjId[code], cat, stage, 1);
  }
  for (const b of ['CE', 'ME', 'EE', 'EC', 'CS']) {
    for (const s of TECH_SUBJECTS.filter((x) => x.branches.includes(b) && x.code !== 'ENG-MATH')) {
      await ensureSyllabus(client, examId['rrb-je'], branchId[b], subjId[s.code], 'technical', 'CBT 2 Technical', s.sort);
    }
  }

  // 6. Chapters & Topics hierarchy
  const chapterMap: Record<string, string> = {};
  const topicMap: Record<string, string> = {};
  for (let idx = 0; idx < CHAPTER_SEEDS.length; idx++) {
    const cs = CHAPTER_SEEDS[idx];
    const chId = await ensureChapter(client, subjId[cs.subjectCode], cs.chapter, idx + 1);
    chapterMap[`${cs.subjectCode}:${cs.chapter}`] = chId;
    for (let t = 0; t < cs.topics.length; t++) {
      topicMap[`${cs.subjectCode}:${cs.topics[t]}`] = await ensureTopic(client, subjId[cs.subjectCode], chId, cs.topics[t], t + 1);
    }
  }

  // 7. Sample Engineering Courses (Exam -> Branch -> Subject -> Chapter -> Topic -> Lecture -> Notes -> Practice)
  const sampleCourses = [
    {
      title: 'GATE EC Complete Mastery Course (2026)',
      desc: 'Full GATE Electronics & Communication syllabus including Digital Electronics, Networks, EDC, Analog, Signals, Control & Communication with PYQs.',
      examSlug: 'gate',
      branchCode: 'EC',
      subjectCode: 'ENG-DE',
      type: 'full',
      stage: 'Technical',
      orig: 1499900,
      price: 499900,
      popular: true,
      sections: [
        {
          title: 'Digital Electronics — Boolean Algebra',
          subjectCode: 'ENG-DE',
          chapterKey: 'ENG-DE:Boolean Algebra',
          lectures: [
            { title: 'Logic Gates & Universal Gates (Free Demo)', access: 'free', dur: 1840, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4' },
            { title: 'Boolean Laws & De Morgan Simplification', access: 'premium', dur: 2420, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4' },
            { title: 'K-Map Minimization & Don’t Care Terms', access: 'premium', dur: 2650, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4' },
          ],
        },
        {
          title: 'Combinational Circuits',
          subjectCode: 'ENG-DE',
          chapterKey: 'ENG-DE:Combinational Circuits',
          lectures: [
            { title: 'Multiplexers, Demultiplexers & Shannon Expansion', access: 'premium', dur: 2100, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4' },
          ],
        },
      ],
    },
    {
      title: 'SSC JE Civil Engineering (Paper 1 + Paper 2)',
      desc: 'Complete CE technical subjects (SOM, RCC, Steel, Soil, Fluid, Surveying, BMC) + Reasoning & General Awareness.',
      examSlug: 'ssc-je',
      branchCode: 'CE',
      subjectCode: 'ENG-SOM',
      type: 'full',
      stage: 'Paper 1 & Paper 2',
      orig: 999900,
      price: 299900,
      popular: true,
      sections: [
        {
          title: 'Strength of Materials — Stress & Strain',
          subjectCode: 'ENG-SOM',
          chapterKey: 'ENG-SOM:Stress, Strain & Torsion',
          lectures: [
            { title: 'Axial Stress, Hooke’s Law & Factor of Safety (Free Demo)', access: 'free', dur: 1960, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4' },
            { title: 'Shear Force & Bending Moment Diagrams', access: 'premium', dur: 2780, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4' },
          ],
        },
      ],
    },
    {
      title: 'RRB JE CBT 1 + CBT 2 Complete Electrical Batch',
      desc: 'Covers Mathematics, Reasoning, General Science, Computers, Environment & full EE technical ability.',
      examSlug: 'rrb-je',
      branchCode: 'EE',
      subjectCode: 'EE-EM',
      type: 'full',
      stage: 'CBT 1 & CBT 2',
      orig: 899900,
      price: 249900,
      popular: true,
      sections: [
        {
          title: 'Electrical Machines — Transformers',
          subjectCode: 'EE-EM',
          chapterKey: 'EE-EM:Transformers',
          lectures: [
            { title: 'Transformer Equivalent Circuit & Losses (Free Demo)', access: 'free', dur: 1620, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4' },
          ],
        },
      ],
    },
    {
      title: 'GATE CS — Programming, DSA & Algorithms',
      desc: 'Focused GATE CS/IT subject course covering C Programming, Trees, Graphs, DP & Greedy Algorithms.',
      examSlug: 'gate',
      branchCode: 'CS',
      subjectCode: 'CS-PDS',
      type: 'subject',
      stage: 'Technical',
      orig: 499900,
      price: 149900,
      popular: true,
      sections: [
        {
          title: 'Trees, Heaps & Graphs',
          subjectCode: 'CS-PDS',
          chapterKey: 'CS-PDS:Trees, Heaps & Graphs',
          lectures: [
            { title: 'Binary Search Trees & Traversals (Free Demo)', access: 'free', dur: 1500, pdf: null, url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4' },
          ],
        },
      ],
    },
  ];

  const courseIds: Record<string, string> = {};
  for (const c of sampleCourses) {
    const existing = await client.query(`SELECT id FROM courses WHERE title = $1 AND deleted_at IS NULL`, [c.title]);
    let cid = existing.rows[0]?.id;
    if (!cid) {
      const totalLectures = c.sections.reduce((acc, s) => acc + s.lectures.length, 0);
      const totalDur = c.sections.reduce((acc, s) => acc + s.lectures.reduce((a, l) => a + l.dur, 0), 0);
      const cr = await client.query(
        `INSERT INTO courses
         (title, description, exam_id, branch_id, subject_id, teacher_id, course_type, stage_label,
          original_price_paise, price_paise, total_lectures, total_duration_sec, access_type, status, is_published, is_popular, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'paid','published',true,$13,$14)
         RETURNING id`,
        [c.title, c.desc, examId[c.examSlug], branchId[c.branchCode], subjId[c.subjectCode], ctx.teacherId, c.type, c.stage, c.orig, c.price, totalLectures, totalDur, c.popular, ctx.adminId],
      );
      cid = cr.rows[0].id;

      for (let si = 0; si < c.sections.length; si++) {
        const sec = c.sections[si];
        const sr = await client.query(
          `INSERT INTO course_sections (course_id, subject_id, chapter_id, title, sort_order)
           VALUES ($1,$2,$3,$4,$5) RETURNING id`,
          [cid, subjId[sec.subjectCode], chapterMap[sec.chapterKey] || null, sec.title, si + 1],
        );
        const secId = sr.rows[0].id;
        for (let li = 0; li < sec.lectures.length; li++) {
          const lec = sec.lectures[li];
          const vr = await client.query(
            `INSERT INTO video_assets
             (title, source_type, provider, external_url, duration_sec, upload_progress, processing_progress, status, created_by)
             VALUES ($1,'external','external',$2,$3,100,100,'ready',$4) RETURNING id`,
            [lec.title, lec.url, lec.dur, ctx.adminId],
          );
          await client.query(
            `INSERT INTO course_lectures
             (course_id, section_id, video_asset_id, teacher_id, chapter_id, title, sort_order, access_type, allow_download, status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true,'published')`,
            [cid, secId, vr.rows[0].id, ctx.teacherId, chapterMap[sec.chapterKey] || null, lec.title, li + 1, lec.access],
          );
        }
      }

      // Add 1 verified sample student review
      await client.query(
        `INSERT INTO course_reviews (course_id, user_id, rating, review)
         VALUES ($1,$2,5,'Very structured chapter-wise explanations and GATE-level NAT practice questions.')
         ON CONFLICT DO NOTHING`,
        [cid, ctx.studentId],
      );
      await client.query(
        `UPDATE courses SET rating_avg = 5.0, rating_count = 1 WHERE id = $1`,
        [cid],
      );
    }
    courseIds[c.title] = cid;
  }

  // 8. Test Series for SSC JE, GATE (all 6 branches), RRB JE (all 5 branches)
  const tsConfigs = [
    // SSC JE
    { slug: 'ssc-je-civil-ts', title: 'SSC JE Civil Test Series', exam: 'ssc-je', branch: 'CE', type: 'full_mock', stage: 'Paper 1 & Paper 2', access: 'FREE', orig: 79900, disc: 0 },
    { slug: 'ssc-je-mechanical-ts', title: 'SSC JE Mechanical Test Series', exam: 'ssc-je', branch: 'ME', type: 'full_mock', stage: 'Paper 1 & Paper 2', access: 'PAID', orig: 79900, disc: 39900 },
    { slug: 'ssc-je-electrical-ts', title: 'SSC JE Electrical Test Series', exam: 'ssc-je', branch: 'EE', type: 'full_mock', stage: 'Paper 1 & Paper 2', access: 'PAID', orig: 79900, disc: 39900 },
    // GATE
    { slug: 'gate-ec-ts', title: 'GATE EC Test Series (MCQ + MSQ + NAT)', exam: 'gate', branch: 'EC', type: 'full_mock', stage: 'Full Length', access: 'FREE', orig: 149900, disc: 0 },
    { slug: 'gate-in-ts', title: 'GATE IN Test Series', exam: 'gate', branch: 'IN', type: 'full_mock', stage: 'Full Length', access: 'PAID', orig: 149900, disc: 69900 },
    { slug: 'gate-cs-ts', title: 'GATE CS Test Series', exam: 'gate', branch: 'CS', type: 'full_mock', stage: 'Full Length', access: 'PAID', orig: 149900, disc: 69900 },
    { slug: 'gate-ce-ts', title: 'GATE CE Test Series', exam: 'gate', branch: 'CE', type: 'full_mock', stage: 'Full Length', access: 'PAID', orig: 149900, disc: 69900 },
    { slug: 'gate-me-ts', title: 'GATE ME Test Series', exam: 'gate', branch: 'ME', type: 'full_mock', stage: 'Full Length', access: 'PAID', orig: 149900, disc: 69900 },
    { slug: 'gate-ee-ts', title: 'GATE EE Test Series', exam: 'gate', branch: 'EE', type: 'full_mock', stage: 'Full Length', access: 'PAID', orig: 149900, disc: 69900 },
    // RRB JE
    { slug: 'rrb-je-civil-ts', title: 'RRB JE Civil Test Series', exam: 'rrb-je', branch: 'CE', type: 'cbt1', stage: 'CBT 1 & CBT 2', access: 'FREE', orig: 69900, disc: 0 },
    { slug: 'rrb-je-mechanical-ts', title: 'RRB JE Mechanical Test Series', exam: 'rrb-je', branch: 'ME', type: 'cbt1', stage: 'CBT 1 & CBT 2', access: 'PAID', orig: 69900, disc: 29900 },
    { slug: 'rrb-je-electrical-ts', title: 'RRB JE Electrical Test Series', exam: 'rrb-je', branch: 'EE', type: 'cbt2', stage: 'CBT 1 & CBT 2', access: 'PAID', orig: 69900, disc: 29900 },
    { slug: 'rrb-je-ec-ts', title: 'RRB JE Electronics Test Series', exam: 'rrb-je', branch: 'EC', type: 'cbt2', stage: 'CBT 1 & CBT 2', access: 'PAID', orig: 69900, disc: 29900 },
    { slug: 'rrb-je-cs-ts', title: 'RRB JE CS / IT Test Series', exam: 'rrb-je', branch: 'CS', type: 'cbt2', stage: 'CBT 1 & CBT 2', access: 'PAID', orig: 69900, disc: 29900 },
  ];

  const seriesIds: Record<string, string> = {};
  for (const ts of tsConfigs) {
    const r = await client.query(
      `INSERT INTO test_series
       (slug, title, description, exam_id, branch_id, series_type, stage_label, category, access_type,
        original_price_paise, discount_price_paise, is_published, is_featured, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,true,'published',$12)
       ON CONFLICT (slug) DO UPDATE SET exam_id = EXCLUDED.exam_id, branch_id = EXCLUDED.branch_id, stage_label = EXCLUDED.stage_label
       RETURNING id`,
      [
        ts.slug,
        ts.title,
        `Calibrated ${ts.title} with detailed solutions, subject-wise analytics & rank estimation.`,
        examId[ts.exam],
        branchId[ts.branch],
        ts.type,
        ts.stage,
        ts.access === 'FREE' ? 'free' : 'paid',
        ts.access,
        ts.orig,
        ts.disc,
        ctx.teacherId,
      ],
    );
    seriesIds[ts.slug] = r.rows[0].id;
  }

  // Seed a live GATE EC Mock Test demonstrating MCQ + MSQ + NAT with sections & subject breakdown!
  const gateTestCheck = await client.query(
    `SELECT id FROM tests WHERE series_id = $1 AND title = 'GATE EC Free Diagnostic Test (MCQ + MSQ + NAT)'`,
    [seriesIds['gate-ec-ts']],
  );
  if (!gateTestCheck.rows.length) {
    const tr = await client.query(
      `INSERT INTO tests
       (series_id, exam_id, branch_id, subject_id, title, duration_min, marks_per_question, negative_marks,
        access_type, test_type, paper_stage, is_published, status, shuffle_questions, shuffle_options, instructions)
       VALUES ($1,$2,$3,$4,'GATE EC Free Diagnostic Test (MCQ + MSQ + NAT)',30,2,0.66,'free','full_mock','Full Length',true,'published',false,false,
               'Contains MCQ (+2/-0.66), MSQ (Multiple Select, no negative marking) and NAT (Numerical Answer Type, tolerance ±0.05).')
       RETURNING id`,
      [seriesIds['gate-ec-ts'], examId['gate'], branchId['EC'], subjId['ENG-DE']],
    );
    const tid = tr.rows[0].id;

    const secDE = (
      await client.query(`INSERT INTO test_sections (test_id, name, duration_sec, sort_order) VALUES ($1,'Digital Electronics',900,1) RETURNING id`, [tid])
    ).rows[0].id;
    const secNT = (
      await client.query(`INSERT INTO test_sections (test_id, name, duration_sec, sort_order) VALUES ($1,'Network Theory',900,2) RETURNING id`, [tid])
    ).rows[0].id;

    // 1. MCQ
    const q1 = (
      await client.query(
        `INSERT INTO questions (test_id, section_id, exam_subject_id, topic_node_id, question_type, marks, negative_marks, body, explanation, sort_order, created_by)
         VALUES ($1,$2,$3,$4,'single_mcq',1,0.33,'Which of the following is a universal logic gate?','NAND and NOR are universal gates because any Boolean function can be implemented using only NAND or only NOR gates.',1,$5)
         RETURNING id`,
        [tid, secDE, subjId['ENG-DE'], chapterMap['ENG-DE:Boolean Algebra'], ctx.teacherId],
      )
    ).rows[0].id;
    for (const [b, c] of [['AND', false], ['OR', false], ['NAND', true], ['XOR', false]] as const) {
      await client.query(`INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`, [q1, b, c]);
    }

    // 2. MSQ (Multiple Select)
    const q2 = (
      await client.query(
        `INSERT INTO questions (test_id, section_id, exam_subject_id, topic_node_id, question_type, marks, negative_marks, partial_credit, body, explanation, sort_order, created_by)
         VALUES ($1,$2,$3,$4,'multiple_correct',2,0,false,'[MSQ] Select ALL statements that are TRUE for Boolean Algebra:','By De Morgan’s laws: (A·B)'' = A''+B'' and A + A''B = A + B. NAND is universal; XOR is not.',2,$5)
         RETURNING id`,
        [tid, secDE, subjId['ENG-DE'], chapterMap['ENG-DE:Boolean Algebra'], ctx.teacherId],
      )
    ).rows[0].id;
    for (const [b, c] of [
      ['(A · B)′ = A′ + B′', true],
      ['A + A′B = A + B', true],
      ['XOR is a universal gate', false],
      ['NOR gate is a universal gate', true],
    ] as const) {
      await client.query(`INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`, [q2, b, c]);
    }

    // 3. NAT (Numerical Answer Type)
    await client.query(
      `INSERT INTO questions (test_id, section_id, exam_subject_id, topic_node_id, question_type, marks, negative_marks, numerical_answer, numerical_tolerance, body, explanation, sort_order, created_by)
       VALUES ($1,$2,$3,$4,'numerical',2,0,3.0,0.05,'[NAT] A 12 V DC source has an internal resistance of 2 Ω. It drives a load resistor RL = 2 Ω. What is the load current in Amperes (enter numeric value)?','Total R = 2 + 2 = 4 Ω. I = V / R = 12 / 4 = 3 A.',3,$5)`,
      [tid, secNT, subjId['ENG-NT'], chapterMap['ENG-NT:Network Theorems'], ctx.teacherId],
    );

    // 4. NAT 2
    await client.query(
      `INSERT INTO questions (test_id, section_id, exam_subject_id, topic_node_id, question_type, marks, negative_marks, numerical_answer, numerical_tolerance, body, explanation, sort_order, created_by)
       VALUES ($1,$2,$3,$4,'numerical',2,0,18.0,0.1,'[NAT] Using Maximum Power Transfer Theorem, what is the maximum power (in Watts) delivered by a 12 V Thevenin source with Rth = 2 Ω to a matched load RL = 2 Ω?','Pmax = Vth² / (4 · Rth) = 144 / 8 = 18 W.',4,$5)`,
      [tid, secNT, subjId['ENG-NT'], chapterMap['ENG-NT:Network Theorems'], ctx.teacherId],
    );
  }

  // Seed SSC JE Civil Free Paper 1 starter mock
  const sscJeCheck = await client.query(
    `SELECT id FROM tests WHERE series_id = $1 AND title = 'SSC JE Civil Paper 1 Free Mock'`,
    [seriesIds['ssc-je-civil-ts']],
  );
  if (!sscJeCheck.rows.length) {
    const tr = await client.query(
      `INSERT INTO tests
       (series_id, exam_id, branch_id, title, duration_min, marks_per_question, negative_marks,
        access_type, test_type, paper_stage, is_published, status, instructions)
       VALUES ($1,$2,$3,'SSC JE Civil Paper 1 Free Mock',20,1,0.25,'free','full_mock','Paper 1',true,'published',
               '+1 mark for each correct answer, -0.25 negative marking per wrong MCQ.')
       RETURNING id`,
      [seriesIds['ssc-je-civil-ts'], examId['ssc-je'], branchId['CE']],
    );
    const tid = tr.rows[0].id;
    const q = (
      await client.query(
        `INSERT INTO questions (test_id, exam_subject_id, question_type, marks, negative_marks, body, explanation, sort_order, created_by)
         VALUES ($1,$2,'single_mcq',1,0.25,'For a simply supported beam of span L carrying a central point load W, the maximum bending moment is:','Maximum bending moment occurs at the center and equals WL/4.',1,$3)
         RETURNING id`,
        [tid, subjId['ENG-SOM'], ctx.teacherId],
      )
    ).rows[0].id;
    for (const [b, c] of [['WL/2', false], ['WL/4', true], ['WL/8', false], ['WL', false]] as const) {
      await client.query(`INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`, [q, b, c]);
    }
    const q2 = (
      await client.query(
        `INSERT INTO questions (test_id, exam_subject_id, question_type, marks, negative_marks, body, explanation, sort_order, created_by)
         VALUES ($1,$2,'single_mcq',1,0.25,'In Limit State Design (IS 456:2000), the partial safety factor for concrete in bending is:','IS 456:2000 specifies γm = 1.5 for concrete and 1.15 for steel.',2,$3)
         RETURNING id`,
        [tid, subjId['CE-RCC'], ctx.teacherId],
      )
    ).rows[0].id;
    for (const [b, c] of [['1.15', false], ['1.50', true], ['2.00', false], ['3.00', false]] as const) {
      await client.query(`INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`, [q2, b, c]);
    }
  }

  // Seed RRB JE CBT 1 Free Mock
  const rrbCheck = await client.query(
    `SELECT id FROM tests WHERE series_id = $1 AND title = 'RRB JE CBT 1 Free Starter Mock'`,
    [seriesIds['rrb-je-civil-ts']],
  );
  if (!rrbCheck.rows.length) {
    const tr = await client.query(
      `INSERT INTO tests
       (series_id, exam_id, branch_id, title, duration_min, marks_per_question, negative_marks,
        access_type, test_type, paper_stage, is_published, status, instructions)
       VALUES ($1,$2,$3,'RRB JE CBT 1 Free Starter Mock',20,1,0.33,'free','full_mock','CBT 1',true,'published',
               '+1 for correct, -1/3 negative marking per incorrect response.')
       RETURNING id`,
      [seriesIds['rrb-je-civil-ts'], examId['rrb-je'], branchId['CE']],
    );
    const tid = tr.rows[0].id;
    const q = (
      await client.query(
        `INSERT INTO questions (test_id, exam_subject_id, question_type, marks, negative_marks, body, explanation, sort_order, created_by)
         VALUES ($1,$2,'single_mcq',1,0.33,'The SI unit of Force is:','1 Newton = 1 kg·m/s².',1,$3)
         RETURNING id`,
        [tid, subjId['NT-GSCI'], ctx.teacherId],
      )
    ).rows[0].id;
    for (const [b, c] of [['Joule', false], ['Newton', true], ['Watt', false], ['Pascal', false]] as const) {
      await client.query(`INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`, [q, b, c]);
    }
  }

  // 9. Study Notes for Engineering
  const noteCheck = await client.query(`SELECT 1 FROM study_notes WHERE title = 'Boolean Algebra & K-Map Formula Sheet'`);
  if (!noteCheck.rows.length) {
    await client.query(
      `INSERT INTO study_notes (exam_id, subject_id, title, note_type, language, summary, body, access_type)
       VALUES ($1,$2,'Boolean Algebra & K-Map Formula Sheet','formulas','en','GATE EC/IN/EE/CS quick laws, De Morgan & minimization rules.','1. De Morgan: (A+B)'' = A''B'', (AB)'' = A''+B''\n2. Absorption: A + AB = A\n3. Consensus: AB + A''C + BC = AB + A''C\n4. Universal Gates: NAND, NOR','free'),
              ($3,$4,'SOM & RCC Quick Design Tables (IS 456)','revision','en','BMD formulas & partial safety factors for SSC JE CE.','Simply supported + central load W: Mmax = WL/4\nUDL w: Mmax = wL²/8\nPartial safety factor Concrete = 1.5, Steel = 1.15','free')`,
      [examId['gate'], subjId['ENG-DE'], examId['ssc-je'], subjId['ENG-SOM']],
    );
  }

  // 10. Packages (1 month, 3 months, 6 months, 12 months, Exam bundles, Combined bundle)
  const pkgs = [
    {
      slug: 'gate-ec-combo-12m',
      name: 'GATE EC Complete Package (12 Months)',
      desc: 'All GATE EC courses + Full MCQ/MSQ/NAT test series + PDF notes.',
      type: 'exam_bundle',
      exam: 'gate',
      branch: 'EC',
      days: 365,
      orig: 1649800,
      price: 549900,
      featured: true,
      courses: ['GATE EC Complete Mastery Course (2026)'],
      series: ['gate-ec-ts'],
    },
    {
      slug: 'ssc-je-civil-6m',
      name: 'SSC JE Civil Complete Pack (6 Months)',
      desc: 'Paper 1 + Paper 2 technical + non-tech courses & mock test series.',
      type: 'exam_bundle',
      exam: 'ssc-je',
      branch: 'CE',
      days: 180,
      orig: 1079800,
      price: 329900,
      featured: true,
      courses: ['SSC JE Civil Engineering (Paper 1 + Paper 2)'],
      series: ['ssc-je-civil-ts'],
    },
    {
      slug: 'rrb-je-ee-3m',
      name: 'RRB JE Electrical Sprint Pack (3 Months)',
      desc: 'CBT 1 + CBT 2 focused revision batch + mock test series.',
      type: 'exam_bundle',
      exam: 'rrb-je',
      branch: 'EE',
      days: 90,
      orig: 969800,
      price: 269900,
      featured: false,
      courses: ['RRB JE CBT 1 + CBT 2 Complete Electrical Batch'],
      series: ['rrb-je-electrical-ts'],
    },
    {
      slug: 'all-engineering-1m',
      name: 'All-Engineering Starter Pass (1 Month)',
      desc: 'Try SSC JE, GATE & RRB JE test series together for 30 days.',
      type: 'combined_bundle',
      exam: null,
      branch: null,
      days: 30,
      orig: 149900,
      price: 49900,
      featured: true,
      courses: [],
      series: ['ssc-je-civil-ts', 'gate-ec-ts', 'rrb-je-civil-ts'],
    },
  ];

  for (let i = 0; i < pkgs.length; i++) {
    const p = pkgs[i];
    const r = await client.query(
      `INSERT INTO course_packages
       (slug, name, description, package_type, exam_id, branch_id, validity_days, original_price_paise, price_paise, is_featured, status, sort_order, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active',$11,$12)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description
       RETURNING id`,
      [
        p.slug,
        p.name,
        p.desc,
        p.type,
        p.exam ? examId[p.exam] : null,
        p.branch ? branchId[p.branch] : null,
        p.days,
        p.orig,
        p.price,
        p.featured,
        i + 1,
        ctx.adminId,
      ],
    );
    const pid = r.rows[0].id;
    for (const ct of p.courses) {
      if (courseIds[ct]) {
        await client.query(
          `INSERT INTO course_package_items (package_id, item_type, item_id) VALUES ($1,'course',$2) ON CONFLICT DO NOTHING`,
          [pid, courseIds[ct]],
        );
      }
    }
    for (const ss of p.series) {
      if (seriesIds[ss]) {
        await client.query(
          `INSERT INTO course_package_items (package_id, item_type, item_id) VALUES ($1,'test_series',$2) ON CONFLICT DO NOTHING`,
          [pid, seriesIds[ss]],
        );
      }
    }
  }
}
