-- 005_seed_ad_playbook.sql — Seed the AD Internal Pentest Playbook as a system template
-- Only inserts if no system template exists yet

INSERT INTO playbook_templates (name, version, description, category, type, is_system, phases, variables, checklist, ai_prompts, ai_dependencies)
SELECT
  'AD Internal Pentest Playbook',
  '2.0',
  'A replicable, client-agnostic playbook for Active Directory internal penetration tests. Covers reconnaissance through post-exploitation.',
  'internal-pentest',
  'guided',
  true,
  '[]'::jsonb,  -- phases will be populated from frontend on first load
  '[]'::jsonb,
  '[]'::jsonb,
  '{}'::jsonb,
  '{}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM playbook_templates WHERE is_system = true AND name = 'AD Internal Pentest Playbook');

-- Also seed a blank canvas template
INSERT INTO playbook_templates (name, version, description, category, type, is_system, phases, variables, checklist)
SELECT
  'Open Canvas',
  '1.0',
  'Blank playbook for manual vulnerability validation, custom testing, or ad-hoc engagements. Add your own phases and steps.',
  'general',
  'canvas',
  true,
  '[]'::jsonb,
  '[]'::jsonb,
  '[]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM playbook_templates WHERE is_system = true AND name = 'Open Canvas');
