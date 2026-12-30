-- 013_seo_metadata_and_analytics.sql
-- Extends seo_meta for complete Technical & On-Page SEO management across Exams, Branches, Courses, Test Series & Blogs.

ALTER TABLE seo_meta
  ADD COLUMN IF NOT EXISTS focus_keyword text,
  ADD COLUMN IF NOT EXISTS is_indexable boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS custom_slug text,
  ADD COLUMN IF NOT EXISTS h1_override text,
  ADD COLUMN IF NOT EXISTS seo_content text,
  ADD COLUMN IF NOT EXISTS entity_type text NOT NULL DEFAULT 'page',
  ADD COLUMN IF NOT EXISTS faq_json jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_seo_meta_entity_type ON seo_meta(entity_type);
CREATE INDEX IF NOT EXISTS idx_seo_meta_indexable ON seo_meta(is_indexable);
