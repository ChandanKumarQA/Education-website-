-- 020_current_affairs_pricing_and_images.sql
-- Adds image thumbnail, free/paid access type, MRP, offer price, and validity
-- metadata to current_affairs (matching courses, batches, packages & test series).

ALTER TABLE current_affairs
  ADD COLUMN IF NOT EXISTS thumbnail_url text,
  ADD COLUMN IF NOT EXISTS access_type text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS original_price_paise integer NOT NULL DEFAULT 0 CHECK (original_price_paise >= 0),
  ADD COLUMN IF NOT EXISTS price_paise integer NOT NULL DEFAULT 0 CHECK (price_paise >= 0),
  ADD COLUMN IF NOT EXISTS validity_days integer,
  ADD COLUMN IF NOT EXISTS validity_label text;
