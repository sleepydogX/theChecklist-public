const { Router } = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

// Helper: verify profile belongs to user
async function verifyProfile(profileId, userId) {
  const result = await db.query(
    `SELECT tp.id FROM target_profiles tp
     JOIN engagements e ON tp.engagement_id = e.id
     JOIN clients c ON e.client_id = c.id
     WHERE tp.id = $1 AND c.user_id = $2`,
    [profileId, userId]
  );
  return result.rows.length > 0;
}

// GET /api/profiles/:profileId/state
router.get('/:profileId/state', async (req, res) => {
  try {
    if (!(await verifyProfile(req.params.profileId, req.user.id)))
      return res.status(404).json({ error: 'Profile not found' });

    const result = await db.query(
      'SELECT * FROM playbook_state WHERE target_profile_id = $1',
      [req.params.profileId]
    );

    // Also get shared variables
    const profile = await db.query(
      'SELECT engagement_id, variables FROM target_profiles WHERE id = $1',
      [req.params.profileId]
    );
    const shared = await db.query(
      'SELECT variables FROM shared_variables WHERE engagement_id = $1',
      [profile.rows[0].engagement_id]
    );

    const state = result.rows[0] || { checkboxes: {}, results: {}, notes: {}, collapsed: {}, findings: {}, images: {} };
    res.json({
      ...state,
      profile_variables: profile.rows[0].variables || {},
      shared_variables: shared.rows[0]?.variables || {}
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/profiles/:profileId/state
router.put('/:profileId/state', async (req, res) => {
  try {
    if (!(await verifyProfile(req.params.profileId, req.user.id)))
      return res.status(404).json({ error: 'Profile not found' });

    const { checkboxes, results, notes, collapsed, findings, images } = req.body;

    const result = await db.query(
      `INSERT INTO playbook_state (target_profile_id, checkboxes, results, notes, collapsed, findings, images, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (target_profile_id)
       DO UPDATE SET
         checkboxes = COALESCE($2, playbook_state.checkboxes),
         results = COALESCE($3, playbook_state.results),
         notes = COALESCE($4, playbook_state.notes),
         collapsed = COALESCE($5, playbook_state.collapsed),
         findings = COALESCE($6, playbook_state.findings),
         images = COALESCE($7, playbook_state.images),
         updated_at = NOW()
       RETURNING *`,
      [req.params.profileId, checkboxes || '{}', results || '{}', notes || '{}', collapsed || '{}', findings || '{}', images || '{}']
    );

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/engagements/:engId/shared-variables
router.put('/:engId/shared-variables', async (req, res) => {
  try {
    const engCheck = await db.query(
      'SELECT e.id FROM engagements e JOIN clients c ON e.client_id = c.id WHERE e.id = $1 AND c.user_id = $2',
      [req.params.engId, req.user.id]
    );
    if (engCheck.rows.length === 0) return res.status(404).json({ error: 'Engagement not found' });

    const { variables } = req.body;
    const result = await db.query(
      `INSERT INTO shared_variables (engagement_id, variables, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (engagement_id)
       DO UPDATE SET variables = $2, updated_at = NOW()
       RETURNING *`,
      [req.params.engId, variables || '{}']
    );

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/profiles/:profileId/export/json
router.get('/:profileId/export/json', async (req, res) => {
  try {
    if (!(await verifyProfile(req.params.profileId, req.user.id)))
      return res.status(404).json({ error: 'Profile not found' });

    const profile = await db.query('SELECT * FROM target_profiles WHERE id = $1', [req.params.profileId]);
    const state = await db.query('SELECT * FROM playbook_state WHERE target_profile_id = $1', [req.params.profileId]);
    const shared = await db.query(
      'SELECT variables FROM shared_variables WHERE engagement_id = $1',
      [profile.rows[0].engagement_id]
    );

    res.json({
      profile: profile.rows[0],
      state: state.rows[0] || {},
      shared_variables: shared.rows[0]?.variables || {}
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/profiles/:profileId/import/json
router.post('/:profileId/import/json', async (req, res) => {
  try {
    if (!(await verifyProfile(req.params.profileId, req.user.id)))
      return res.status(404).json({ error: 'Profile not found' });

    const { state, profile_variables, shared_variables } = req.body;

    if (state) {
      await db.query(
        `INSERT INTO playbook_state (target_profile_id, checkboxes, results, notes, collapsed, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (target_profile_id)
         DO UPDATE SET checkboxes = $2, results = $3, notes = $4, collapsed = $5, updated_at = NOW()`,
        [req.params.profileId, state.checkboxes || '{}', state.results || '{}', state.notes || '{}', state.collapsed || '{}']
      );
    }

    if (profile_variables) {
      await db.query(
        'UPDATE target_profiles SET variables = $1, updated_at = NOW() WHERE id = $2',
        [profile_variables, req.params.profileId]
      );
    }

    res.json({ imported: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/user/settings
router.get('/user/settings', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM user_settings WHERE user_id = $1', [req.user.id]);
    res.json(result.rows[0] || { theme: 'dark', settings: {} });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/user/settings
router.put('/user/settings', async (req, res) => {
  try {
    const { theme, settings } = req.body;
    const result = await db.query(
      `INSERT INTO user_settings (user_id, theme, settings)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id)
       DO UPDATE SET theme = COALESCE($2, user_settings.theme), settings = COALESCE($3, user_settings.settings)
       RETURNING *`,
      [req.user.id, theme, settings || '{}']
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
