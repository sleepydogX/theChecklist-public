const { Router } = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

// POST /api/seed/sync-template — sync frontend PLAYBOOK_DATA to system template
// Called once on first load to populate the DB template with the full phase data
router.post('/sync-template', async (req, res) => {
  try {
    const { phases, variables, checklist, ai_prompts, ai_dependencies } = req.body;
    if (!phases || !Array.isArray(phases)) return res.status(400).json({ error: 'phases array required' });

    // Find the AD Internal Pentest system template
    const tmpl = await db.query(
      "SELECT id, phases FROM playbook_templates WHERE is_system = true AND name = 'AD Internal Pentest Playbook'"
    );

    if (tmpl.rows.length === 0) return res.status(404).json({ error: 'System template not found' });

    // Only sync if template phases are empty (first time)
    const existingPhases = tmpl.rows[0].phases;
    if (Array.isArray(existingPhases) && existingPhases.length > 0) {
      return res.json({ synced: false, message: 'Template already has phases', id: tmpl.rows[0].id });
    }

    await db.query(
      `UPDATE playbook_templates SET
        phases = $1,
        variables = $2,
        checklist = $3,
        ai_prompts = $4,
        ai_dependencies = $5,
        updated_at = NOW()
      WHERE id = $6`,
      [JSON.stringify(phases), JSON.stringify(variables || []),
       JSON.stringify(checklist || []), JSON.stringify(ai_prompts || {}),
       JSON.stringify(ai_dependencies || {}), tmpl.rows[0].id]
    );

    res.json({ synced: true, id: tmpl.rows[0].id });
  } catch (err) {
    console.error('Sync error:', err);
    res.status(500).json({ error: 'Sync failed' });
  }
});

module.exports = router;
