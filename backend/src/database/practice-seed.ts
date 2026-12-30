import { PoolClient } from 'pg';
import { QUESTION_BANKS } from './demo-question-banks';

function slugify(s: string) {
  return String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const ALL_20_CATEGORIES: Array<{ name: string; slug: string; icon: string; desc: string; sort: number }> = [
  { name: 'SSC Exams', slug: 'ssc', icon: 'shield', desc: 'SSC CGL, CHSL, MTS, GD, JE & CPO', sort: 1 },
  { name: 'Banking / Insurance Exams', slug: 'banking', icon: 'landmark', desc: 'IBPS PO, Clerk, SBI PO, LIC & RBI', sort: 2 },
  { name: 'Teaching Exams', slug: 'teaching', icon: 'graduation-cap', desc: 'CTET, UPTET, KVS, DSSSB & State TET', sort: 3 },
  { name: 'GATE Previous Year Questions', slug: 'gate-pyq', icon: 'cpu', desc: 'GATE EC, CS, CE, ME, EE & IN PYQ Practice', sort: 4 },
  { name: 'SSC JE Previous Year Questions', slug: 'ssc-je-pyq', icon: 'wrench', desc: 'SSC JE Civil, Mechanical & Electrical PYQs', sort: 5 },
  { name: 'Railway Exams', slug: 'railway', icon: 'train', desc: 'RRB JE, ALP, Technician, NTPC & Group D', sort: 6 },
  { name: 'Engineering Recruitment Exams', slug: 'engineering', icon: 'settings', desc: 'State JE/AE, ESE, Technical Assistant', sort: 7 },
  { name: 'Defence Exams – CDS, CAPF, AFCAT', slug: 'defence', icon: 'award', desc: 'CDS, CAPF AC, AFCAT, NDA & Agniveer', sort: 8 },
  { name: 'UGC NET', slug: 'ugc-net', icon: 'book-open', desc: 'UGC NET Paper 1 & Subject Practice', sort: 9 },
  { name: 'CUET', slug: 'cuet', icon: 'sparkles', desc: 'CUET UG & PG Domain Practice', sort: 10 },
  { name: 'JEE Main and State CET', slug: 'jee-cet', icon: 'calculator', desc: 'JEE Main, MHT-CET, KCET & WBJEE', sort: 11 },
  { name: 'NEET / AIIMS', slug: 'medical', icon: 'heart-pulse', desc: 'NEET UG Biology, Physics & Chemistry', sort: 12 },
  { name: 'UPSC / Civil Services', slug: 'upsc', icon: 'landmark', desc: 'UPSC CSE Prelims, CSAT & GS Practice', sort: 13 },
  { name: 'State Government Exams', slug: 'state-psc', icon: 'building', desc: 'UPPSC, BPSC, RPSC, MPPSC & State Exams', sort: 14 },
  { name: 'PSU Recruitment Exams', slug: 'psu', icon: 'factory', desc: 'ISRO, DRDO, BHEL, BEL, ONGC, NTPC & IOCL', sort: 15 },
  { name: 'ITI Exams', slug: 'iti', icon: 'hammer', desc: 'Electrician, Fitter, Welder & Turner Trade', sort: 16 },
  { name: 'Nursing Exams', slug: 'nursing', icon: 'stethoscope', desc: 'AIIMS NORCET, ESIC & State Staff Nurse', sort: 17 },
  { name: 'Police Exams', slug: 'police', icon: 'shield-alert', desc: 'Constable, SI, Delhi Police & State Police', sort: 18 },
  { name: 'Judiciary Exams', slug: 'judiciary', icon: 'scale', desc: 'PCS-J, DJS, HJS & CLAT PG Practice', sort: 19 },
  { name: 'Other Competitive Exams', slug: 'other', icon: 'compass', desc: 'FCI, EPFO, ESIC, Post Office & General Exams', sort: 20 },
];

const EXTRA_EXAMS: Array<{ catSlug: string; name: string; slug: string; shortName: string; requiresBranch?: boolean }> = [
  { catSlug: 'defence', name: 'CDS (Combined Defence Services)', slug: 'cds', shortName: 'CDS' },
  { catSlug: 'defence', name: 'CAPF Assistant Commandant', slug: 'capf', shortName: 'CAPF' },
  { catSlug: 'defence', name: 'AFCAT', slug: 'afcat', shortName: 'AFCAT' },
  { catSlug: 'ugc-net', name: 'UGC NET Paper 1 & 2', slug: 'ugc-net', shortName: 'UGC NET' },
  { catSlug: 'cuet', name: 'CUET UG General & Domain', slug: 'cuet-ug', shortName: 'CUET' },
  { catSlug: 'jee-cet', name: 'JEE Main', slug: 'jee-main', shortName: 'JEE Main' },
  { catSlug: 'jee-cet', name: 'State CET Engineering', slug: 'state-cet', shortName: 'State CET' },
  { catSlug: 'medical', name: 'NEET UG / AIIMS', slug: 'neet-ug', shortName: 'NEET' },
  { catSlug: 'iti', name: 'ITI Trade (Electrician & Fitter)', slug: 'iti-trades', shortName: 'ITI' },
  { catSlug: 'nursing', name: 'AIIMS NORCET Nursing', slug: 'aiims-norcet', shortName: 'NORCET' },
  { catSlug: 'police', name: 'Police SI & Constable', slug: 'police-si', shortName: 'Police SI' },
  { catSlug: 'judiciary', name: 'State Judiciary (PCS-J)', slug: 'pcs-j', shortName: 'PCS-J' },
  { catSlug: 'gate-pyq', name: 'GATE EC PYQ Bank', slug: 'gate-ec', shortName: 'GATE EC' },
  { catSlug: 'gate-pyq', name: 'GATE CS PYQ Bank', slug: 'gate-cs', shortName: 'GATE CS' },
  { catSlug: 'gate-pyq', name: 'GATE CE PYQ Bank', slug: 'gate-ce', shortName: 'GATE CE' },
  { catSlug: 'gate-pyq', name: 'GATE ME PYQ Bank', slug: 'gate-me', shortName: 'GATE ME' },
  { catSlug: 'gate-pyq', name: 'GATE EE PYQ Bank', slug: 'gate-ee', shortName: 'GATE EE' },
  { catSlug: 'ssc-je-pyq', name: 'SSC JE Electrical PYQ', slug: 'ssc-je-electrical-pyq', shortName: 'SSC JE EE' },
  { catSlug: 'ssc-je-pyq', name: 'SSC JE Civil PYQ', slug: 'ssc-je-civil-pyq', shortName: 'SSC JE CE' },
  { catSlug: 'ssc-je-pyq', name: 'SSC JE Mechanical PYQ', slug: 'ssc-je-mechanical-pyq', shortName: 'SSC JE ME' },
];

const SUBJECT_BLUEPRINTS: Record<string, Array<{ subject: string; chapters: string[]; bankKey: string }>> = {
  'gate-ec': [
    { subject: 'Network Theory', chapters: ['Basic Network Analysis', 'Circuit Theorems', 'AC Fundamentals', 'Two-Port Networks'], bankKey: 'EC' },
    { subject: 'Signals and Systems', chapters: ['Continuous-Time Signals', 'Laplace & Z-Transforms', 'Fourier Series'], bankKey: 'EC' },
    { subject: 'Electronic Devices', chapters: ['Semiconductor Physics', 'PN Junction & BJT', 'MOSFET Basics'], bankKey: 'EC' },
    { subject: 'Analog Circuits', chapters: ['Op-Amp Applications', 'Oscillators & Feedback'], bankKey: 'EC' },
    { subject: 'Digital Circuits', chapters: ['Boolean Algebra & Logic Gates', 'Combinational Circuits', 'Sequential Flip-Flops'], bankKey: 'EC' },
  ],
  'gate-cs': [
    { subject: 'Programming and Data Structures', chapters: ['C Programming & Pointers', 'Stacks, Queues & Trees', 'Hashing & Heaps'], bankKey: 'CS' },
    { subject: 'Algorithms', chapters: ['Asymptotic Analysis', 'Greedy & Dynamic Programming', 'Graph Algorithms'], bankKey: 'CS' },
    { subject: 'Operating Systems', chapters: ['Process Scheduling', 'Deadlocks & Synchronization', 'Virtual Memory'], bankKey: 'CS' },
    { subject: 'Databases (DBMS)', chapters: ['ER Model & Normalization', 'SQL & Transactions'], bankKey: 'CS' },
    { subject: 'Computer Networks', chapters: ['IP Addressing & Subnetting', 'TCP/UDP & Routing'], bankKey: 'CS' },
  ],
  'gate-ce': [
    { subject: 'Strength of Materials', chapters: ['Stress, Strain & Bending', 'Shear Force & Torsion'], bankKey: 'CE' },
    { subject: 'Structural Engineering', chapters: ['Indeterminate Structures', 'RCC Design Basics'], bankKey: 'CE' },
    { subject: 'Geotechnical Engineering', chapters: ['Soil Classification', 'Shear Strength & Consolidation'], bankKey: 'CE' },
    { subject: 'Fluid Mechanics', chapters: ['Hydrostatics & Buoyancy', 'Pipe Flow & Open Channel'], bankKey: 'CE' },
    { subject: 'Environmental Engineering', chapters: ['Water Supply & Treatment', 'Wastewater Management'], bankKey: 'CE' },
  ],
  'gate-me': [
    { subject: 'Thermodynamics', chapters: ['Laws of Thermodynamics', 'Entropy & Power Cycles'], bankKey: 'ME' },
    { subject: 'Strength of Materials', chapters: ['Principal Stresses & Columns', 'Deflection of Beams'], bankKey: 'ME' },
    { subject: 'Fluid Mechanics', chapters: ['Fluid Kinematics', 'Bernoulli & Boundary Layer'], bankKey: 'ME' },
    { subject: 'Theory of Machines', chapters: ['Planar Mechanisms', 'Gears & Vibrations'], bankKey: 'ME' },
    { subject: 'Manufacturing Engineering', chapters: ['Casting & Welding', 'Machining & Metrology'], bankKey: 'ME' },
  ],
  'gate-ee': [
    { subject: 'Network Theory', chapters: ['Basic Network Analysis', 'Circuit Theorems', 'AC Fundamentals', 'Transient Analysis'], bankKey: 'EE' },
    { subject: 'Electrical Machines', chapters: ['Transformers', 'DC & Induction Machines'], bankKey: 'EE' },
    { subject: 'Power Systems', chapters: ['Transmission Lines', 'Fault Analysis & Load Flow'], bankKey: 'EE' },
    { subject: 'Power Electronics', chapters: ['Rectifiers & Inverters', 'Choppers & Converters'], bankKey: 'EE' },
    { subject: 'Control Systems', chapters: ['Time Response & Stability', 'Bode & Nyquist Plots'], bankKey: 'EE' },
  ],
};

function pickBankKey(slug: string, name: string): string {
  const s = `${slug} ${name}`.toLowerCase();
  if (s.includes('gate-ec') || s.includes('electronics')) return 'EC';
  if (s.includes('gate-cs') || s.includes('computer') || s.includes('cse')) return 'CS';
  if (s.includes('gate-ce') || s.includes('civil')) return 'CE';
  if (s.includes('gate-me') || s.includes('mechanical')) return 'ME';
  if (s.includes('gate-ee') || s.includes('electrical')) return 'EE';
  if (s.includes('gate-in') || s.includes('instrument')) return 'IN';
  return 'NONTECH';
}

function getBlueprint(slug: string, name: string) {
  const s = slug.toLowerCase();
  if (SUBJECT_BLUEPRINTS[s]) return SUBJECT_BLUEPRINTS[s];
  if (s.includes('civil')) return SUBJECT_BLUEPRINTS['gate-ce'];
  if (s.includes('mechanical')) return SUBJECT_BLUEPRINTS['gate-me'];
  if (s.includes('electrical')) return SUBJECT_BLUEPRINTS['gate-ee'];
  if (s.includes('ssc-je')) return [
    { subject: 'General Intelligence & Reasoning', chapters: ['Analogy & Classification', 'Coding-Decoding & Series'], bankKey: 'NONTECH' },
    { subject: 'General Awareness', chapters: ['Polity, History & Geography', 'Current Affairs & Static GK'], bankKey: 'NONTECH' },
    { subject: 'Civil Engineering', chapters: ['Building Materials & Soil', 'RCC & Fluid Mechanics'], bankKey: 'CE' },
    { subject: 'Electrical Engineering', chapters: ['Basic Network Analysis', 'Circuit Theorems & AC Fundamentals'], bankKey: 'EE' },
    { subject: 'Mechanical Engineering', chapters: ['Thermodynamics & Cycles', 'Strength of Materials'], bankKey: 'ME' },
  ];
  if (s.includes('rrb-je')) return [
    { subject: 'Mathematics', chapters: ['Number System & Algebra', 'Ratio, Percentage & Profit-Loss'], bankKey: 'NONTECH' },
    { subject: 'General Intelligence & Reasoning', chapters: ['Syllogism & Puzzles', 'Blood Relations & Direction'], bankKey: 'NONTECH' },
    { subject: 'General Science', chapters: ['Physics Fundamentals', 'Chemistry & Life Sciences'], bankKey: 'NONTECH' },
    { subject: 'Basic Science & Engineering', chapters: ['Units, Measurements & Electricity', 'Computer Basics & Environment'], bankKey: 'EE' },
    { subject: 'Technical Ability (Mixed Demo)', chapters: ['Core Engineering Foundations'], bankKey: 'ME' },
  ];
  if (s.includes('neet')) return [
    { subject: 'Biology', chapters: ['Cell Biology & Genetics', 'Human Physiology'], bankKey: 'NONTECH' },
    { subject: 'Physics', chapters: ['Mechanics & Optics', 'Electrostatics & Magnetism'], bankKey: 'EE' },
    { subject: 'Chemistry', chapters: ['Organic Reactions', 'Physical Equilibrium'], bankKey: 'NONTECH' },
    { subject: 'NCERT Assertion Practice', chapters: ['Mixed Concepts Drill'], bankKey: 'NONTECH' },
    { subject: 'Sample PYQ-Style Drill', chapters: ['Exam Simulation Practice'], bankKey: 'NONTECH' },
  ];
  return [
    { subject: 'Quantitative Aptitude', chapters: ['Number System & Simplification', 'Percentage, Ratio & Average'], bankKey: 'NONTECH' },
    { subject: 'Reasoning Ability', chapters: ['Coding-Decoding & Analogy', 'Series & Syllogism'], bankKey: 'NONTECH' },
    { subject: 'English Language', chapters: ['Grammar — Parts of Speech & Tenses', 'Error Spotting & Voice'], bankKey: 'NONTECH' },
    { subject: 'General Awareness', chapters: ['Static GK & Indian Polity', 'Economy & Current Science'], bankKey: 'NONTECH' },
    { subject: 'Sample Core Practice', chapters: [`${name} Core Concepts`], bankKey: pickBankKey(slug, name) },
  ];
}

export async function seedPracticeModule(client: PoolClient, adminId: string) {
  // 1. Ensure all 20 requested exam categories exist
  const catIds: Record<string, string> = {};
  for (const cat of ALL_20_CATEGORIES) {
    const { rows: [row] } = await client.query(
      `INSERT INTO exam_categories (name, slug, description, icon, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,true)
       ON CONFLICT (slug) DO UPDATE SET sort_order = EXCLUDED.sort_order, is_active = true
       RETURNING id`,
      [cat.name, cat.slug, cat.desc, cat.icon, cat.sort],
    );
    catIds[cat.slug] = row.id;
  }

  // 2. Ensure core requested exams exist across every new category
  for (const ex of EXTRA_EXAMS) {
    const catId = catIds[ex.catSlug];
    if (!catId) continue;
    await client.query(
      `INSERT INTO exams (category_id, name, slug, short_name, description, requires_branch, is_popular, status)
       VALUES ($1,$2,$3,$4,$5,$6,false,'active')
       ON CONFLICT (slug) DO NOTHING`,
      [catId, ex.name, ex.slug, ex.shortName, `Prepare for ${ex.name} with structured practice sets, solutions & analytics.`, Boolean(ex.requiresBranch)],
    );
  }

  // 3. Upsert shared subjects cache
  const subjectCache = new Map<string, string>();
  const ensureSubject = async (name: string): Promise<string> => {
    const code = slugify(name).toUpperCase().replace(/-/g, '_').slice(0, 40);
    if (subjectCache.has(code)) return subjectCache.get(code)!;
    const { rows: [row] } = await client.query(
      `INSERT INTO exam_subjects (name, code, slug, description)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (code) DO UPDATE SET slug = COALESCE(exam_subjects.slug, EXCLUDED.slug)
       RETURNING id`,
      [name, code, slugify(name), `${name} practice questions and chapter tests`],
    );
    subjectCache.set(code, row.id);
    return row.id;
  };

  const chapterCache = new Map<string, string>();
  const ensureChapter = async (subjectId: string, name: string, sortOrder: number): Promise<string> => {
    const key = `${subjectId}:${slugify(name)}`;
    if (chapterCache.has(key)) return chapterCache.get(key)!;
    const existing = await client.query(
      `SELECT id FROM topic_nodes WHERE subject_id = $1 AND lower(name) = lower($2) LIMIT 1`,
      [subjectId, name],
    );
    if (existing.rows[0]) {
      chapterCache.set(key, existing.rows[0].id);
      return existing.rows[0].id;
    }
    const { rows: [row] } = await client.query(
      `INSERT INTO topic_nodes (subject_id, name, slug, node_type, sort_order)
       VALUES ($1,$2,$3,'chapter',$4) RETURNING id`,
      [subjectId, name, slugify(name), sortOrder],
    );
    chapterCache.set(key, row.id);
    return row.id;
  };

  // 4. Add 5 clearly labelled [DEMO] practice sets × 20 questions each for every active exam missing sets
  const { rows: allExams } = await client.query(
    `SELECT e.id, e.name, e.short_name, e.slug,
            (SELECT count(*)::int FROM practice_sets ps WHERE ps.exam_id = e.id AND ps.deleted_at IS NULL) AS sets_count
     FROM exams e WHERE e.status = 'active' AND e.deleted_at IS NULL ORDER BY e.sort_order, e.name`,
  );

  // Cache question bank pool per bankKey in DB (max 20 reusable sample questions per domain bucket)
  const bankPoolIds: Record<string, string[]> = {};
  const ensureBankQuestions = async (bankKey: string): Promise<string[]> => {
    if (bankPoolIds[bankKey]) return bankPoolIds[bankKey];
    const source = QUESTION_BANKS[bankKey] || QUESTION_BANKS.NONTECH || [];
    const ids: string[] = [];
    const targetCount = 20;
    for (let i = 0; i < targetCount; i++) {
      const code = `PRAC-DEMO-${bankKey}-${String(i + 1).padStart(2, '0')}`;
      const existing = await client.query(`SELECT id FROM question_bank WHERE code = $1`, [code]);
      if (existing.rows[0]) {
        ids.push(existing.rows[0].id);
        continue;
      }
      const src = source.length > 0 ? source[i % source.length] : null;
      const isNat = i === 18;
      const isMsq = i === 19;
      const baseStem = src
        ? `[DEMO] ${src.q}`
        : `[DEMO] Sample ${bankKey} concept question #${i + 1}: Choose the most accurate option.`;
      const stem = i >= source.length && src ? `[DEMO] (Drill ${Math.floor(i / source.length) + 1}) ${src.q}` : baseStem;
      const opts = src ? src.opts : ['Option A', 'Option B', 'Option C', 'Option D'];
      const correctIdx = src ? src.ans : 0;
      const correctLetter = String.fromCharCode(65 + correctIdx);

      const qType = isNat ? 'nat' : isMsq ? 'msq' : 'single_mcq';
      const content = {
        en: {
          stem: isNat
            ? `[DEMO] Numerical drill (${bankKey}): Calculate the value if standard ratio is ${i + 2} × 5.`
            : isMsq
            ? `[DEMO] Multiple select drill (${bankKey}): Select all valid statements regarding ${src?.q?.slice(0, 40) || 'the core principle'}.`
            : stem,
          options: isNat ? [] : opts,
        },
        hi: {
          stem: isNat
            ? `[DEMO] संख्यात्मक प्रश्न (${bankKey}): मान ज्ञात करें यदि अनुपात ${i + 2} × 5 है।`
            : `[DEMO] ${stem}`,
          options: isNat ? [] : opts,
        },
      };
      const answer = isNat
        ? { value: String((i + 2) * 5), tolerance: 0.01 }
        : isMsq
        ? { value: [correctLetter, correctLetter === 'A' ? 'B' : 'A'].sort() }
        : { value: correctLetter };
      const explanation = {
        en: src?.exp || `[DEMO] Step-by-step sample explanation for question #${i + 1}.`,
      };
      const { rows: [q] } = await client.query(
        `INSERT INTO question_bank (code, type, difficulty, status, is_demo, formula_text, author_id)
         VALUES ($1,$2,$3,'published',true,$4,$5)
         ON CONFLICT (code) DO UPDATE SET updated_at = now()
         RETURNING id`,
        [code, qType, (i % 3) + 1, isNat ? 'Value = Factor × 5' : null, adminId],
      );
      await client.query(
        `INSERT INTO question_versions (question_id, version, content, answer, explanation, marks, negative_marks, review_status)
         VALUES ($1,1,$2::jsonb,$3::jsonb,$4::jsonb,2,0.5,'approved')
         ON CONFLICT (question_id, version) DO NOTHING`,
        [q.id, JSON.stringify(content), JSON.stringify(answer), JSON.stringify(explanation)],
      );
      ids.push(q.id);
    }
    bankPoolIds[bankKey] = ids;
    return ids;
  };

  for (const exam of allExams) {
    if (Number(exam.sets_count) >= 5) continue;
    const blueprint = getBlueprint(exam.slug, exam.short_name || exam.name);
    for (let idx = 0; idx < 5; idx++) {
      const bp = blueprint[idx % blueprint.length];
      const subjectId = await ensureSubject(bp.subject);
      await client.query(
        `INSERT INTO exam_subject_map (exam_id, subject_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [exam.id, subjectId],
      );
      const chapterName = bp.chapters[0] || `${bp.subject} Foundations`;
      const chapterId = await ensureChapter(subjectId, chapterName, idx);
      const isPyqDemo = idx === 4;
      const setSlug = `${slugify(exam.slug)}-${slugify(bp.subject)}-demo-${idx + 1}`;
      const title = isPyqDemo
        ? `[DEMO] ${exam.short_name || exam.name} — Sample PYQ-Style Drill (2025 Pattern)`
        : `[DEMO] ${exam.short_name || exam.name} — ${chapterName}`;
      const desc = isPyqDemo
        ? 'Clearly labelled sample PYQ-style practice set (not claimed as official exam paper). Includes MCQ, NAT & MSQ practice with solutions.'
        : `Chapter-wise sample practice set covering ${chapterName} for ${exam.name}.`;

      const { rows: [setRow] } = await client.query(
        `INSERT INTO practice_sets (
           exam_id, subject_id, chapter_id, slug, title, description,
           set_type, pyq_year, pyq_shift, difficulty, duration_min,
           marks_per_question, negative_marks, access_type, is_demo, status, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,20,2,0.5,'free',true,'published',$11)
         ON CONFLICT (slug) DO UPDATE SET updated_at = now()
         RETURNING id`,
        [
          exam.id, subjectId, chapterId, setSlug, title, desc,
          isPyqDemo ? 'pyq_demo' : 'chapter',
          isPyqDemo ? 2025 : null,
          isPyqDemo ? 'Sample Shift' : null,
          (idx % 3) + 1,
          adminId,
        ],
      );

      const qIds = await ensureBankQuestions(bp.bankKey);
      for (let qi = 0; qi < qIds.length; qi++) {
        await client.query(
          `INSERT INTO practice_set_questions (practice_set_id, question_id, sort_order)
           VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
          [setRow.id, qIds[qi], qi],
        );
        await client.query(
          `INSERT INTO question_exams (question_id, exam_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [qIds[qi], exam.id],
        );
      }
    }
  }
}
