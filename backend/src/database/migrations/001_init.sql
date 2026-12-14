CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE user_role AS ENUM ('student','teacher','admin');
CREATE TYPE order_status AS ENUM ('created','paid','failed','refunded');
CREATE TYPE test_category AS ENUM ('free','paid','practice','mock','full_length');
CREATE TYPE attempt_status AS ENUM ('in_progress','submitted','auto_submitted');
CREATE TYPE content_status AS ENUM ('draft','pending_approval','approved','rejected');

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE,
  mobile text UNIQUE,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  role user_role NOT NULL DEFAULT 'student',
  is_active boolean NOT NULL DEFAULT true,
  fcm_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE student_profiles (user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, dob date, city text, avatar_url text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE teacher_profiles (user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, bio text, qualification text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text UNIQUE NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES categories(id), title text NOT NULL, description text,
  price_paise integer NOT NULL CHECK (price_paise >= 0), thumbnail_url text,
  is_published boolean NOT NULL DEFAULT false, created_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE INDEX idx_courses_published ON courses(is_published, created_at DESC);
CREATE TABLE subjects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE, name text NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE chapters (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE, title text NOT NULL, position int NOT NULL DEFAULT 0, created_at timestamptz DEFAULT now());
CREATE TABLE topics (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), chapter_id uuid NOT NULL REFERENCES chapters(id) ON DELETE CASCADE, title text NOT NULL, position int NOT NULL DEFAULT 0, created_at timestamptz DEFAULT now());
CREATE TABLE lectures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  title text NOT NULL, provider_video_id text, duration_sec int, pdf_key text,
  status content_status NOT NULL DEFAULT 'pending_approval', uploaded_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE batches (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid NOT NULL REFERENCES courses(id), teacher_id uuid REFERENCES users(id), name text NOT NULL, start_date date, end_date date, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE batch_students (batch_id uuid REFERENCES batches(id) ON DELETE CASCADE, student_id uuid REFERENCES users(id) ON DELETE CASCADE, joined_at timestamptz DEFAULT now(), PRIMARY KEY (batch_id, student_id));
CREATE INDEX idx_batch_students_student ON batch_students(student_id);
CREATE TABLE live_classes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), batch_id uuid NOT NULL REFERENCES batches(id), teacher_id uuid NOT NULL REFERENCES users(id), title text NOT NULL, provider text NOT NULL DEFAULT 'livekit', room_name text, starts_at timestamptz NOT NULL, ends_at timestamptz, recording_url_key text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE INDEX idx_live_start ON live_classes(starts_at);
CREATE TABLE attendance (live_class_id uuid REFERENCES live_classes(id) ON DELETE CASCADE, student_id uuid REFERENCES users(id) ON DELETE CASCADE, joined_at timestamptz DEFAULT now(), left_at timestamptz, PRIMARY KEY (live_class_id, student_id));
CREATE TABLE coupons (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text UNIQUE NOT NULL, percent_off int CHECK (percent_off BETWEEN 1 AND 100), flat_off_paise int, max_uses int, used_count int NOT NULL DEFAULT 0, expires_at timestamptz, created_at timestamptz DEFAULT now());
CREATE TABLE orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), course_id uuid NOT NULL REFERENCES courses(id), coupon_id uuid REFERENCES coupons(id), amount_paise integer NOT NULL, status order_status NOT NULL DEFAULT 'created', razorpay_order_id text UNIQUE, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE INDEX idx_orders_user ON orders(user_id, created_at DESC);
CREATE TABLE payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id), razorpay_payment_id text UNIQUE NOT NULL, amount_paise integer NOT NULL, status text NOT NULL, raw jsonb, created_at timestamptz DEFAULT now());
CREATE TABLE course_enrollments (user_id uuid REFERENCES users(id) ON DELETE CASCADE, course_id uuid REFERENCES courses(id) ON DELETE CASCADE, order_id uuid REFERENCES orders(id), enrolled_at timestamptz DEFAULT now(), PRIMARY KEY (user_id, course_id));
CREATE TABLE test_series (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_id uuid REFERENCES courses(id), title text NOT NULL, category test_category NOT NULL DEFAULT 'practice', created_by uuid REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE TABLE tests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), series_id uuid NOT NULL REFERENCES test_series(id) ON DELETE CASCADE, title text NOT NULL, duration_min int NOT NULL CHECK (duration_min > 0), marks_per_question numeric NOT NULL DEFAULT 1, negative_marks numeric NOT NULL DEFAULT 0, question_limit int, shuffle_questions boolean DEFAULT true, shuffle_options boolean DEFAULT true, is_published boolean DEFAULT false, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE questions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), test_id uuid NOT NULL REFERENCES tests(id) ON DELETE CASCADE, subject_id uuid REFERENCES subjects(id), chapter_id uuid REFERENCES chapters(id), body text NOT NULL, explanation text, created_by uuid REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE INDEX idx_questions_test ON questions(test_id);
CREATE TABLE question_options (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE, body text NOT NULL, is_correct boolean NOT NULL DEFAULT false);
CREATE INDEX idx_options_q ON question_options(question_id);
CREATE TABLE test_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), test_id uuid NOT NULL REFERENCES tests(id), user_id uuid NOT NULL REFERENCES users(id), question_ids uuid[] NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), deadline timestamptz NOT NULL, submitted_at timestamptz, status attempt_status NOT NULL DEFAULT 'in_progress', score numeric, correct_count int, wrong_count int, accuracy numeric);
CREATE INDEX idx_attempts_user ON test_attempts(user_id, started_at DESC);
CREATE INDEX idx_attempts_test_score ON test_attempts(test_id, score DESC);
CREATE TABLE student_answers (attempt_id uuid REFERENCES test_attempts(id) ON DELETE CASCADE, question_id uuid REFERENCES questions(id), option_id uuid REFERENCES question_options(id), marked_for_review boolean DEFAULT false, is_correct boolean, PRIMARY KEY (attempt_id, question_id));
CREATE TABLE notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE CASCADE, title text NOT NULL, body text, is_read boolean DEFAULT false, created_at timestamptz DEFAULT now());
CREATE INDEX idx_notif_user ON notifications(user_id, created_at DESC);
CREATE TABLE video_progress (user_id uuid REFERENCES users(id) ON DELETE CASCADE, lecture_id uuid REFERENCES lectures(id) ON DELETE CASCADE, position_sec int NOT NULL DEFAULT 0, completed boolean DEFAULT false, updated_at timestamptz DEFAULT now(), PRIMARY KEY (user_id, lecture_id));
CREATE TABLE announcements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, body text, batch_id uuid REFERENCES batches(id), created_by uuid REFERENCES users(id), created_at timestamptz DEFAULT now());
CREATE TABLE audit_logs (id bigserial PRIMARY KEY, actor_id uuid, action text NOT NULL, entity text, entity_id text, meta jsonb, created_at timestamptz DEFAULT now());
CREATE TABLE refresh_tokens (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, revoked boolean DEFAULT false);
