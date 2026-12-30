-- 011_engineering_exams_branches_packages.sql
-- Dynamic Engineering Exam Preparation Platform (zero hardcoded exams/branches/subjects/chapters).
-- Supports: SSC JE, GATE, RRB JE, State JE, AE, PSU and any future technical exam added by Admin.
-- Adds: Branches, Exam<->Branch mapping, Syllabus mapping (Exam x Branch x Subject x Stage),
--       Chapter/Topic hierarchy metadata, Course Reviews & Hierarchy fields,
--       MCQ / MSQ / NAT question support in the live test engine,
--       Course & Exam-wise Packages (1/3/6/12m or custom validity),
--       Student Downloads registry.

-- 1. Branches (CE, ME, EE, EC, CS, IN, Non-Tech, plus unlimited admin-defined branches)
CREATE TABLE IF NOT EXISTS exam_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text,
  icon text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_exam_branches_active ON exam_branches(is_active, sort_order) WHERE deleted_at IS NULL;

-- 2. Exam <-> Branch mapping
CREATE TABLE IF NOT EXISTS exam_branch_map (
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES exam_branches(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (exam_id, branch_id)
);

-- 3. Extend exam_subjects & topic_nodes for Technical / Non-Technical / Chapter / Topic ordering
ALTER TABLE exam_subjects
  ADD COLUMN IF NOT EXISTS subject_type text NOT NULL DEFAULT 'technical', -- technical | non_technical | common
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE topic_nodes
  ADD COLUMN IF NOT EXISTS node_type text NOT NULL DEFAULT 'chapter', -- chapter | topic
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 4. Dynamic Syllabus Mapping: Exam -> Branch (optional for common/non-tech) -> Subject -> Stage
CREATE TABLE IF NOT EXISTS syllabus_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES exam_branches(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES exam_subjects(id) ON DELETE CASCADE,
  category_type text NOT NULL DEFAULT 'technical', -- technical | non_technical | common
  stage_label text, -- Paper 1 | Paper 2 | CBT 1 | CBT 2 | General Aptitude | Engineering Mathematics | NULL
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_syllabus_unique
  ON syllabus_mappings (exam_id, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid), subject_id, COALESCE(stage_label, ''));
CREATE INDEX IF NOT EXISTS idx_syllabus_lookup ON syllabus_mappings(exam_id, branch_id, sort_order);

-- 5. Enhance Courses for Exam -> Branch -> Subject -> Chapter -> Topic hierarchy
ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES exam_branches(id),
  ADD COLUMN IF NOT EXISTS course_type text NOT NULL DEFAULT 'full', -- full | subject | crash | non_technical
  ADD COLUMN IF NOT EXISTS stage_label text,
  ADD COLUMN IF NOT EXISTS total_lectures integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_duration_sec integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS original_price_paise integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS validity_days integer NOT NULL DEFAULT 365,
  ADD COLUMN IF NOT EXISTS rating_avg numeric(3,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_popular boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_courses_exam_branch ON courses(exam_id, branch_id, subject_id) WHERE deleted_at IS NULL;

ALTER TABLE course_sections
  ADD COLUMN IF NOT EXISTS chapter_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topic_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL;

ALTER TABLE course_lectures
  ADD COLUMN IF NOT EXISTS chapter_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS topic_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS notes_url text,
  ADD COLUMN IF NOT EXISTS practice_test_id uuid REFERENCES tests(id) ON DELETE SET NULL;

-- 6. Course Reviews & Ratings
CREATE TABLE IF NOT EXISTS course_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review text,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_course_reviews_course ON course_reviews(course_id, created_at DESC);

-- 7. Enhance Test Series & Tests for Branch / Stage / Section Timing
ALTER TABLE test_series
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES exam_branches(id),
  ADD COLUMN IF NOT EXISTS series_type text NOT NULL DEFAULT 'full_mock', -- full_mock | subject_wise | chapter_wise | pyp | nat_special | cbt1 | cbt2 | paper1 | paper2
  ADD COLUMN IF NOT EXISTS stage_label text;

CREATE INDEX IF NOT EXISTS idx_test_series_exam_branch ON test_series(exam_id, branch_id, series_type) WHERE deleted_at IS NULL;

ALTER TABLE tests
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES exam_branches(id),
  ADD COLUMN IF NOT EXISTS subject_id uuid REFERENCES exam_subjects(id),
  ADD COLUMN IF NOT EXISTS chapter_id uuid REFERENCES topic_nodes(id),
  ADD COLUMN IF NOT EXISTS paper_stage text,
  ADD COLUMN IF NOT EXISTS section_wise_timing boolean NOT NULL DEFAULT false;

-- 8. Extend live exam engine questions & answers for MCQ, MSQ (Multiple Select) and NAT (Numerical Answer Type)
ALTER TABLE questions
  ADD COLUMN IF NOT EXISTS question_type text NOT NULL DEFAULT 'single_mcq', -- single_mcq | multiple_correct | numerical
  ADD COLUMN IF NOT EXISTS exam_subject_id uuid REFERENCES exam_subjects(id),
  ADD COLUMN IF NOT EXISTS topic_node_id uuid REFERENCES topic_nodes(id),
  ADD COLUMN IF NOT EXISTS section_id uuid REFERENCES test_sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS marks numeric(6,2),
  ADD COLUMN IF NOT EXISTS negative_marks numeric(6,2),
  ADD COLUMN IF NOT EXISTS numerical_answer numeric(16,6),
  ADD COLUMN IF NOT EXISTS numerical_tolerance numeric(12,6) NOT NULL DEFAULT 0.01,
  ADD COLUMN IF NOT EXISTS partial_credit boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_questions_section ON questions(test_id, section_id, sort_order);

ALTER TABLE student_answers
  ADD COLUMN IF NOT EXISTS selected_option_ids uuid[],
  ADD COLUMN IF NOT EXISTS numerical_value text,
  ADD COLUMN IF NOT EXISTS section_id uuid REFERENCES test_sections(id) ON DELETE SET NULL;

ALTER TABLE test_attempts
  ADD COLUMN IF NOT EXISTS subject_breakdown jsonb,
  ADD COLUMN IF NOT EXISTS section_state jsonb;

-- 9. Packages: Individual Course Plans, Exam-Wise Bundles, Combined Packages (1/3/6/12m or custom validity)
CREATE TABLE IF NOT EXISTS course_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  package_type text NOT NULL DEFAULT 'exam_bundle', -- single_course | exam_bundle | combined_bundle | test_series_bundle
  exam_id uuid REFERENCES exams(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES exam_branches(id) ON DELETE SET NULL,
  validity_days integer NOT NULL DEFAULT 365 CHECK (validity_days BETWEEN 1 AND 1825),
  original_price_paise bigint NOT NULL DEFAULT 0 CHECK (original_price_paise >= 0),
  price_paise bigint NOT NULL DEFAULT 0 CHECK (price_paise >= 0),
  thumbnail_url text,
  is_featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active', -- draft | active | inactive
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_course_packages_active ON course_packages(status, sort_order) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS course_package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES course_packages(id) ON DELETE CASCADE,
  item_type text NOT NULL, -- course | test_series
  item_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (package_id, item_type, item_id)
);

CREATE TABLE IF NOT EXISTS package_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES course_packages(id) ON DELETE CASCADE,
  original_amount_paise bigint NOT NULL DEFAULT 0,
  discount_amount_paise bigint NOT NULL DEFAULT 0,
  final_amount_paise bigint NOT NULL DEFAULT 0,
  coupon_code text,
  status text NOT NULL DEFAULT 'created', -- created | paid | failed | refunded
  gateway text NOT NULL DEFAULT 'razorpay',
  gateway_order_id text UNIQUE,
  gateway_payment_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS package_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES course_packages(id) ON DELETE CASCADE,
  order_id uuid REFERENCES package_orders(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active', -- active | expired | revoked
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, package_id)
);
CREATE INDEX IF NOT EXISTS idx_package_enrollments_user ON package_enrollments(user_id, status, expires_at DESC);

-- 10. Student Downloads Registry (authorized PDFs/notes/books/lecture attachments)
CREATE TABLE IF NOT EXISTS student_downloads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource_type text NOT NULL, -- pdf_note | book | lecture_pdf | lecture_video
  resource_id uuid,
  title text NOT NULL,
  url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_student_downloads_user ON student_downloads(user_id, created_at DESC);
