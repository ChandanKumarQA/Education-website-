-- 004_course_access_control.sql
-- Adds course validity, enrollment status/expiry/source, and course_id links for live_classes & tests

ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS validity_days integer;

ALTER TABLE course_enrollments
  ADD COLUMN IF NOT EXISTS enrollment_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS access_start_date timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS access_expiry_date timestamptz,
  ADD COLUMN IF NOT EXISTS access_source text NOT NULL DEFAULT 'purchase',
  ADD COLUMN IF NOT EXISTS payment_id uuid REFERENCES payments(id);

ALTER TABLE live_classes
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id);

ALTER TABLE tests
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES courses(id),
  ADD COLUMN IF NOT EXISTS access_type text NOT NULL DEFAULT 'paid';

CREATE INDEX IF NOT EXISTS idx_enrollments_status_expiry
  ON course_enrollments(user_id, course_id, enrollment_status, access_expiry_date);
