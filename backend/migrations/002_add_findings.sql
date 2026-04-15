-- 002_add_findings.sql — Add findings JSONB column to playbook_state
ALTER TABLE playbook_state ADD COLUMN IF NOT EXISTS findings JSONB DEFAULT '{}';
