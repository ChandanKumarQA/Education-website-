ALTER TABLE live_classes ADD COLUMN reminder_sent boolean NOT NULL DEFAULT false;
ALTER TABLE tests ADD COLUMN category_override test_category;
CREATE TABLE otp_codes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), mobile text NOT NULL, code_hash text NOT NULL, expires_at timestamptz NOT NULL, attempts int NOT NULL DEFAULT 0, used boolean NOT NULL DEFAULT false, created_at timestamptz DEFAULT now());
CREATE INDEX idx_otp_mobile ON otp_codes(mobile, created_at DESC);
CREATE TABLE support_tickets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), subject text NOT NULL, message text NOT NULL, status text NOT NULL DEFAULT 'open', created_at timestamptz DEFAULT now());
CREATE TABLE banners (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), image_url text NOT NULL, link_url text, position int DEFAULT 0, is_active boolean DEFAULT true, created_at timestamptz DEFAULT now());
CREATE TABLE system_settings (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz DEFAULT now());
CREATE INDEX idx_lectures_topic ON lectures(topic_id);
CREATE INDEX idx_attempts_test ON test_attempts(test_id);
