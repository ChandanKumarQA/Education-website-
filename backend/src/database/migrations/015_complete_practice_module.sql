-- 015_complete_practice_module.sql
-- Complete Practice Questions Module for all exams, subjects, chapters, topics, PYQ sets, attempts & analytics.

ALTER TABLE exam_subjects
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

UPDATE exam_subjects
SET slug = lower(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE slug IS NULL;

CREATE INDEX IF NOT EXISTS idx_exam_subjects_slug ON exam_subjects(slug);

ALTER TABLE topic_nodes
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS node_type text NOT NULL DEFAULT 'chapter',
  ADD COLUMN IF NOT EXISTS description text;

UPDATE topic_nodes
SET slug = lower(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE slug IS NULL;

CREATE INDEX IF NOT EXISTS idx_topic_nodes_slug ON topic_nodes(subject_id, slug);

ALTER TABLE question_bank
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES exam_branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS chapter_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_pyq boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pyq_year integer,
  ADD COLUMN IF NOT EXISTS pyq_shift text,
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS explanation_image_url text,
  ADD COLUMN IF NOT EXISTS video_solution_url text,
  ADD COLUMN IF NOT EXISTS formula_text text;

CREATE INDEX IF NOT EXISTS idx_qbank_branch_pyq ON question_bank(branch_id, is_pyq, pyq_year);

CREATE TABLE IF NOT EXISTS practice_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES exam_branches(id) ON DELETE SET NULL,
  subject_id uuid REFERENCES exam_subjects(id) ON DELETE SET NULL,
  chapter_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL,
  topic_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL,
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  description text,
  set_type text NOT NULL DEFAULT 'chapter', -- practice | chapter | subject | pyq_demo | pyq
  pyq_year integer,
  pyq_shift text,
  difficulty smallint NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 3),
  duration_min integer NOT NULL DEFAULT 20 CHECK (duration_min > 0),
  marks_per_question numeric(6,2) NOT NULL DEFAULT 2,
  negative_marks numeric(6,2) NOT NULL DEFAULT 0.5,
  access_type text NOT NULL DEFAULT 'free', -- free | premium
  is_demo boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'published', -- draft | published | unpublished
  scheduled_publish_at timestamptz,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_practice_sets_lookup ON practice_sets(exam_id, branch_id, subject_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_practice_sets_type ON practice_sets(set_type, pyq_year DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS practice_set_questions (
  practice_set_id uuid NOT NULL REFERENCES practice_sets(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (practice_set_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_psq_order ON practice_set_questions(practice_set_id, sort_order);

CREATE TABLE IF NOT EXISTS practice_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  practice_set_id uuid NOT NULL REFERENCES practice_sets(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'full', -- full | incorrect | skipped | bookmarked
  question_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'in_progress', -- in_progress | submitted
  total_questions integer NOT NULL DEFAULT 0,
  attempted_count integer NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  incorrect_count integer NOT NULL DEFAULT 0,
  skipped_count integer NOT NULL DEFAULT 0,
  score numeric(8,2) NOT NULL DEFAULT 0,
  max_score numeric(8,2) NOT NULL DEFAULT 0,
  accuracy numeric(5,2) NOT NULL DEFAULT 0,
  time_taken_sec integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_practice_attempts_user ON practice_attempts(user_id, practice_set_id, started_at DESC);

CREATE TABLE IF NOT EXISTS practice_attempt_answers (
  attempt_id uuid NOT NULL REFERENCES practice_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  answer_raw text,
  is_correct boolean,
  marked_for_review boolean NOT NULL DEFAULT false,
  time_sec integer NOT NULL DEFAULT 0,
  answered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, question_id)
);
