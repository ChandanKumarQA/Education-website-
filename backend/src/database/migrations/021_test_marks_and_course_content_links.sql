-- 021_test_marks_and_course_content_links.sql
-- Supports Total Marks + Negative Marking defaults on test_series,
-- course_id links on study_notes and current_affairs,
-- and free/paid access_type on live_classes (for free demo live classes).

ALTER TABLE test_series
  ADD COLUMN IF NOT EXISTS default_total_marks numeric(8,2),
  ADD COLUMN IF NOT EXISTS default_negative_marks numeric(6,2);

ALTER TABLE study_notes
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_study_notes_course ON study_notes(course_id) WHERE deleted_at IS NULL;

ALTER TABLE current_affairs
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_current_affairs_course ON current_affairs(course_id);

ALTER TABLE live_classes
  ADD COLUMN IF NOT EXISTS access_type text NOT NULL DEFAULT 'paid';
