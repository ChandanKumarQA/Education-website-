-- 003_finance_module.sql
-- Adds refunds, payment_webhook_events (idempotency), and extra order/payment metadata columns

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS original_amount_paise integer,
  ADD COLUMN IF NOT EXISTS discount_paise integer NOT NULL DEFAULT 0;

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS payment_gateway text NOT NULL DEFAULT 'razorpay',
  ADD COLUMN IF NOT EXISTS payment_method text;

CREATE TABLE IF NOT EXISTS refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  reason text,
  status text NOT NULL DEFAULT 'processed',
  gateway_refund_id text UNIQUE,
  processed_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_refunds_order ON refunds(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text UNIQUE NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);
