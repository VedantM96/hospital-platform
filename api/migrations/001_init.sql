-- hospital-platform initial schema (SQLite-compatible; Postgres port
-- needed before production — see README).

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','moderator','hospital')),
    hospital_slug TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hospitals (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    type TEXT,
    facts TEXT NOT NULL DEFAULT '{}',
    source TEXT NOT NULL,
    checked_date TEXT NOT NULL,
    contact_phone TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS doctors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hospital_slug TEXT NOT NULL REFERENCES hospitals(slug),
    name TEXT NOT NULL,
    affiliation TEXT,
    source TEXT NOT NULL,
    checked_date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    hospital_slug TEXT NOT NULL REFERENCES hospitals(slug),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','approved','rejected','hidden')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS billing_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    hospital_slug TEXT NOT NULL REFERENCES hospitals(slug),
    categories TEXT NOT NULL DEFAULT '[]',
    consent_at TEXT NOT NULL,
    outcome TEXT NOT NULL DEFAULT 'pending'
        CHECK (outcome IN ('pending','explained','corrected','unresolved')),
    verification TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification IN ('pending','verified','rejected')),
    client_token TEXT UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hospital_replies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id INTEGER NOT NULL REFERENCES billing_cases(id),
    author_role TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS moderation_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_type TEXT NOT NULL,           -- 'review' | 'billing_case'
    target_id INTEGER NOT NULL,
    actor TEXT NOT NULL,                 -- user id or 'system'
    action TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS otp_codes (
    phone TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    expires_at REAL NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_reviews_hospital ON reviews(hospital_slug, status);
CREATE INDEX IF NOT EXISTS idx_cases_hospital ON billing_cases(hospital_slug, verification);
CREATE INDEX IF NOT EXISTS idx_cases_user ON billing_cases(user_id);
