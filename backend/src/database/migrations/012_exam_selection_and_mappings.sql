-- 012_exam_selection_and_mappings.sql
-- Post-Login Dynamic Exam Selection, Multi-Exam Preferences, and Multi-Exam Content Mapping.
-- Zero hardcoding: categories, exams, branches, and all content mappings live in PostgreSQL.

-- 1. Extend exam_categories & exams for full Admin Exam Management
ALTER TABLE exam_categories
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE exams
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS requires_branch boolean NOT NULL DEFAULT false;

-- 2. Student Exam Preferences (tracks onboarding state & primary exam/branch across Web + Android + iOS)
CREATE TABLE IF NOT EXISTS student_exam_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  primary_exam_id uuid REFERENCES exams(id) ON DELETE SET NULL,
  primary_branch_id uuid REFERENCES exam_branches(id) ON DELETE SET NULL,
  has_completed_onboarding boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Student Selected Exams (Multiple Exam Selection: primary + additional exams + recent switch tracking)
CREATE TABLE IF NOT EXISTS student_selected_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES exam_branches(id) ON DELETE SET NULL,
  is_primary boolean NOT NULL DEFAULT false,
  last_selected_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_selected_exams_unique
  ON student_selected_exams (user_id, exam_id, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS idx_student_selected_exams_user
  ON student_selected_exams (user_id, is_primary DESC, last_selected_at DESC);

-- 4. Multi-Exam Content Mapping (courses, test_series, lectures, study_notes, books, practice_sets, videos)
CREATE TABLE IF NOT EXISTS content_exam_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type text NOT NULL CHECK (content_type IN ('course','test_series','lecture','study_note','book','practice_set','video')),
  content_id uuid NOT NULL,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES exam_branches(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_content_exam_mappings_unique
  ON content_exam_mappings (content_type, content_id, exam_id, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS idx_content_exam_mappings_lookup
  ON content_exam_mappings (exam_id, branch_id, content_type);
