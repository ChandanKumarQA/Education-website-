-- 022_books_store_pricing_and_categories.sql
-- Adds original_price_paise (MRP), validity_label, book_category (gate, railway, ssc, etc.),
-- is_featured (trending), and optional badge_label to books.

ALTER TABLE books
  ADD COLUMN IF NOT EXISTS original_price_paise bigint NOT NULL DEFAULT 0 CHECK (original_price_paise >= 0),
  ADD COLUMN IF NOT EXISTS validity_label text,
  ADD COLUMN IF NOT EXISTS book_category text,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS badge_label text;

CREATE INDEX IF NOT EXISTS idx_books_category ON books(book_category, is_featured) WHERE deleted_at IS NULL;
