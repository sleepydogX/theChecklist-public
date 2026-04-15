-- 003_add_images.sql — Add images JSONB column to playbook_state
ALTER TABLE playbook_state ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '{}';
