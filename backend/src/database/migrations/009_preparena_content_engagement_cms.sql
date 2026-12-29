-- 009_preparena_content_engagement_cms.sql
-- PrepArena Content, Study Notes, Books, Current Affairs, Job Notifications,
-- Doubts, Referrals, Rank Predictor, Teacher Training, Selections, CMS, SEO, Campaigns, Jobs.

-- 1. Study Notes
CREATE TABLE IF NOT EXISTS study_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES exams(id),
  subject_id uuid REFERENCES exam_subjects(id),
  topic_id uuid REFERENCES topic_nodes(id),
  title text NOT NULL,
  note_type text NOT NULL DEFAULT 'notes',
  language char(2) NOT NULL DEFAULT 'en',
  summary text,
  body text,
  pdf_key text,
  access_type text NOT NULL DEFAULT 'free',
  status text NOT NULL DEFAULT 'published',
  revised_at timestamptz NOT NULL DEFAULT now(),
  author_id uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_study_notes_filter ON study_notes(exam_id, subject_id, note_type, status);

-- 2. Books & Reading Progress
CREATE TABLE IF NOT EXISTS books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES exams(id),
  subject_id uuid REFERENCES exam_subjects(id),
  title text NOT NULL,
  author text,
  description text,
  cover_url text,
  language char(2) NOT NULL DEFAULT 'en',
  pages integer NOT NULL DEFAULT 0,
  pdf_key text,
  access_type text NOT NULL DEFAULT 'free',
  allow_download boolean NOT NULL DEFAULT false,
  price_paise bigint NOT NULL DEFAULT 0,
  validity_days integer,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS book_chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  title text NOT NULL,
  start_page integer NOT NULL DEFAULT 1,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS book_progress (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  last_page integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book_id)
);

-- 3. Current Affairs & Govt Job Updates
CREATE TABLE IF NOT EXISTS current_affairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  title text NOT NULL,
  summary text,
  body text NOT NULL,
  language char(2) NOT NULL DEFAULT 'en',
  source_url text,
  tags text[] NOT NULL DEFAULT '{}',
  published_on date NOT NULL DEFAULT CURRENT_DATE,
  correction_note text,
  corrected_at timestamptz,
  related_quiz_id uuid REFERENCES tests(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_current_affairs_date ON current_affairs(published_on DESC, category);

CREATE TABLE IF NOT EXISTS job_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES exams(id),
  title text NOT NULL,
  organization text NOT NULL,
  vacancies text,
  eligibility text,
  apply_start date,
  apply_end date,
  official_url text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Universal Bookmarks
CREATE TABLE IF NOT EXISTS bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  object_type text NOT NULL,
  object_id text NOT NULL,
  title text,
  position jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, object_type, object_id)
);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id, object_type);

-- 5. Doubt Support
CREATE TABLE IF NOT EXISTS doubts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES exam_subjects(id),
  topic_id uuid REFERENCES topic_nodes(id),
  subject_label text,
  body text NOT NULL,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  assignee_id uuid REFERENCES users(id),
  status text NOT NULL DEFAULT 'open',
  reopen_count smallint NOT NULL DEFAULT 0,
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  rating_comment text,
  answered_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_doubts_user ON doubts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_doubts_assignee ON doubts(assignee_id, status);

CREATE TABLE IF NOT EXISTS doubt_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doubt_id uuid NOT NULL REFERENCES doubts(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id),
  body text NOT NULL,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Refer & Earn
CREATE TABLE IF NOT EXISTS referral_codes (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES users(id),
  referee_id uuid UNIQUE NOT NULL REFERENCES users(id),
  code_used text NOT NULL,
  status text NOT NULL DEFAULT 'signed_up',
  reward_paise bigint NOT NULL DEFAULT 0,
  hold_until timestamptz,
  fraud_flag boolean NOT NULL DEFAULT false,
  fraud_reason text,
  rewarded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id, status);

-- 7. Rank Predictor
CREATE TABLE IF NOT EXISTS predictor_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES exams(id),
  title text NOT NULL,
  year integer NOT NULL,
  shift text NOT NULL DEFAULT 'All Shifts',
  max_marks numeric(7,2) NOT NULL,
  mark_step numeric(4,2) NOT NULL DEFAULT 0.25,
  total_candidates integer NOT NULL DEFAULT 100000,
  distribution jsonb NOT NULL DEFAULT '[]'::jsonb,
  category_cutoffs jsonb NOT NULL DEFAULT '{}'::jsonb,
  historical_cutoffs jsonb NOT NULL DEFAULT '[]'::jsonb,
  disclaimer text NOT NULL DEFAULT 'Estimated rank and cutoff are unofficial statistical projections and are not affiliated with any government examination body.',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS predictor_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_id uuid NOT NULL REFERENCES predictor_configs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roll_number text,
  marks numeric(7,2) NOT NULL,
  category text NOT NULL DEFAULT 'UR',
  state text,
  edit_count smallint NOT NULL DEFAULT 0,
  is_outlier boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (config_id, user_id)
);

-- 8. Teacher Training Program
CREATE TABLE IF NOT EXISTS training_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  curriculum text,
  eligibility text,
  schedule text,
  fee_paise bigint NOT NULL DEFAULT 0,
  seats integer,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS training_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES training_programs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  qualification text NOT NULL,
  subject text NOT NULL,
  experience_years numeric(4,1) NOT NULL DEFAULT 0,
  resume_url text,
  status text NOT NULL DEFAULT 'submitted',
  reviewer_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (program_id, user_id)
);

-- 9. Student Selections (Consent required)
CREATE TABLE IF NOT EXISTS selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES exams(id),
  student_name text NOT NULL,
  year integer NOT NULL,
  rank_label text,
  post_name text,
  testimonial text,
  photo_url text,
  consent_verified boolean NOT NULL DEFAULT false,
  consent_ref text,
  status text NOT NULL DEFAULT 'draft',
  verified_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. CMS, SEO, Redirects, Banners ext, Notification Prefs & Campaigns, Background Jobs
CREATE TABLE IF NOT EXISTS cms_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  language char(2) NOT NULL DEFAULT 'en',
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'published',
  updated_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seo_meta (
  path text PRIMARY KEY,
  title text NOT NULL,
  description text,
  canonical_url text,
  og_image text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_path text UNIQUE NOT NULL,
  to_path text NOT NULL,
  status_code smallint NOT NULL DEFAULT 301,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE banners
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS subtitle text,
  ADD COLUMN IF NOT EXISTS cta_label text,
  ADD COLUMN IF NOT EXISTS placement text NOT NULL DEFAULT 'home_hero',
  ADD COLUMN IF NOT EXISTS starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS ends_at timestamptz;

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category text NOT NULL,
  channel text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (user_id, category, channel)
);

CREATE TABLE IF NOT EXISTS notification_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  deep_link text,
  segment jsonb NOT NULL DEFAULT '{"audience":"all"}'::jsonb,
  scheduled_at timestamptz,
  sent_at timestamptz,
  sent_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft',
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  total_rows integer NOT NULL DEFAULT 0,
  imported_rows integer NOT NULL DEFAULT 0,
  failed_rows integer NOT NULL DEFAULT 0,
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS report_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'completed',
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
