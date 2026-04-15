-- 004_playbook_templates.sql — Playbook template system

-- Playbook Templates (library of reusable playbooks)
CREATE TABLE IF NOT EXISTS playbook_templates (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  version VARCHAR(50) DEFAULT '1.0',
  description TEXT,
  category VARCHAR(100) DEFAULT 'general',
  type VARCHAR(50) DEFAULT 'guided',  -- 'guided' | 'canvas' | 'jupyter'
  phases JSONB DEFAULT '[]',
  variables JSONB DEFAULT '[]',
  ai_prompts JSONB DEFAULT '{}',
  ai_dependencies JSONB DEFAULT '{}',
  checklist JSONB DEFAULT '[]',
  is_system BOOLEAN DEFAULT false,
  created_by INTEGER REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Link engagements to playbook templates (one engagement can have multiple playbooks)
CREATE TABLE IF NOT EXISTS engagement_playbooks (
  id SERIAL PRIMARY KEY,
  engagement_id INTEGER NOT NULL REFERENCES engagements(id) ON DELETE CASCADE,
  template_id INTEGER REFERENCES playbook_templates(id),
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50) DEFAULT 'guided',
  phases JSONB DEFAULT '[]',
  variables JSONB DEFAULT '[]',
  ai_prompts JSONB DEFAULT '{}',
  ai_dependencies JSONB DEFAULT '{}',
  checklist JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Playbook state now references engagement_playbook instead of just target_profile
-- We keep the existing playbook_state table for backward compatibility
-- and add a reference to the engagement_playbook
ALTER TABLE playbook_state ADD COLUMN IF NOT EXISTS engagement_playbook_id INTEGER REFERENCES engagement_playbooks(id);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_templates_category ON playbook_templates(category);
CREATE INDEX IF NOT EXISTS idx_templates_system ON playbook_templates(is_system);
CREATE INDEX IF NOT EXISTS idx_eng_playbooks_engagement ON engagement_playbooks(engagement_id);
CREATE INDEX IF NOT EXISTS idx_state_eng_playbook ON playbook_state(engagement_playbook_id);
