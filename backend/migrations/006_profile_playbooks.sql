-- 006_profile_playbooks.sql — Link playbooks to target profiles instead of engagements

-- Add profile_id to engagement_playbooks so playbooks can be assigned per-profile
ALTER TABLE engagement_playbooks ADD COLUMN IF NOT EXISTS profile_id INTEGER REFERENCES target_profiles(id) ON DELETE CASCADE;

-- Index for profile-level lookups
CREATE INDEX IF NOT EXISTS idx_eng_playbooks_profile ON engagement_playbooks(profile_id);

-- Update playbook_state to track which playbook a state entry belongs to
-- (engagement_playbook_id already exists from migration 004, just ensure it's indexed)
CREATE INDEX IF NOT EXISTS idx_state_eng_playbook_profile ON playbook_state(target_profile_id, engagement_playbook_id);
