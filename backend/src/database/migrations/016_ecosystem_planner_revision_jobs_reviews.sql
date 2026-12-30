-- 016_ecosystem_planner_revision_jobs_reviews.sql
-- Adds Study Planner, Streak Tracking, Extended Govt Job Portal fields, and Universal Reviews & Ratings moderation.

-- 1. Study Planner & Daily Goals
CREATE TABLE IF NOT EXISTS study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  exam_id uuid REFERENCES exams(id) ON DELETE SET NULL,
  title text NOT NULL,
  target_exam_date date,
  daily_questions_target integer NOT NULL DEFAULT 30 CHECK (daily_questions_target >= 0),
  daily_lectures_target integer NOT NULL DEFAULT 2 CHECK (daily_lectures_target >= 0),
  daily_minutes_target integer NOT NULL DEFAULT 120 CHECK (daily_minutes_target >= 0),
  plan_scope text NOT NULL DEFAULT 'daily', -- daily | weekly | monthly
  is_recommended boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_study_plans_user ON study_plans(user_id, is_active);

CREATE TABLE IF NOT EXISTS study_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES study_plans(id) ON DELETE SET NULL,
  subject_id uuid REFERENCES exam_subjects(id) ON DELETE SET NULL,
  subject_label text,
  chapter_label text,
  title text NOT NULL,
  task_type text NOT NULL DEFAULT 'practice', -- lecture | practice | test | revision | notes
  target_date date NOT NULL DEFAULT CURRENT_DATE,
  planned_minutes integer NOT NULL DEFAULT 45,
  logged_minutes integer NOT NULL DEFAULT 0,
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_study_tasks_user_date ON study_tasks(user_id, target_date DESC);

CREATE TABLE IF NOT EXISTS study_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  study_date date NOT NULL DEFAULT CURRENT_DATE,
  minutes_studied integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, study_date)
);

-- 2. Extend Government Job Notifications Portal
ALTER TABLE job_notifications
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS qualification text,
  ADD COLUMN IF NOT EXISTS department text,
  ADD COLUMN IF NOT EXISTS job_category text DEFAULT 'central',
  ADD COLUMN IF NOT EXISTS age_limit text,
  ADD COLUMN IF NOT EXISTS application_fee text,
  ADD COLUMN IF NOT EXISTS admit_card_date date,
  ADD COLUMN IF NOT EXISTS exam_date date,
  ADD COLUMN IF NOT EXISTS result_date date,
  ADD COLUMN IF NOT EXISTS notification_pdf_url text;

-- 3. Universal Reviews & Ratings (courses, test_series, teacher, study_material)
CREATE TABLE IF NOT EXISTS platform_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('course', 'test_series', 'teacher', 'study_material')),
  target_id text NOT NULL,
  target_title text,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  status text NOT NULL DEFAULT 'approved', -- pending | approved | rejected
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS idx_platform_reviews_target ON platform_reviews(target_type, target_id, status);
