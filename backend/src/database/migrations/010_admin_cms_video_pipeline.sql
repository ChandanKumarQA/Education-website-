-- 010_admin_cms_video_pipeline.sql
-- Complete Admin CMS: Test Series scheduling/metadata, Course->Subject->Section->Lecture->Video hierarchy,
-- Cloud Video Asset metadata (NO binaries stored in PostgreSQL), Watch History, Bookmarks, Signed Media Uploads.

-- 1. Enhance test_series & tests for CMS lifecycle
ALTER TABLE test_series
  ADD COLUMN IF NOT EXISTS subject_id uuid REFERENCES exam_subjects(id),
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES exam_categories(id),
  ADD COLUMN IF NOT EXISTS thumbnail_url text,
  ADD COLUMN IF NOT EXISTS scheduled_publish_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE tests
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS scheduled_publish_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 2. Enhance courses for Exam -> Course -> Subject -> Section -> Lecture -> Video hierarchy
ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS exam_id uuid REFERENCES exams(id),
  ADD COLUMN IF NOT EXISTS subject_id uuid REFERENCES exam_subjects(id),
  ADD COLUMN IF NOT EXISTS teacher_id uuid REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS access_type text NOT NULL DEFAULT 'paid',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 3. Course Sections
CREATE TABLE IF NOT EXISTS course_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES exam_subjects(id),
  title text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_course_sections_course ON course_sections(course_id, sort_order);

-- 4. Video Assets (METADATA ONLY — large video binaries stay in Cloudflare Stream / Mux / S3)
CREATE TABLE IF NOT EXISTS video_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  source_type text NOT NULL DEFAULT 'upload', -- upload | external
  provider text NOT NULL DEFAULT 's3_hls',    -- cloudflare_stream | mux | s3_hls | external
  storage_key text,
  provider_asset_id text,
  external_url text,
  hls_playback_url text,
  thumbnail_url text,
  original_filename text,
  mime_type text,
  file_size_bytes bigint,
  duration_sec integer,
  upload_progress smallint NOT NULL DEFAULT 0 CHECK (upload_progress BETWEEN 0 AND 100),
  processing_progress smallint NOT NULL DEFAULT 0 CHECK (processing_progress BETWEEN 0 AND 100),
  status text NOT NULL DEFAULT 'pending',     -- pending | uploading | processing | ready | failed | published | unpublished
  error_message text,
  resolutions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_video_assets_status ON video_assets(status, created_at DESC);

-- 5. Course Lectures linking Sections -> Video Assets
CREATE TABLE IF NOT EXISTS course_lectures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES course_sections(id) ON DELETE CASCADE,
  video_asset_id uuid REFERENCES video_assets(id) ON DELETE SET NULL,
  teacher_id uuid REFERENCES users(id),
  title text NOT NULL,
  description text,
  thumbnail_url text,
  attachment_pdf_url text,
  sort_order integer NOT NULL DEFAULT 0,
  access_type text NOT NULL DEFAULT 'premium', -- free | premium
  allow_download boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft',        -- draft | published | unpublished
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_course_lectures_section ON course_lectures(section_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_course_lectures_course ON course_lectures(course_id, status);

-- 6. Student Watch History & Progress (supports course_lectures)
CREATE TABLE IF NOT EXISTS video_watch_history (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lecture_id uuid NOT NULL REFERENCES course_lectures(id) ON DELETE CASCADE,
  position_sec integer NOT NULL DEFAULT 0,
  duration_sec integer NOT NULL DEFAULT 0,
  watched_percent numeric(5,2) NOT NULL DEFAULT 0,
  completed boolean NOT NULL DEFAULT false,
  last_watched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lecture_id)
);
CREATE INDEX IF NOT EXISTS idx_watch_history_user ON video_watch_history(user_id, last_watched_at DESC);

-- 7. Timestamped Video Bookmarks
CREATE TABLE IF NOT EXISTS video_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lecture_id uuid NOT NULL REFERENCES course_lectures(id) ON DELETE CASCADE,
  timestamp_sec integer NOT NULL DEFAULT 0,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_video_bookmarks_user_lecture ON video_bookmarks(user_id, lecture_id);

-- 8. Signed Media Uploads Registry (thumbnails, PDFs, notes, books)
CREATE TABLE IF NOT EXISTS media_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_key text UNIQUE NOT NULL,
  purpose text NOT NULL, -- video | thumbnail | pdf | book
  original_filename text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  public_url text,
  uploaded_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Study Notes & Books PDF link columns
ALTER TABLE study_notes
  ADD COLUMN IF NOT EXISTS pdf_url text;

ALTER TABLE books
  ADD COLUMN IF NOT EXISTS pdf_url text;
