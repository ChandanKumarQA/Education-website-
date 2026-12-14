-- 007_test_series_marketplace.sql
-- Independent Test Series Marketplace, Orders, and Enrollments

ALTER TABLE test_series
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS thumbnail text,
  ADD COLUMN IF NOT EXISTS original_price_paise integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_price_paise integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS access_type text NOT NULL DEFAULT 'FREE',
  ADD COLUMN IF NOT EXISTS validity_days integer,
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS test_series_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_series_id uuid NOT NULL REFERENCES test_series(id) ON DELETE CASCADE,
  original_amount_paise integer NOT NULL DEFAULT 0,
  discount_amount_paise integer NOT NULL DEFAULT 0,
  final_amount_paise integer NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'created',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS test_series_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_series_id uuid NOT NULL REFERENCES test_series(id) ON DELETE CASCADE,
  order_id uuid REFERENCES test_series_orders(id),
  enrollment_status text NOT NULL DEFAULT 'active',
  access_start_date timestamptz NOT NULL DEFAULT now(),
  access_expiry_date timestamptz,
  access_source text NOT NULL DEFAULT 'purchase',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, test_series_id)
);

CREATE INDEX IF NOT EXISTS idx_ts_enrollments_student ON test_series_enrollments(student_id, test_series_id, enrollment_status);
