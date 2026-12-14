-- 005_course_wise_content.sql
-- Ensures every live class and recorded lecture is strictly linked to a course

ALTER TABLE live_classes
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS start_time text,
  ADD COLUMN IF NOT EXISTS end_time text,
  ADD COLUMN IF NOT EXISTS meeting_reference text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'scheduled';

ALTER TABLE lectures
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS subject_id uuid REFERENCES subjects(id),
  ADD COLUMN IF NOT EXISTS chapter_id uuid REFERENCES chapters(id),
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS thumbnail text,
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;

ALTER TABLE batch_students
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id);

CREATE INDEX IF NOT EXISTS idx_live_classes_course ON live_classes(course_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_lectures_course ON lectures(course_id, display_order);
