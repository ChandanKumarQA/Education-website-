import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://lms:lms@localhost:5432/lms',
});

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Users (admin, teacher, student)
    const adminHash = await bcrypt.hash('Admin@123', 10);
    const teacherHash = await bcrypt.hash('Teacher@123', 10);
    const studentHash = await bcrypt.hash('Student@123', 10);

    const adminRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      ['admin@lms.test', adminHash, 'Admin User'],
    );
    const adminId = adminRes.rows[0].id;

    const teacherRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, 'teacher')
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      ['teacher@lms.test', teacherHash, 'Demo Teacher'],
    );
    const teacherId = teacherRes.rows[0].id;

    const studentRes = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, 'student')
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      ['student@lms.test', studentHash, 'Demo Student'],
    );
    const studentId = studentRes.rows[0].id;

    // 2. Categories
    const catNames = ['Web Development', 'Data Science', 'Competitive Exams'];
    const categoryIds: Record<string, string> = {};
    for (const name of catNames) {
      const res = await client.query(
        `INSERT INTO categories (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [name],
      );
      categoryIds[name] = res.rows[0].id;
    }

    // 3. Courses with realistic prices (in paise)
    const courses = [
      {
        title: 'Full Stack Web Development (Next.js + NestJS)',
        description: 'Build production-ready web apps from scratch with TypeScript, React, Next.js, NestJS, and PostgreSQL.',
        price_paise: 499900, // ₹4,999
        category: 'Web Development',
      },
      {
        title: 'Python & Data Science Bootcamp',
        description: 'Master Python, Pandas, NumPy, Machine Learning, and real-world data analysis projects.',
        price_paise: 299900, // ₹2,999
        category: 'Data Science',
      },
      {
        title: 'Free Foundation & Aptitude Course',
        description: 'Free starter course covering quantitative aptitude, logical reasoning, and exam strategy.',
        price_paise: 0, // Free
        category: 'Competitive Exams',
      },
    ];

    let firstCourseId: string | null = null;
    for (const c of courses) {
      const existing = await client.query(`SELECT id FROM courses WHERE title = $1 LIMIT 1`, [c.title]);
      if (existing.rows.length > 0) {
        if (!firstCourseId) firstCourseId = existing.rows[0].id;
        continue;
      }
      const res = await client.query(
        `INSERT INTO courses (category_id, title, description, price_paise, is_published, created_by)
         VALUES ($1, $2, $3, $4, true, $5)
         RETURNING id`,
        [categoryIds[c.category], c.title, c.description, c.price_paise, adminId],
      );
      if (!firstCourseId) firstCourseId = res.rows[0].id;
    }

    // 4. Sample Test Series & Test
    if (firstCourseId) {
      const seriesRes = await client.query(
        `INSERT INTO test_series (course_id, title, category, created_by)
         VALUES ($1, $2, 'practice', $3)
         RETURNING id`,
        [firstCourseId, 'Web Dev Practice Series', teacherId],
      );
      const seriesId = seriesRes.rows[0].id;

      const testRes = await client.query(
        `INSERT INTO tests (series_id, title, duration_min, marks_per_question, negative_marks, is_published)
         VALUES ($1, $2, 30, 4, 1, true)
         RETURNING id`,
        [seriesId, 'JavaScript & TypeScript Basics Test'],
      );
      const testId = testRes.rows[0].id;

      const qRes = await client.query(
        `INSERT INTO questions (test_id, body, explanation, created_by)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [
          testId,
          'Which keyword is used to declare a constant in TypeScript/JavaScript?',
          'const declares a block-scoped constant whose reference cannot be reassigned.',
          teacherId,
        ],
      );
      const qId = qRes.rows[0].id;

      await client.query(
        `INSERT INTO question_options (question_id, body, is_correct) VALUES
         ($1, 'var', false),
         ($1, 'let', false),
         ($1, 'const', true),
         ($1, 'static', false)`,
        [qId],
      );
    }

    // Enroll demo student in the free course
    await client.query(
      `INSERT INTO course_enrollments (user_id, course_id)
       SELECT $1, id FROM courses WHERE price_paise = 0
       ON CONFLICT DO NOTHING`,
      [studentId],
    );

    await client.query('COMMIT');
    console.log('Seed completed successfully!');
    console.log('Admin:   admin@lms.test / Admin@123');
    console.log('Teacher: teacher@lms.test / Teacher@123');
    console.log('Student: student@lms.test / Student@123');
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
