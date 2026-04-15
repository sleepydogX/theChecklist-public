const { Router } = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

// Helper: verify engagement belongs to user
async function verifyEngagement(engagementId, userId) {
  const result = await db.query(
    'SELECT e.id FROM engagements e JOIN clients c ON e.client_id = c.id WHERE e.id = $1 AND c.user_id = $2',
    [engagementId, userId]
  );
  return result.rows.length > 0;
}

// GET /api/engagements/:engId/profiles
router.get('/:engId/profiles', async (req, res) => {
  try {
    if (!(await verifyEngagement(req.params.engId, req.user.id)))
      return res.status(404).json({ error: 'Engagement not found' });

    const result = await db.query(
      'SELECT * FROM target_profiles WHERE engagement_id = $1 ORDER BY created_at',
      [req.params.engId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/engagements/:engId/profiles
router.post('/:engId/profiles', async (req, res) => {
  try {
    if (!(await verifyEngagement(req.params.engId, req.user.id)))
      return res.status(404).json({ error: 'Engagement not found' });

    const { domain, domain_short, dc_ip, dc_fqdn, variables } = req.body;
    if (!domain) return res.status(400).json({ error: 'Domain is required' });

    const result = await db.query(
      `INSERT INTO target_profiles (engagement_id, domain, domain_short, dc_ip, dc_fqdn, variables)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.params.engId, domain, domain_short || null, dc_ip || null, dc_fqdn || null, variables || '{}']
    );

    // Create playbook state record
    await db.query('INSERT INTO playbook_state (target_profile_id) VALUES ($1)', [result.rows[0].id]);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Domain already exists in this engagement' });
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/profiles/:id
router.put('/:id', async (req, res) => {
  try {
    const { domain, domain_short, dc_ip, dc_fqdn, variables, is_active } = req.body;
    const result = await db.query(
      `UPDATE target_profiles SET
        domain = COALESCE($1, domain),
        domain_short = COALESCE($2, domain_short),
        dc_ip = COALESCE($3, dc_ip),
        dc_fqdn = COALESCE($4, dc_fqdn),
        variables = COALESCE($5, variables),
        is_active = COALESCE($6, is_active),
        updated_at = NOW()
      WHERE id = $7 AND engagement_id IN (
        SELECT e.id FROM engagements e JOIN clients c ON e.client_id = c.id WHERE c.user_id = $8
      ) RETURNING *`,
      [domain, domain_short, dc_ip, dc_fqdn, variables, is_active, req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Profile not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/profiles/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await db.query(
      `DELETE FROM target_profiles WHERE id = $1 AND engagement_id IN (
        SELECT e.id FROM engagements e JOIN clients c ON e.client_id = c.id WHERE c.user_id = $2
      ) RETURNING id`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Profile not found' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
