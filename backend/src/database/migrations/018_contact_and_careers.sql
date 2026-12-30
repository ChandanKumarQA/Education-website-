-- 018_contact_and_careers.sql
-- Adds PostgreSQL persistence for public Contact Us inquiries and Careers applications.

CREATE TABLE IF NOT EXISTS contact_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  mobile text,
  subject text NOT NULL,
  message text NOT NULL,
  order_ref text,
  status text NOT NULL DEFAULT 'open', -- open | in_progress | resolved
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_contact_inquiries_status ON contact_inquiries(status, created_at DESC);

CREATE TABLE IF NOT EXISTS career_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  mobile text,
  role_applied text NOT NULL,
  experience_years numeric(4,1) NOT NULL DEFAULT 0,
  portfolio_url text,
  message text,
  status text NOT NULL DEFAULT 'new', -- new | shortlisted | rejected | hired
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_career_applications_status ON career_applications(status, created_at DESC);
