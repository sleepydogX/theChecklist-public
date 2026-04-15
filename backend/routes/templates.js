const { Router } = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

// GET /api/templates — list all templates (system + user's own)
router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, name, version, description, category, type, is_system, created_at, updated_at FROM playbook_templates WHERE is_system = true OR created_by = $1 ORDER BY is_system DESC, name',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/templates/:id — get full template
router.get('/:id', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM playbook_templates WHERE id = $1 AND (is_system = true OR created_by = $2)',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/templates — create new template
router.post('/', async (req, res) => {
  try {
    const { name, description, category, type, phases, variables, ai_prompts, ai_dependencies, checklist } = req.body;
    if (!name) return res.status(400).json({ error: 'Template name is required' });

    const result = await db.query(
      `INSERT INTO playbook_templates (name, description, category, type, phases, variables, ai_prompts, ai_dependencies, checklist, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [name, description || '', category || 'general', type || 'guided',
       JSON.stringify(phases || []), JSON.stringify(variables || []),
       JSON.stringify(ai_prompts || {}), JSON.stringify(ai_dependencies || {}),
       JSON.stringify(checklist || []), req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/templates/:id — update template
router.put('/:id', async (req, res) => {
  try {
    const { name, description, category, type, phases, variables, ai_prompts, ai_dependencies, checklist, version } = req.body;
    const result = await db.query(
      `UPDATE playbook_templates SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        type = COALESCE($4, type),
        phases = COALESCE($5, phases),
        variables = COALESCE($6, variables),
        ai_prompts = COALESCE($7, ai_prompts),
        ai_dependencies = COALESCE($8, ai_dependencies),
        checklist = COALESCE($9, checklist),
        version = COALESCE($10, version),
        updated_at = NOW()
      WHERE id = $11 AND created_by = $12 AND is_system = false
      RETURNING *`,
      [name, description, category, type,
       phases ? JSON.stringify(phases) : null,
       variables ? JSON.stringify(variables) : null,
       ai_prompts ? JSON.stringify(ai_prompts) : null,
       ai_dependencies ? JSON.stringify(ai_dependencies) : null,
       checklist ? JSON.stringify(checklist) : null,
       version, req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Template not found or not editable' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/templates/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await db.query(
      'DELETE FROM playbook_templates WHERE id = $1 AND created_by = $2 AND is_system = false RETURNING id',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Template not found or not deletable' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/templates/:id/fork — create a copy of a template for editing
router.post('/:id/fork', async (req, res) => {
  try {
    const source = await db.query('SELECT * FROM playbook_templates WHERE id = $1', [req.params.id]);
    if (source.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    const s = source.rows[0];
    const name = req.body.name || s.name + ' (Custom)';

    const result = await db.query(
      `INSERT INTO playbook_templates (name, description, category, type, phases, variables, ai_prompts, ai_dependencies, checklist, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [name, s.description, s.category, s.type,
       JSON.stringify(s.phases), JSON.stringify(s.variables),
       JSON.stringify(s.ai_prompts), JSON.stringify(s.ai_dependencies),
       JSON.stringify(s.checklist), req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/templates/import-jupyter — import from Jupyter notebook
router.post('/import-jupyter', async (req, res) => {
  try {
    const { notebook, name } = req.body;
    if (!notebook || !notebook.cells) return res.status(400).json({ error: 'Invalid Jupyter notebook' });

    // Convert .ipynb cells to playbook phases
    const phases = [];
    let currentPhase = { id: 'phase1', icon: '\uD83D\uDCD3', title: 'Phase 1', goal: '', subsections: [] };
    let subCount = 0;

    notebook.cells.forEach(function(cell) {
      if (cell.cell_type === 'markdown') {
        const text = (cell.source || []).join('');
        // Check if it's a heading (new phase)
        const h1Match = text.match(/^#\s+(.+)/m);
        const h2Match = text.match(/^##\s+(.+)/m);
        if (h1Match || h2Match) {
          if (currentPhase.subsections.length > 0) {
            phases.push(currentPhase);
          }
          const phaseNum = phases.length + 1;
          currentPhase = {
            id: 'phase' + phaseNum,
            icon: '\uD83D\uDCD3',
            title: (h1Match || h2Match)[1],
            goal: '',
            subsections: []
          };
          subCount = 0;
        } else {
          // It's a description or note — add as subsection description
          if (currentPhase.subsections.length > 0) {
            currentPhase.subsections[currentPhase.subsections.length - 1].description =
              (currentPhase.subsections[currentPhase.subsections.length - 1].description || '') + '\n' + text;
          } else {
            currentPhase.goal = text.substring(0, 200);
          }
        }
      } else if (cell.cell_type === 'code') {
        subCount++;
        const code = (cell.source || []).join('');
        const output = (cell.outputs || []).map(function(o) {
          return (o.text || o.data?.['text/plain'] || []).join('');
        }).join('\n');

        currentPhase.subsections.push({
          id: currentPhase.id.replace('phase', '') + '.' + subCount,
          title: 'Step ' + subCount,
          commands: [{ code: code, lang: 'bash' }],
          expectedOutput: output || undefined
        });
      }
    });

    if (currentPhase.subsections.length > 0) phases.push(currentPhase);

    const result = await db.query(
      `INSERT INTO playbook_templates (name, description, category, type, phases, created_by)
       VALUES ($1, $2, 'imported', 'guided', $3, $4) RETURNING *`,
      [name || 'Imported Notebook', 'Imported from Jupyter Notebook', JSON.stringify(phases), req.user.id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Jupyter import error:', err);
    console.error('Jupyter import error:', err);
    res.status(500).json({ error: 'Import failed' });
  }
});

// ========== Profile Playbooks ==========

// GET /api/templates/profile/:profileId/playbooks — list playbooks assigned to a profile
router.get('/profile/:profileId/playbooks', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ep.* FROM engagement_playbooks ep
       JOIN target_profiles tp ON ep.profile_id = tp.id
       JOIN engagements e ON tp.engagement_id = e.id
       JOIN clients c ON e.client_id = c.id
       WHERE ep.profile_id = $1 AND c.user_id = $2
       ORDER BY ep.created_at`,
      [req.params.profileId, req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/templates/profile/:profileId/playbooks — assign a playbook to a profile
router.post('/profile/:profileId/playbooks', async (req, res) => {
  try {
    const { template_id, name, type } = req.body;

    // Verify profile ownership and get engagement_id
    const profile = await db.query(
      `SELECT tp.id, tp.engagement_id FROM target_profiles tp
       JOIN engagements e ON tp.engagement_id = e.id
       JOIN clients c ON e.client_id = c.id
       WHERE tp.id = $1 AND c.user_id = $2`,
      [req.params.profileId, req.user.id]
    );
    if (profile.rows.length === 0) return res.status(404).json({ error: 'Profile not found' });

    let phases = '[]', variables = '[]', ai_prompts = '{}', ai_dependencies = '{}', checklist = '[]';
    let pbName = name || 'Custom Playbook';
    let pbType = type || 'canvas';

    if (template_id) {
      const tmpl = await db.query('SELECT * FROM playbook_templates WHERE id = $1', [template_id]);
      if (tmpl.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
      const t = tmpl.rows[0];
      phases = JSON.stringify(t.phases);
      variables = JSON.stringify(t.variables);
      ai_prompts = JSON.stringify(t.ai_prompts);
      ai_dependencies = JSON.stringify(t.ai_dependencies);
      checklist = JSON.stringify(t.checklist);
      pbName = name || t.name;
      pbType = t.type;
    }

    const result = await db.query(
      `INSERT INTO engagement_playbooks (engagement_id, profile_id, template_id, name, type, phases, variables, ai_prompts, ai_dependencies, checklist)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [profile.rows[0].engagement_id, req.params.profileId, template_id || null, pbName, pbType, phases, variables, ai_prompts, ai_dependencies, checklist]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ========== Engagement Playbooks (legacy) ==========

// GET /api/engagements/:engId/playbooks
router.get('/engagement/:engId/playbooks', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ep.* FROM engagement_playbooks ep
       JOIN engagements e ON ep.engagement_id = e.id
       JOIN clients c ON e.client_id = c.id
       WHERE ep.engagement_id = $1 AND c.user_id = $2
       ORDER BY ep.created_at`,
      [req.params.engId, req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/engagements/:engId/playbooks — assign a template to an engagement
router.post('/engagement/:engId/playbooks', async (req, res) => {
  try {
    const { template_id, name, type } = req.body;

    // Verify engagement ownership
    const eng = await db.query(
      'SELECT e.id FROM engagements e JOIN clients c ON e.client_id = c.id WHERE e.id = $1 AND c.user_id = $2',
      [req.params.engId, req.user.id]
    );
    if (eng.rows.length === 0) return res.status(404).json({ error: 'Engagement not found' });

    let phases = '[]', variables = '[]', ai_prompts = '{}', ai_dependencies = '{}', checklist = '[]';
    let pbName = name || 'Custom Playbook';
    let pbType = type || 'canvas';

    if (template_id) {
      // Copy from template
      const tmpl = await db.query('SELECT * FROM playbook_templates WHERE id = $1', [template_id]);
      if (tmpl.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
      const t = tmpl.rows[0];
      phases = JSON.stringify(t.phases);
      variables = JSON.stringify(t.variables);
      ai_prompts = JSON.stringify(t.ai_prompts);
      ai_dependencies = JSON.stringify(t.ai_dependencies);
      checklist = JSON.stringify(t.checklist);
      pbName = name || t.name;
      pbType = t.type;
    }

    const result = await db.query(
      `INSERT INTO engagement_playbooks (engagement_id, template_id, name, type, phases, variables, ai_prompts, ai_dependencies, checklist)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [req.params.engId, template_id || null, pbName, pbType, phases, variables, ai_prompts, ai_dependencies, checklist]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/playbooks/:id/phases — update playbook phases (editor)
router.put('/playbooks/:id/phases', async (req, res) => {
  try {
    const { phases, checklist, ai_prompts, ai_dependencies } = req.body;
    const result = await db.query(
      `UPDATE engagement_playbooks SET
        phases = COALESCE($1, phases),
        checklist = COALESCE($2, checklist),
        ai_prompts = COALESCE($3, ai_prompts),
        ai_dependencies = COALESCE($4, ai_dependencies),
        updated_at = NOW()
      WHERE id = $5 AND engagement_id IN (
        SELECT e.id FROM engagements e JOIN clients c ON e.client_id = c.id WHERE c.user_id = $6
      ) RETURNING *`,
      [phases ? JSON.stringify(phases) : null,
       checklist ? JSON.stringify(checklist) : null,
       ai_prompts ? JSON.stringify(ai_prompts) : null,
       ai_dependencies ? JSON.stringify(ai_dependencies) : null,
       req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Playbook not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/playbooks/:id
router.delete('/playbooks/:id', async (req, res) => {
  try {
    const result = await db.query(
      `DELETE FROM engagement_playbooks WHERE id = $1 AND engagement_id IN (
        SELECT e.id FROM engagements e JOIN clients c ON e.client_id = c.id WHERE c.user_id = $2
      ) RETURNING id`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Playbook not found' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
