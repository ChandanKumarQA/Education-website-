-- 008_preparena_rbac_pass_exams.sql
-- PrepArena Core: RBAC, Identity Security, Pass/Subscription/Commerce/Entitlements,
-- Exams, Question Bank v2 (versioned, multilingual, reviewable), Test Engine v2.
-- Backwards-compatible with migrations 001..007.

-- 1. Extend existing users & audit_logs tables
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS mobile_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_login_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE student_profiles
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS language char(2) NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS target_exams uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS guardian_consent_at timestamptz;

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS before_data jsonb,
  ADD COLUMN IF NOT EXISTS after_data jsonb,
  ADD COLUMN IF NOT EXISTS ip text;

-- 2. Fine-grained RBAC
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  description text,
  module text NOT NULL DEFAULT 'general'
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

-- 3. Identity security: OIDC identities, devices, session families, password resets, lockouts, deletions, consents
CREATE TABLE IF NOT EXISTS user_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  subject text NOT NULL,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, subject)
);

CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_key text NOT NULL,
  platform text NOT NULL DEFAULT 'web',
  device_name text,
  push_token text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_key)
);
CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_id, revoked_at);

ALTER TABLE refresh_tokens
  ADD COLUMN IF NOT EXISTS family_id uuid DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS device_id uuid REFERENCES devices(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS idx_refresh_family ON refresh_tokens(family_id);

CREATE TABLE IF NOT EXISTS password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_attempts (
  id bigserial PRIMARY KEY,
  identifier text NOT NULL,
  ip text,
  succeeded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_id_time ON login_attempts(identifier, created_at DESC);

CREATE TABLE IF NOT EXISTS account_deletions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason text,
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);

CREATE TABLE IF NOT EXISTS consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL,
  version text NOT NULL DEFAULT '1.0',
  granted boolean NOT NULL DEFAULT true,
  source text NOT NULL DEFAULT 'web',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_consents_user ON consents(user_id, type);

-- 4. Pass, Subscription Plans, Benefits, Coupons v2, Orders, Payments, Refunds, Invoices, Entitlements, Wallet, Activation Codes
CREATE TABLE IF NOT EXISTS plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  is_recommended boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS plan_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1,
  price_paise bigint NOT NULL CHECK (price_paise > 0),
  original_price_paise bigint NOT NULL CHECK (original_price_paise >= price_paise),
  validity_days integer NOT NULL CHECK (validity_days BETWEEN 1 AND 1095),
  device_limit integer NOT NULL DEFAULT 2 CHECK (device_limit BETWEEN 1 AND 5),
  allow_downloads boolean NOT NULL DEFAULT false,
  exam_scope jsonb NOT NULL DEFAULT '{"type":"all"}'::jsonb,
  apple_product_id text,
  google_product_id text,
  is_current boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, version)
);
CREATE INDEX IF NOT EXISTS idx_plan_versions_plan_current ON plan_versions(plan_id, is_current);

CREATE TABLE IF NOT EXISTS benefits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  label text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS plan_benefits (
  plan_version_id uuid NOT NULL REFERENCES plan_versions(id) ON DELETE CASCADE,
  benefit_id uuid NOT NULL REFERENCES benefits(id) ON DELETE CASCADE,
  quota text,
  PRIMARY KEY (plan_version_id, benefit_id)
);

ALTER TABLE coupons
  ADD COLUMN IF NOT EXISTS discount_type text NOT NULL DEFAULT 'percent',
  ADD COLUMN IF NOT EXISTS max_discount_paise bigint,
  ADD COLUMN IF NOT EXISTS min_order_paise bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS user_limit integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS first_purchase_only boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS applicable_plan_ids uuid[],
  ADD COLUMN IF NOT EXISTS channels text[] NOT NULL DEFAULT ARRAY['web'],
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS description text;

CREATE TABLE IF NOT EXISTS pass_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  plan_version_id uuid NOT NULL REFERENCES plan_versions(id),
  coupon_id uuid REFERENCES coupons(id),
  coupon_code text,
  idempotency_key text NOT NULL,
  channel text NOT NULL DEFAULT 'web',
  status text NOT NULL DEFAULT 'created',
  subtotal_paise bigint NOT NULL,
  discount_paise bigint NOT NULL DEFAULT 0,
  wallet_used_paise bigint NOT NULL DEFAULT 0,
  proration_credit_paise bigint NOT NULL DEFAULT 0,
  tax_paise bigint NOT NULL DEFAULT 0,
  total_paise bigint NOT NULL,
  gateway text NOT NULL DEFAULT 'razorpay',
  gateway_order_id text UNIQUE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 minutes'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_pass_orders_user ON pass_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pass_orders_status ON pass_orders(status, expires_at);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES coupons(id),
  user_id uuid NOT NULL REFERENCES users(id),
  pass_order_id uuid UNIQUE REFERENCES pass_orders(id) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'reserved',
  discount_paise bigint NOT NULL DEFAULT 0,
  reserved_until timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_lookup ON coupon_redemptions(coupon_id, user_id, state);

CREATE TABLE IF NOT EXISTS pass_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_order_id uuid NOT NULL REFERENCES pass_orders(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_order_id text,
  provider_payment_id text NOT NULL,
  method text,
  amount_paise bigint NOT NULL,
  status text NOT NULL,
  raw jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_payment_id)
);
CREATE INDEX IF NOT EXISTS idx_pass_payments_order ON pass_payments(pass_order_id);

CREATE TABLE IF NOT EXISTS pass_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_payment_id uuid NOT NULL REFERENCES pass_payments(id),
  pass_order_id uuid NOT NULL REFERENCES pass_orders(id),
  user_id uuid NOT NULL REFERENCES users(id),
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'requested',
  revoke_access boolean NOT NULL DEFAULT true,
  requested_by uuid REFERENCES users(id),
  approved_by uuid REFERENCES users(id),
  provider_refund_id text UNIQUE,
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pass_refunds_status ON pass_refunds(status, created_at DESC);

CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START 1;

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_order_id uuid NOT NULL REFERENCES pass_orders(id),
  user_id uuid NOT NULL REFERENCES users(id),
  number text UNIQUE NOT NULL,
  type text NOT NULL DEFAULT 'invoice',
  subtotal_paise bigint NOT NULL,
  discount_paise bigint NOT NULL DEFAULT 0,
  tax_paise bigint NOT NULL DEFAULT 0,
  total_paise bigint NOT NULL,
  currency char(3) NOT NULL DEFAULT 'INR',
  billing_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_invoices_user ON invoices(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  plan_version_id uuid NOT NULL REFERENCES plan_versions(id),
  pass_order_id uuid REFERENCES pass_orders(id),
  status text NOT NULL DEFAULT 'pending',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  grace_ends_at timestamptz,
  auto_renew boolean NOT NULL DEFAULT false,
  cancelled_at timestamptz,
  channel text NOT NULL DEFAULT 'web',
  store_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions(user_id, status, ends_at DESC);

CREATE TABLE IF NOT EXISTS entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key text NOT NULL,
  scope jsonb NOT NULL DEFAULT '{"type":"all"}'::jsonb,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  source_type text NOT NULL,
  source_id text,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_entitlements_active ON entitlements(user_id, key, ends_at) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS wallet_ledger (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_paise bigint NOT NULL,
  reason text NOT NULL,
  ref_type text,
  ref_id text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wallet_user ON wallet_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS activation_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text UNIQUE NOT NULL,
  code_prefix text NOT NULL,
  plan_version_id uuid REFERENCES plan_versions(id),
  product_name text NOT NULL,
  validity_days integer NOT NULL DEFAULT 365,
  max_uses integer NOT NULL DEFAULT 1,
  used_count integer NOT NULL DEFAULT 0,
  is_stackable boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id uuid NOT NULL REFERENCES activation_codes(id),
  user_id uuid NOT NULL REFERENCES users(id),
  code_masked text NOT NULL,
  product_name text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code_id, user_id)
);

CREATE TABLE IF NOT EXISTS activation_attempts (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  succeeded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activation_attempts_user ON activation_attempts(user_id, created_at DESC);

-- 5. Exam Hierarchy & Question Bank v2
CREATE TABLE IF NOT EXISTS exam_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text,
  icon text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES exam_categories(id),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  short_name text,
  description text,
  logo_url text,
  languages text[] NOT NULL DEFAULT ARRAY['en', 'hi'],
  pattern jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_popular boolean NOT NULL DEFAULT false,
  is_upcoming boolean NOT NULL DEFAULT false,
  exam_date date,
  status text NOT NULL DEFAULT 'active',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_exams_category ON exams(category_id, sort_order);

CREATE TABLE IF NOT EXISTS exam_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text UNIQUE NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exam_subject_map (
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES exam_subjects(id) ON DELETE CASCADE,
  PRIMARY KEY (exam_id, subject_id)
);

CREATE TABLE IF NOT EXISTS topic_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES exam_subjects(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES topic_nodes(id) ON DELETE SET NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_topic_nodes_subject ON topic_nodes(subject_id, parent_id);

CREATE TABLE IF NOT EXISTS question_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  passage jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS question_bank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  type text NOT NULL DEFAULT 'single_mcq',
  subject_id uuid REFERENCES exam_subjects(id),
  topic_id uuid REFERENCES topic_nodes(id),
  group_id uuid REFERENCES question_groups(id),
  difficulty smallint NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 3),
  status text NOT NULL DEFAULT 'draft',
  current_version integer NOT NULL DEFAULT 1,
  tags text[] NOT NULL DEFAULT '{}',
  source text,
  author_id uuid REFERENCES users(id),
  report_count integer NOT NULL DEFAULT 0,
  is_urgent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_qbank_lookup ON question_bank(subject_id, topic_id, difficulty, status);

CREATE TABLE IF NOT EXISTS question_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  version integer NOT NULL,
  content jsonb NOT NULL,
  answer jsonb NOT NULL,
  explanation jsonb NOT NULL DEFAULT '{}'::jsonb,
  marks numeric(6,2) NOT NULL DEFAULT 2,
  negative_marks numeric(6,2) NOT NULL DEFAULT 0.5,
  reviewer_id uuid REFERENCES users(id),
  review_status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, version)
);

CREATE TABLE IF NOT EXISTS question_exams (
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  PRIMARY KEY (question_id, exam_id)
);

CREATE TABLE IF NOT EXISTS question_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  version integer NOT NULL,
  reviewer_id uuid NOT NULL REFERENCES users(id),
  decision text NOT NULL,
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS question_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qreports_status ON question_reports(status, created_at DESC);

-- Extend test_series and tests for PrepArena features
ALTER TABLE test_series
  ADD COLUMN IF NOT EXISTS exam_id uuid REFERENCES exams(id),
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

ALTER TABLE tests
  ADD COLUMN IF NOT EXISTS exam_id uuid REFERENCES exams(id),
  ADD COLUMN IF NOT EXISTS test_type text NOT NULL DEFAULT 'full_mock',
  ADD COLUMN IF NOT EXISTS starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS late_cutoff_at timestamptz,
  ADD COLUMN IF NOT EXISTS max_attempts smallint NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS is_pausable boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS floor_score_zero boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS evaluate_marked_answered boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS languages text[] NOT NULL DEFAULT ARRAY['en', 'hi'],
  ADD COLUMN IF NOT EXISTS total_marks numeric(8,2),
  ADD COLUMN IF NOT EXISTS instructions text,
  ADD COLUMN IF NOT EXISTS quiz_date date;

ALTER TABLE test_attempts
  ADD COLUMN IF NOT EXISTS attempt_no smallint NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS seed bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_key text,
  ADD COLUMN IF NOT EXISTS time_spent_sec integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unattempted_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rank integer,
  ADD COLUMN IF NOT EXISTS percentile numeric(6,2),
  ADD COLUMN IF NOT EXISTS breakdown jsonb;

ALTER TABLE student_answers
  ADD COLUMN IF NOT EXISTS client_seq integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS time_ms integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS answer_payload jsonb,
  ADD COLUMN IF NOT EXISTS is_late boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS marks_awarded numeric(6,2),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS test_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  name text NOT NULL,
  duration_sec integer,
  cutoff_marks numeric(6,2),
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS test_section_questions (
  section_id uuid NOT NULL REFERENCES test_sections(id) ON DELETE CASCADE,
  question_version_id uuid NOT NULL REFERENCES question_versions(id),
  sort_order integer NOT NULL DEFAULT 0,
  marks numeric(6,2),
  negative_marks numeric(6,2),
  PRIMARY KEY (section_id, question_version_id)
);

CREATE TABLE IF NOT EXISTS pyp_papers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES exams(id),
  test_id uuid REFERENCES tests(id) ON DELETE SET NULL,
  title text NOT NULL,
  year integer NOT NULL,
  shift text NOT NULL DEFAULT 'Shift 1',
  exam_date date,
  source text,
  is_memory_based boolean NOT NULL DEFAULT false,
  pdf_key text,
  access_type text NOT NULL DEFAULT 'free',
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, year, shift, title)
);

CREATE TABLE IF NOT EXISTS practice_answers (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  topic_id uuid REFERENCES topic_nodes(id),
  is_correct boolean NOT NULL,
  time_ms integer NOT NULL DEFAULT 0,
  answered_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_practice_user_date ON practice_answers(user_id, answered_date);

CREATE TABLE IF NOT EXISTS topic_stats (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id uuid NOT NULL REFERENCES topic_nodes(id) ON DELETE CASCADE,
  attempted integer NOT NULL DEFAULT 0,
  correct integer NOT NULL DEFAULT 0,
  total_time_ms bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_id)
);
