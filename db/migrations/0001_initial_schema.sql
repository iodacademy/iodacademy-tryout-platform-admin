-- TryoutIn — Initial PostgreSQL (Neon) Schema
-- Reference: docs/erd-neon.md (approved in PR #7)
-- Target: PostgreSQL 15+ (Neon Serverless)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- A. Pengguna, Staf & Keamanan
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  uid text PRIMARY KEY,
  human_id text NOT NULL UNIQUE,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  photo_url text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'user',
  city text NOT NULL DEFAULT '',
  province text NOT NULL DEFAULT '',
  institution text NOT NULL DEFAULT '',
  tryout_quota integer NOT NULL DEFAULT 0,
  total_quota_earned integer NOT NULL DEFAULT 0,
  diamond_balance integer NOT NULL DEFAULT 0,
  quota_expiry_date timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff (
  uid text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('super_admin', 'admin_lms', 'admin_sales')),
  access_code_hash text,
  photo_url text NOT NULL DEFAULT '',
  last_login timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  first_attempt_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_expires_at
  ON rate_limits (expires_at);

-- ============================================================================
-- B. Master Kategori, Tryout, Paket Soal & Soal
-- ============================================================================

CREATE TABLE IF NOT EXISTS categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  slug text UNIQUE,
  icon_slug text,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jenis_cat (
  id text PRIMARY KEY,
  category_id text REFERENCES categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_jenis_cat_category_id
  ON jenis_cat (category_id);

CREATE TABLE IF NOT EXISTS subtest_types (
  id text PRIMARY KEY,
  category_id text REFERENCES categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  scoring_type text NOT NULL DEFAULT 'standard',
  passing_grade integer DEFAULT 0,
  duration_minutes integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subtest_types_category_id
  ON subtest_types (category_id);

CREATE TABLE IF NOT EXISTS tryouts (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text,
  jenis_cat_id text REFERENCES jenis_cat(id) ON DELETE SET NULL,
  category_name text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'online', 'archived')),
  quota_cost integer NOT NULL DEFAULT 1,
  max_attempts integer NOT NULL DEFAULT 1,
  cover_image_url text,
  scoring_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tryouts_status
  ON tryouts (status);

CREATE INDEX IF NOT EXISTS idx_tryouts_jenis_cat_id
  ON tryouts (jenis_cat_id);

CREATE TABLE IF NOT EXISTS pakets (
  id text PRIMARY KEY,
  tryout_id text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE,
  name text NOT NULL,
  order_index integer NOT NULL DEFAULT 0,
  subtest_type_id text REFERENCES subtest_types(id) ON DELETE SET NULL,
  duration_minutes integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pakets_tryout_id_order
  ON pakets (tryout_id, order_index);

CREATE TABLE IF NOT EXISTS questions (
  id text PRIMARY KEY,
  paket_id text NOT NULL REFERENCES pakets(id) ON DELETE CASCADE,
  tryout_id text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE,
  order_index integer NOT NULL DEFAULT 0,
  question_text text NOT NULL,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  options jsonb NOT NULL,
  scoring_type text NOT NULL DEFAULT 'standard',
  correct_index integer,
  weighted_scores jsonb,
  explanation text,
  explanation_media jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_paket_id_order
  ON questions (paket_id, order_index);

CREATE INDEX IF NOT EXISTS idx_questions_tryout_id
  ON questions (tryout_id);

-- ============================================================================
-- C. Paket Penjualan, Transaksi Mayar & Kuota
-- ============================================================================

CREATE TABLE IF NOT EXISTS packages (
  id text PRIMARY KEY,
  name text NOT NULL,
  price integer NOT NULL,
  quota_amount integer NOT NULL DEFAULT 1,
  active_period text NOT NULL DEFAULT '6 Bulan',
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
  order_id text PRIMARY KEY,
  user_uid text NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  package_id text REFERENCES packages(id) ON DELETE SET NULL,
  package_name text NOT NULL,
  user_name text NOT NULL DEFAULT '',
  user_email text NOT NULL DEFAULT '',
  amount integer NOT NULL,
  quota_amount integer NOT NULL DEFAULT 1,
  active_period text NOT NULL DEFAULT '6 Bulan',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'settlement', 'failed', 'expired')),
  gateway text NOT NULL DEFAULT 'mayar' CHECK (gateway = 'mayar'),
  gateway_mode text NOT NULL DEFAULT 'production' CHECK (gateway_mode IN ('sandbox', 'production')),
  invoice_url text,
  mayar_invoice_id text UNIQUE,
  mayar_transaction_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_uid_created_at
  ON transactions (user_uid, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_status_created_at
  ON transactions (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_mayar_transaction_id
  ON transactions (mayar_transaction_id);

CREATE TABLE IF NOT EXISTS transaction_webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id text NOT NULL REFERENCES transactions(order_id) ON DELETE CASCADE,
  event text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  note text NOT NULL DEFAULT '',
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tx_webhook_logs_order_id_received_at
  ON transaction_webhook_logs (order_id, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_tx_webhook_logs_received_at
  ON transaction_webhook_logs (received_at);

CREATE TABLE IF NOT EXISTS quota_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uid text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('credit', 'debit')),
  amount integer NOT NULL,
  balance_before integer NOT NULL,
  balance_after integer NOT NULL,
  ref_type text NOT NULL CHECK (ref_type IN ('purchase', 'activation', 'expiration')),
  ref_id text NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quota_transactions_user_uid_created_at
  ON quota_transactions (user_uid, created_at DESC);

-- ============================================================================
-- D. Event, Aktivasi & Sesi Ujian Peserta
-- ============================================================================

CREATE TABLE IF NOT EXISTS events (
  id text PRIMARY KEY,
  title text NOT NULL,
  tryout_id text REFERENCES tryouts(id) ON DELETE SET NULL,
  category_id text REFERENCES categories(id) ON DELETE SET NULL,
  start_time timestamptz,
  end_time timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_active_tryouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uid text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  tryout_id text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE,
  activated_at timestamptz NOT NULL DEFAULT now(),
  quota_used integer NOT NULL DEFAULT 1,
  attempt_count integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 1,
  best_score numeric(8, 2),
  best_session_id text,
  assigned_pakets jsonb NOT NULL DEFAULT '[]'::jsonb,
  revealed_pakets jsonb NOT NULL DEFAULT '[]'::jsonb,
  CONSTRAINT uq_user_active_tryouts_user_tryout UNIQUE (user_uid, tryout_id)
);

CREATE TABLE IF NOT EXISTS event_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uid text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  event_id text NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  transaction_id text REFERENCES transactions(order_id) ON DELETE SET NULL,
  activated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  is_expired boolean NOT NULL DEFAULT false,
  attempt_count integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 1,
  best_score numeric(8, 2),
  CONSTRAINT uq_event_access_user_event UNIQUE (user_uid, event_id)
);

CREATE TABLE IF NOT EXISTS tryout_sessions (
  session_id text PRIMARY KEY,
  user_uid text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  tryout_id text NOT NULL REFERENCES tryouts(id) ON DELETE CASCADE,
  paket_id text NOT NULL REFERENCES pakets(id) ON DELETE CASCADE,
  source_type text NOT NULL CHECK (source_type IN ('mandiri', 'event')),
  source_id text NOT NULL,
  attempt_number integer NOT NULL DEFAULT 1,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'finished', 'timeout')),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  subtest_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  subtest_timings jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_score numeric(8, 2) NOT NULL DEFAULT 0,
  time_used_seconds integer NOT NULL DEFAULT 0,
  fullscreen_exit_count integer NOT NULL DEFAULT 0,
  current_subtest_index integer NOT NULL DEFAULT 0,
  province text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tryout_sessions_user_tryout
  ON tryout_sessions (user_uid, tryout_id);

CREATE INDEX IF NOT EXISTS idx_tryout_sessions_leaderboard
  ON tryout_sessions (tryout_id, paket_id, total_score DESC);

-- ============================================================================
-- E. Pengumuman, Landing Page & Pengaturan
-- ============================================================================

CREATE TABLE IF NOT EXISTS announcements (
  id text PRIMARY KEY,
  title text NOT NULL,
  content text,
  start_time timestamptz,
  end_time timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  locations jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS announcement_submissions (
  id text PRIMARY KEY,
  announcement_id text NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_uid text REFERENCES users(uid) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcement_submissions_announcement_id
  ON announcement_submissions (announcement_id);

CREATE TABLE IF NOT EXISTS landing_pages (
  id text PRIMARY KEY,
  slug text UNIQUE,
  title text,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
