import { loadEnv } from '../common/env';
loadEnv();

import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import { buildPoolConfig } from './pool-config';
import { seedEngineeringPlatform } from './engineering-seed';
import { seedExamSelectionSystem } from './selection-seed';
import { seedDemoContentForAllExams } from './demo-content-seed';
import { seedPracticeModule } from './practice-seed';
import { seedStudyNotesPdfs } from './notes-pdf-seed';

const pool = new Pool(buildPoolConfig(5));

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Users (admin, teacher, student)
    const adminHash = await bcrypt.hash('Admin@123', 10);
    const teacherHash = await bcrypt.hash('Teacher@123', 10);
    const studentHash = await bcrypt.hash('Student@123', 10);

    const adminRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role, email_verified)
       VALUES ($1,$2,$3,'admin',true)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id`,
      ['admin@preparena.in', adminHash, 'EngineersGuru Admin'],
    );
    const adminId = adminRes.rows[0].id;

    // Also keep legacy admin@lms.test working
    await client.query(
      `INSERT INTO users (email, password_hash, full_name, role, email_verified)
       VALUES ($1,$2,$3,'admin',true) ON CONFLICT (email) DO NOTHING`,
      ['admin@lms.test', adminHash, 'Admin User'],
    );

    const teacherRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role, email_verified)
       VALUES ($1,$2,$3,'teacher',true)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id`,
      ['teacher@preparena.in', teacherHash, 'Ravi Sharma (Quant)'],
    );
    const teacherId = teacherRes.rows[0].id;

    const studentRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role, email_verified)
       VALUES ($1,$2,$3,'student',true)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id`,
      ['student@preparena.in', studentHash, 'Priya Verma'],
    );
    const studentId = studentRes.rows[0].id;
    await client.query(`INSERT INTO student_profiles (user_id, city, state) VALUES ($1,'Jaipur','Rajasthan') ON CONFLICT DO NOTHING`, [studentId]);

    // 2. RBAC system roles & permissions
    const roleDefs = [
      ['super_admin', 'Full platform ownership, roles, and secrets'],
      ['admin', 'Operations, users, plans, coupons, refunds, reports'],
      ['content_manager', 'Exams, notes, books, current affairs, banners'],
      ['question_reviewer', 'Approve, reject, or revise questions'],
      ['support', 'Student lookup, tickets, refund requests'],
      ['teacher', 'Classes, assigned doubts, draft questions'],
      ['student', 'Standard student access'],
    ];
    for (const [name, desc] of roleDefs) {
      await client.query(
        `INSERT INTO roles (name, description, is_system) VALUES ($1,$2,true) ON CONFLICT (name) DO NOTHING`,
        [name, desc],
      );
    }
    const permDefs = [
      ['catalogue.read', 'Read public catalogue', 'catalogue'],
      ['catalogue.manage', 'Manage exams, notes, books, current affairs', 'catalogue'],
      ['questions.author', 'Draft questions', 'questions'],
      ['questions.approve', 'Approve or reject questions', 'questions'],
      ['tests.manage', 'Create and publish tests', 'tests'],
      ['plans.manage', 'Manage plans and coupons', 'commerce'],
      ['refunds.request', 'Request refunds', 'commerce'],
      ['refunds.approve', 'Approve or reject refunds', 'commerce'],
      ['audit.read', 'Read immutable audit logs', 'security'],
      ['roles.manage', 'Manage roles and permissions', 'security'],
    ];
    for (const [key, desc, mod] of permDefs) {
      await client.query(
        `INSERT INTO permissions (key, description, module) VALUES ($1,$2,$3) ON CONFLICT (key) DO NOTHING`,
        [key, desc, mod],
      );
    }

    // 3. Benefits & Pass Plans (illustrative ₹399/yr from SRS §4.1)
    const benefits = [
      ['mock.unlimited', '150,000+ Mock Tests', 'Full, sectional & chapter tests (configurable count)', 1],
      ['pyp', 'Previous Year Papers', 'Solved shift-wise papers with practice & exam modes', 2],
      ['series.rankers', 'Rankers Test Series', 'Curated high-difficulty competitive mocks', 3],
      ['notes', 'Study Notes & Formula Sheets', 'Revision PDFs & Hindi/English notes', 4],
      ['doubt.realtime', 'Realtime Doubt Support', 'Up to 10 doubts per day with teacher replies', 5],
      ['practice.unlimited', 'Unlimited Practice Questions', 'No daily cap on topic-wise practice', 6],
      ['livetest.unlimited', 'Unlimited Live Tests', 'Scheduled All-India tests & leaderboards', 7],
      ['coaching.premium', 'Super Coaching Access', 'Included exam-wise recorded sessions', 8],
    ];
    const benefitIds: string[] = [];
    for (const [key, label, desc, order] of benefits) {
      const r = await client.query(
        `INSERT INTO benefits (key, label, description, sort_order) VALUES ($1,$2,$3,$4)
         ON CONFLICT (key) DO UPDATE SET label = EXCLUDED.label RETURNING id`,
        [key, label, desc, order],
      );
      benefitIds.push(r.rows[0].id);
    }

    const plans = [
      { slug: 'monthly-pass', name: 'Monthly Pass', desc: 'Flexible 30-day access to all mocks & notes', price: 14900, orig: 29900, days: 30, rec: false, order: 1 },
      { slug: 'quarterly-pass', name: 'Quarterly Pass', desc: '90 days ideal for focused exam sprints', price: 24900, orig: 49900, days: 90, rec: false, order: 2 },
      { slug: 'half-yearly-pass', name: 'Half-Yearly Pass', desc: '180 days across Prelims & Mains cycles', price: 32900, orig: 69900, days: 180, rec: false, order: 3 },
      { slug: 'yearly-pass', name: 'Yearly EngineersGuru Pass', desc: '365 days unlimited access — best value (illustrative)', price: 39900, orig: 99900, days: 365, rec: true, order: 4 },
    ];
    for (const p of plans) {
      const pr = await client.query(
        `INSERT INTO plans (slug, name, description, is_recommended, sort_order, status)
         VALUES ($1,$2,$3,$4,$5,'active')
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, is_recommended = EXCLUDED.is_recommended
         RETURNING id`,
        [p.slug, p.name, p.desc, p.rec, p.order],
      );
      const planId = pr.rows[0].id;
      const pvExisting = await client.query(`SELECT id FROM plan_versions WHERE plan_id = $1 AND version = 1`, [planId]);
      let pvId: string;
      if (pvExisting.rows.length) {
        pvId = pvExisting.rows[0].id;
      } else {
        const pvr = await client.query(
          `INSERT INTO plan_versions (plan_id, version, price_paise, original_price_paise, validity_days, device_limit, apple_product_id, google_product_id)
           VALUES ($1,1,$2,$3,$4,2,$5,$6) RETURNING id`,
          [planId, p.price, p.orig, p.days, `in.preparena.${p.slug.replace(/-/g, '_')}`, `preparena_${p.slug.replace(/-/g, '_')}`],
        );
        pvId = pvr.rows[0].id;
      }
      for (const bId of benefitIds) {
        await client.query(
          `INSERT INTO plan_benefits (plan_version_id, benefit_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [pvId, bId],
        );
      }
    }

    // Seed sample coupon SAVE10 (10% off, max ₹50)
    await client.query(
      `INSERT INTO coupons (code, discount_type, percent_off, max_discount_paise, min_order_paise, max_uses, user_limit, status, description)
       VALUES ('SAVE10', 'percent', 10, 5000, 10000, 10000, 2, 'active', '10% off up to ₹50 on EngineersGuru Pass')
       ON CONFLICT (code) DO NOTHING`,
    );

    // 4. Exam Categories & Competitive Exams
    const examCats = [
      ['SSC Exams', 'ssc', 1],
      ['Railway Exams', 'railway', 2],
      ['Banking Exams', 'banking', 3],
      ['UPSC & Civil Services', 'upsc', 4],
      ['State Govt Exams', 'state-psc', 5],
      ['Police Exams', 'police', 6],
      ['Teaching Exams', 'teaching', 7],
      ['Defence Exams', 'defence', 8],
      ['PSU Exams', 'psu', 9],
      ['Technical Exams', 'technical', 10],
    ];
    const catMap: Record<string, string> = {};
    for (const [name, slug, sort] of examCats) {
      const r = await client.query(
        `INSERT INTO exam_categories (name, slug, sort_order) VALUES ($1,$2,$3)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [name, slug, sort],
      );
      catMap[slug as string] = r.rows[0].id;
    }

    const exams = [
      ['ssc', 'SSC CGL', 'ssc-cgl', 'CGL', true, true],
      ['ssc', 'SSC CHSL', 'ssc-chsl', 'CHSL', true, false],
      ['ssc', 'SSC GD Constable', 'ssc-gd', 'GD', false, true],
      ['railway', 'RRB NTPC', 'rrb-ntpc', 'NTPC', true, true],
      ['railway', 'RRB Group D', 'rrb-group-d', 'Group D', false, false],
      ['banking', 'IBPS PO', 'ibps-po', 'IBPS PO', true, true],
      ['banking', 'SBI Clerk', 'sbi-clerk', 'SBI Clerk', true, false],
      ['upsc', 'UPSC CSE Prelims', 'upsc-cse', 'UPSC', true, false],
      ['teaching', 'CTET Paper I & II', 'ctet', 'CTET', false, true],
      ['defence', 'NDA & NA', 'nda', 'NDA', false, false],
      ['police', 'UP Police Constable', 'up-police', 'UPP', false, false],
      ['technical', 'SSC JE (Civil/EE/ME)', 'ssc-je', 'SSC JE', false, false],
    ];
    const examIds: Record<string, string> = {};
    for (const [cat, name, slug, short, pop, up] of exams) {
      const r = await client.query(
        `INSERT INTO exams (category_id, name, slug, short_name, is_popular, is_upcoming, status)
         VALUES ($1,$2,$3,$4,$5,$6,'active')
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [catMap[cat as string], name, slug, short, pop, up],
      );
      examIds[slug as string] = r.rows[0].id;
    }

    // 5. Subjects & Topics
    const subjDefs = [
      ['Quantitative Aptitude', 'QUANT'],
      ['General Intelligence & Reasoning', 'REAS'],
      ['General Awareness & GK', 'GK'],
      ['English Comprehension', 'ENG'],
    ];
    const subjMap: Record<string, string> = {};
    for (const [name, code] of subjDefs) {
      const r = await client.query(
        `INSERT INTO exam_subjects (name, code) VALUES ($1,$2) ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [name, code],
      );
      subjMap[code] = r.rows[0].id;
    }
    const topicDefs = [
      ['QUANT', 'Number System'],
      ['QUANT', 'Percentage & Ratio'],
      ['REAS', 'Number Series & Analogy'],
      ['GK', 'Indian Polity & Constitution'],
      ['ENG', 'Error Spotting'],
    ];
    const topicMap: Record<string, string> = {};
    for (const [code, name] of topicDefs) {
      const existing = await client.query(`SELECT id FROM topic_nodes WHERE subject_id = $1 AND name = $2`, [subjMap[code], name]);
      if (existing.rows.length) {
        topicMap[name] = existing.rows[0].id;
      } else {
        const r = await client.query(`INSERT INTO topic_nodes (subject_id, name) VALUES ($1,$2) RETURNING id`, [subjMap[code], name]);
        topicMap[name] = r.rows[0].id;
      }
    }

    // 6. Question Bank v2 (EN + HI)
    const qbSeed = [
      {
        code: 'Q-SSC-000001', subject: 'QUANT', topic: 'Percentage & Ratio', diff: 1,
        en: { stem: 'If 20% of a number is 48, what is 75% of that number?', options: ['120', '160', '180', '200'] },
        hi: { stem: 'यदि किसी संख्या का 20% 48 है, तो उस संख्या का 75% कितना होगा?', options: ['120', '160', '180', '200'] },
        ans: 'C', exp: 'Number = 48 / 0.20 = 240. 75% of 240 = 180.',
      },
      {
        code: 'Q-SSC-000002', subject: 'GK', topic: 'Indian Polity & Constitution', diff: 1,
        en: { stem: 'Which Article of the Indian Constitution deals with the Right to Equality?', options: ['Article 12', 'Article 14', 'Article 19', 'Article 21'] },
        hi: { stem: 'भारतीय संविधान का कौन सा अनुच्छेद समानता के अधिकार से संबंधित है?', options: ['अनुच्छेद 12', 'अनुच्छेद 14', 'अनुच्छेद 19', 'अनुच्छेद 21'] },
        ans: 'B', exp: 'Article 14 guarantees equality before the law and equal protection of the laws.',
      },
      {
        code: 'Q-SSC-000003', subject: 'REAS', topic: 'Number Series & Analogy', diff: 2,
        en: { stem: 'Find the next number in the series: 3, 7, 15, 31, ?', options: ['47', '59', '63', '65'] },
        hi: { stem: 'श्रृंखला में अगली संख्या ज्ञात कीजिए: 3, 7, 15, 31, ?', options: ['47', '59', '63', '65'] },
        ans: 'C', exp: 'Each term follows 2n + 1: 31 × 2 + 1 = 63.',
      },
      {
        code: 'Q-SSC-000004', subject: 'QUANT', topic: 'Number System', diff: 2,
        en: { stem: 'What is the remainder when 17^200 is divided by 18?', options: ['1', '16', '17', '0'] },
        hi: { stem: '17^200 को 18 से विभाजित करने पर शेषफल क्या होगा?', options: ['1', '16', '17', '0'] },
        ans: 'A', exp: '17 ≡ −1 (mod 18), and (−1)^200 = 1.',
      },
    ];
    for (const q of qbSeed) {
      const ex = await client.query(`SELECT id FROM question_bank WHERE code = $1`, [q.code]);
      if (ex.rows.length) continue;
      const qr = await client.query(
        `INSERT INTO question_bank (code, type, subject_id, topic_id, difficulty, status, current_version, author_id)
         VALUES ($1,'single_mcq',$2,$3,$4,'published',1,$5) RETURNING id`,
        [q.code, subjMap[q.subject], topicMap[q.topic], q.diff, teacherId],
      );
      await client.query(
        `INSERT INTO question_versions (question_id, version, content, answer, explanation, marks, negative_marks, review_status)
         VALUES ($1,1,$2::jsonb,$3::jsonb,$4::jsonb,2,0.5,'approved')`,
        [qr.rows[0].id, JSON.stringify({ en: q.en, hi: q.hi }), JSON.stringify({ value: q.ans }), JSON.stringify({ en: q.exp })],
      );
    }

    // 7. Courses + Test Series + Full Free Mock Test
    const existingCourse = await client.query(`SELECT id FROM courses LIMIT 1`);
    let firstCourseId = existingCourse.rows[0]?.id;
    if (!firstCourseId) {
      const cr = await client.query(
        `INSERT INTO courses (title, description, price_paise, is_published, created_by)
         VALUES ('SSC CGL 2026 Foundation Batch', 'Complete Quant, Reasoning, English & GA preparation with live doubt solving.', 0, true, $1)
         RETURNING id`,
        [adminId],
      );
      firstCourseId = cr.rows[0].id;
    }

    let seriesRes = await client.query(`SELECT id FROM test_series WHERE slug = 'ssc-cgl-2026-tier-1'`);
    let seriesId = seriesRes.rows[0]?.id;
    if (!seriesId) {
      const sr = await client.query(
        `INSERT INTO test_series (course_id, exam_id, slug, title, description, category, access_type, original_price_paise, discount_price_paise, is_published, is_featured, created_by)
         VALUES ($1,$2,'ssc-cgl-2026-tier-1','SSC CGL 2026 Tier-I Mock Test Series','Full-length, sectional & PYP mocks calibrated to the latest TCS exam pattern.','free','FREE',49900,0,true,true,$3)
         RETURNING id`,
        [firstCourseId, examIds['ssc-cgl'], teacherId],
      );
      seriesId = sr.rows[0].id;

      const tr = await client.query(
        `INSERT INTO tests (series_id, exam_id, title, duration_min, marks_per_question, negative_marks, is_published, test_type, access_type, instructions)
         VALUES ($1,$2,'SSC CGL Free Full Starter Mock',15,2,0.5,true,'daily_quiz','free','+2 marks for each correct answer, -0.5 for each wrong answer. Auto-saves every response.')
         RETURNING id`,
        [seriesId, examIds['ssc-cgl']],
      );
      const testId = tr.rows[0].id;

      const mcqs = [
        { q: 'If 20% of a number is 48, what is 75% of that number?', exp: 'Number = 240; 75% of 240 = 180.', opts: [['120', false], ['160', false], ['180', true], ['200', false]] },
        { q: 'Which Article of the Indian Constitution guarantees Equality before Law?', exp: 'Article 14 guarantees equality before the law.', opts: [['Article 12', false], ['Article 14', true], ['Article 19', false], ['Article 21', false]] },
        { q: 'Next term in series: 3, 7, 15, 31, ?', exp: 'Pattern: 2n + 1 → 63.', opts: [['47', false], ['59', false], ['63', true], ['65', false]] },
        { q: 'What is the remainder when 17^200 is divided by 18?', exp: '(-1)^200 = 1 (mod 18).', opts: [['1', true], ['16', false], ['17', false], ['0', false]] },
        { q: 'Choose the synonym of "METICULOUS":', exp: 'Meticulous means showing great attention to detail / thorough.', opts: [['Careless', false], ['Thorough', true], ['Hasty', false], ['Vague', false]] },
      ];
      for (const m of mcqs) {
        const qr = await client.query(`INSERT INTO questions (test_id, body, explanation, created_by) VALUES ($1,$2,$3,$4) RETURNING id`, [testId, m.q, m.exp, teacherId]);
        for (const [body, isCorrect] of m.opts) {
          await client.query(`INSERT INTO question_options (question_id, body, is_correct) VALUES ($1,$2,$3)`, [qr.rows[0].id, body, isCorrect]);
        }
      }

      // Link a Previous Year Paper entry
      await client.query(
        `INSERT INTO pyp_papers (exam_id, test_id, title, year, shift, source, is_memory_based, access_type)
         VALUES ($1,$2,'SSC CGL Tier-I Official Paper',2025,'Shift 1','Memory-based compilation',true,'free')
         ON CONFLICT DO NOTHING`,
        [examIds['ssc-cgl'], testId],
      );
    }

    // 8. Notes, Books, Current Affairs, Jobs, Rank Predictor, Training, Selections, CMS, Banners
    if (!(await client.query(`SELECT 1 FROM study_notes LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO study_notes (exam_id, subject_id, title, note_type, language, summary, body, access_type)
         VALUES ($1,$2,'Percentage & Profit-Loss Quick Formula Sheet','formulas','en','Essential shortcuts for SSC & Banking quant.','1. Net % change = a + b + (ab)/100\n2. Profit % = (SP - CP)/CP × 100\n3. Discount % = (MP - SP)/MP × 100','free'),
                ($1,$3,'Indian Constitution — Important Articles Revision','revision','en','High-frequency Polity articles for Tier-I & Prelims.','Article 14: Equality before Law\nArticle 19: Six Freedoms\nArticle 21: Life & Personal Liberty\nArticle 32: Constitutional Remedies','pass')`,
        [examIds['ssc-cgl'], subjMap['QUANT'], subjMap['GK']],
      );
    }
    if (!(await client.query(`SELECT 1 FROM books LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO books (exam_id, subject_id, title, author, description, pages, access_type)
         VALUES ($1,$2,'Quantitative Aptitude Fast-Track Handbook','Ravi Sharma','Topic-wise solved examples and shortcut techniques.',240,'free'),
                ($3,$4,'Complete Static GK Compendium 2026','EngineersGuru Editorial','History, Polity, Geography & Science tables for quick revision.',310,'pass')`,
        [examIds['ssc-cgl'], subjMap['QUANT'], examIds['rrb-ntpc'], subjMap['GK']],
      );
    }
    if (!(await client.query(`SELECT 1 FROM current_affairs LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO current_affairs (category, title, summary, body, source_url, published_on)
         VALUES ('economy','RBI Monetary Policy Update — Repo Rate Review','Key takeaways for Banking & SSC GA sections.','The Monetary Policy Committee emphasized liquidity stability and CPI inflation targeting within the 4% ± 2% band.','https://www.rbi.org.in', CURRENT_DATE),
                ('science','ISRO Announces Next Launch Window for Gaganyaan Tests','Milestone updates for UPSC & Defence exams.','ISRO confirmed crew module recovery trials ahead of the uncrewed orbital mission phase.','https://www.isro.gov.in', CURRENT_DATE - 1)`,
      );
    }
    if (!(await client.query(`SELECT 1 FROM job_notifications LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO job_notifications (exam_id, title, organization, vacancies, eligibility, apply_end, official_url, status)
         VALUES ($1,'SSC CGL 2026 Combined Graduate Level Notification','Staff Selection Commission','14,000+ (tentative)','Bachelor Degree from recognized university', CURRENT_DATE + 30,'https://ssc.gov.in','open'),
                ($2,'RRB NTPC Graduate & Undergraduate Cycle','Railway Recruitment Board','11,500+','12th / Graduate as per post', CURRENT_DATE + 45,'https://indianrailways.gov.in','open')`,
        [examIds['ssc-cgl'], examIds['rrb-ntpc']],
      );
    }
    if (!(await client.query(`SELECT 1 FROM predictor_configs LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO predictor_configs (exam_id, title, year, shift, max_marks, mark_step, total_candidates, category_cutoffs, historical_cutoffs)
         VALUES ($1,'SSC CGL Tier-I',2026,'Shift 1',200,0.5,1200000,
                 '{"UR":{"min":138,"max":146},"OBC":{"min":130,"max":138},"EWS":{"min":128,"max":136},"SC":{"min":112,"max":120},"ST":{"min":102,"max":110}}'::jsonb,
                 '[{"year":2024,"UR":141.5,"OBC":134.0},{"year":2025,"UR":144.0,"OBC":136.5}]'::jsonb)`,
        [examIds['ssc-cgl']],
      );
    }
    if (!(await client.query(`SELECT 1 FROM training_programs LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO training_programs (title, description, curriculum, eligibility, schedule, fee_paise, seats, status)
         VALUES ('EngineersGuru Educator Fellowship 2026','Train to teach competitive Quant, Reasoning, GS & English online.','Pedagogy, Digital Board Mastery, Question Authoring & Live Doubt Handling','Graduate with 1+ yr teaching or top exam rank','4-week weekend cohort',0,50,'open')`,
      );
    }
    if (!(await client.query(`SELECT 1 FROM selections LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO selections (exam_id, student_name, year, rank_label, post_name, testimonial, consent_verified, status, verified_by)
         VALUES ($1,'Ankit Meena',2025,'AIR 142','Inspector (GST)','Structured mocks and weak-topic practice helped me improve my Quant score by 28 marks.',true,'published',$2)`,
        [examIds['ssc-cgl'], adminId],
      );
    }
    if (!(await client.query(`SELECT 1 FROM banners LIMIT 1`)).rows.length) {
      await client.query(
        `INSERT INTO banners (title, subtitle, cta_label, image_url, link_url, position, is_active)
         VALUES ('Unlock EngineersGuru Pass','Unlimited mock tests, previous year papers, revision notes & doubt support.','Explore Pass','','/pass',1,true)`,
      );
    }

    const cmsPages = [
      ['privacy-policy', 'Privacy Policy', 'EngineersGuru collects only the data required to deliver mock tests, analytics, and learning services. Payment card details are never stored on our servers. Users may request account deletion anytime with a 7-day cooling-off period.'],
      ['terms', 'Terms of Service', 'By using EngineersGuru, you agree to abide by fair-use rules including device limits and anti-piracy protections. Subscriptions grant non-transferable access for the chosen validity period.'],
      ['refund-policy', 'Refund Policy', 'Web subscription refund requests are accepted within 7 days of purchase via Support and reviewed through maker-checker approval. Apple App Store and Google Play purchases follow respective store refund policies.'],
    ];
    for (const [slug, title, body] of cmsPages) {
      await client.query(
        `INSERT INTO cms_pages (slug, title, body, status) VALUES ($1,$2,$3,'published') ON CONFLICT (slug) DO NOTHING`,
        [slug, title, body],
      );
    }

    await seedEngineeringPlatform(client, { adminId, teacherId, studentId });
    await seedExamSelectionSystem(client);
    await seedDemoContentForAllExams(client);
    await seedPracticeModule(client, adminId);
    await seedStudyNotesPdfs(client, adminId);

    await client.query('COMMIT');
    console.log('EngineersGuru + Engineering seed completed successfully!');
    console.log('Admin:   admin@preparena.in / Admin@123  (also admin@lms.test / Admin@123)');
    console.log('Teacher: teacher@preparena.in / Teacher@123');
    console.log('Student: student@preparena.in / Student@123');
    console.log('Sample Coupon: SAVE10 (10% off up to ₹50)');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
