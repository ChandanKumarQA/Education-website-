-- 019_batch_course_pricing_and_images.sql
-- Ensures every course, batch, package, and test series supports thumbnail image,
-- original price (MRP), offer/selling price, and validity label (e.g. "Till Exam", "Till CBT").

ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS validity_label text;

ALTER TABLE batches
  ADD COLUMN IF NOT EXISTS thumbnail_url text,
  ADD COLUMN IF NOT EXISTS original_price_paise integer NOT NULL DEFAULT 0 CHECK (original_price_paise >= 0),
  ADD COLUMN IF NOT EXISTS price_paise integer NOT NULL DEFAULT 0 CHECK (price_paise >= 0),
  ADD COLUMN IF NOT EXISTS validity_label text;

ALTER TABLE course_packages
  ADD COLUMN IF NOT EXISTS validity_label text;

ALTER TABLE test_series
  ADD COLUMN IF NOT EXISTS validity_label text;
