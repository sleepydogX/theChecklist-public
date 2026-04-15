-- 001_initial.sql — Full schema for theChecklist

-- Users (auth)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_admin BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Clients (organizations/companies being tested)
CREATE TABLE IF NOT EXISTS clients (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, name)
);

-- Engagements (a pentest project for a client)
CREATE TABLE IF NOT EXISTS engagements (
  id SERIAL PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Target Profiles (domains within an engagement)
CREATE TABLE IF NOT EXISTS target_profiles (
  id SERIAL PRIMARY KEY,
  engagement_id INTEGER NOT NULL REFERENCES engagements(id) ON DELETE CASCADE,
  domain VARCHAR(255) NOT NULL,
  domain_short VARCHAR(100),
  dc_ip VARCHAR(100),
  dc_fqdn VARCHAR(255),
  variables JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(engagement_id, domain)
);

-- Playbook State (per target profile — checkboxes, results, notes)
CREATE TABLE IF NOT EXISTS playbook_state (
  id SERIAL PRIMARY KEY,
  target_profile_id INTEGER NOT NULL REFERENCES target_profiles(id) ON DELETE CASCADE,
  checkboxes JSONB DEFAULT '{}',
  results JSONB DEFAULT '{}',
  notes JSONB DEFAULT '{}',
  collapsed JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(target_profile_id)
);

-- Shared variables (apply across all profiles in an engagement)
CREATE TABLE IF NOT EXISTS shared_variables (
  id SERIAL PRIMARY KEY,
  engagement_id INTEGER NOT NULL REFERENCES engagements(id) ON DELETE CASCADE,
  variables JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(engagement_id)
);

-- Settings (per user)
CREATE TABLE IF NOT EXISTS user_settings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  theme VARCHAR(20) DEFAULT 'dark',
  settings JSONB DEFAULT '{}',
  UNIQUE(user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_clients_user ON clients(user_id);
CREATE INDEX IF NOT EXISTS idx_engagements_client ON engagements(client_id);
CREATE INDEX IF NOT EXISTS idx_profiles_engagement ON target_profiles(engagement_id);
CREATE INDEX IF NOT EXISTS idx_state_profile ON playbook_state(target_profile_id);

-- Migration tracking
CREATE TABLE IF NOT EXISTS migrations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMPTZ DEFAULT NOW()
);
