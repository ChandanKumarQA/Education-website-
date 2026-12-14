-- 006_live_classroom.sql
-- Adds live classroom messages, participant permissions, and recordings

ALTER TABLE live_classes
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS recording_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS live_class_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  live_class_id uuid NOT NULL REFERENCES live_classes(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message text NOT NULL,
  message_type text NOT NULL DEFAULT 'text',
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_lc_messages_class ON live_class_messages(live_class_id, created_at ASC);

CREATE TABLE IF NOT EXISTS live_class_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  live_class_id uuid NOT NULL REFERENCES live_classes(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  can_publish_audio boolean NOT NULL DEFAULT false,
  can_publish_video boolean NOT NULL DEFAULT false,
  can_send_chat boolean NOT NULL DEFAULT true,
  hand_raised boolean NOT NULL DEFAULT false,
  UNIQUE (live_class_id, participant_id)
);

CREATE TABLE IF NOT EXISTS live_class_recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  live_class_id uuid NOT NULL REFERENCES live_classes(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  video_asset_id text NOT NULL,
  recording_status text NOT NULL DEFAULT 'processing',
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
