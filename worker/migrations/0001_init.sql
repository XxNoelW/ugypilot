-- ÜgyPilot. Membership rows are written only by the operator (see DEPLOY.md), never by the app UI.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  locale TEXT NOT NULL DEFAULT 'hu',
  age_confirmed_at TEXT NOT NULL,
  ai_disclosed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE login_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  age_confirmed INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE entitlements (
  user_id TEXT PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'max',
  status TEXT NOT NULL,
  period_end TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE webauthn_challenges (
  id TEXT PRIMARY KEY,
  email TEXT,
  user_id TEXT,
  challenge TEXT NOT NULL,
  kind TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE cases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  type TEXT,
  sender TEXT,
  amount REAL,
  currency TEXT,
  due_at TEXT,
  risk_level TEXT NOT NULL DEFAULT 'low',
  status TEXT NOT NULL DEFAULT 'open',
  summary TEXT,
  ignored TEXT,
  created_at TEXT NOT NULL,
  solved_at TEXT
);

CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  case_id TEXT,
  kind TEXT NOT NULL DEFAULT 'letter',
  r2_key TEXT,
  mime TEXT,
  sha256 TEXT,
  text TEXT,
  bytes INTEGER NOT NULL DEFAULT 0,
  body_b64 TEXT,
  expires_at TEXT,
  kept INTEGER NOT NULL DEFAULT 0,
  filename TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE facts (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  document_id TEXT,
  key TEXT NOT NULL,
  value TEXT,
  confidence TEXT NOT NULL,
  source_span TEXT,
  needs_review INTEGER NOT NULL DEFAULT 0,
  confirmed_by_user INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE steps (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  text TEXT NOT NULL,
  due_at TEXT,
  done_at TEXT,
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE drafts (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'polite',
  body TEXT NOT NULL,
  ai_generated INTEGER NOT NULL DEFAULT 1,
  citation TEXT,
  created_at TEXT NOT NULL,
  sent_marked_at TEXT
);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  type TEXT NOT NULL,
  at TEXT NOT NULL,
  payload TEXT
);

CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  case_id TEXT,
  document_id TEXT,
  user_id TEXT NOT NULL,
  fire_on TEXT NOT NULL,
  offset_days INTEGER NOT NULL,
  channel TEXT NOT NULL,
  sent_at TEXT
);

CREATE TABLE chats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  scope TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  role TEXT NOT NULL,
  body TEXT NOT NULL,
  citations TEXT,
  ai_generated INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE usage (
  user_id TEXT NOT NULL,
  month TEXT NOT NULL,
  analyses INTEGER NOT NULL DEFAULT 0,
  questions INTEGER NOT NULL DEFAULT 0,
  drafts INTEGER NOT NULL DEFAULT 0,
  storage_bytes INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, month)
);

CREATE TABLE prefs (
  user_id TEXT PRIMARY KEY,
  push INTEGER NOT NULL DEFAULT 1,
  email_reminders INTEGER NOT NULL DEFAULT 1,
  remind_offsets TEXT NOT NULL DEFAULT '7,3,1,0',
  briefing_time TEXT NOT NULL DEFAULT '08:00',
  text_size TEXT NOT NULL DEFAULT 'normal',
  theme TEXT NOT NULL DEFAULT 'system',
  locale TEXT NOT NULL DEFAULT 'hu'
);

CREATE TABLE demo_usage (
  ip_hash TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, day)
);

CREATE TABLE mail_log (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE rate_limits (
  bucket TEXT NOT NULL,
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (bucket, window_start)
);

CREATE INDEX idx_cases_user ON cases(user_id);
CREATE INDEX idx_docs_user ON documents(user_id);
CREATE INDEX idx_docs_case ON documents(case_id);
CREATE INDEX idx_facts_case ON facts(case_id);
CREATE INDEX idx_steps_case ON steps(case_id);
CREATE INDEX idx_reminders_fire ON reminders(fire_on, sent_at);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_messages_chat ON messages(chat_id);
