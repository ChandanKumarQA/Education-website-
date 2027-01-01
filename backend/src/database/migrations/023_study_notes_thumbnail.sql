-- 023_study_notes_thumbnail.sql
-- Adds optional cover/thumbnail image URL to study_notes (study material).

ALTER TABLE study_notes
  ADD COLUMN IF NOT EXISTS thumbnail_url text;
