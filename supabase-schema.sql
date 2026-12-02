-- Run this once in Supabase SQL Editor if you connect with SUPABASE_URL + SUPABASE_SECRET_KEY
-- (If you configure DATABASE_URL instead, the server creates these tables automatically.)

CREATE TABLE IF NOT EXISTS network_subscriptions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  client_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  plan_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  max_devices INTEGER NOT NULL DEFAULT 500,
  active_devices TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS content_overrides (
  item_id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL DEFAULT 'vod',
  original_name TEXT NOT NULL,
  custom_name TEXT NOT NULL,
  custom_image TEXT DEFAULT '',
  badge TEXT DEFAULT '',
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS portal_settings (
  key TEXT PRIMARY KEY,
  brand_name TEXT NOT NULL,
  announcement TEXT NOT NULL DEFAULT '',
  require_subscription BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_number TEXT NOT NULL DEFAULT '776668370',
  default_fg_code TEXT NOT NULL DEFAULT '232425',
  admin_pin TEXT NOT NULL DEFAULT '1234'
);

CREATE TABLE IF NOT EXISTS app_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL DEFAULT 'manual',
  status TEXT NOT NULL DEFAULT 'active',
  plan_name TEXT NOT NULL DEFAULT 'الباقة المجانية',
  points INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  data_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_predictions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  match_id TEXT NOT NULL DEFAULT '',
  game_id INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  updated_at TEXT NOT NULL,
  data_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_kv_config (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Enable Row Level Security so browser/publishable keys cannot read or modify server tables
ALTER TABLE network_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE portal_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_kv_config ENABLE ROW LEVEL SECURITY;
