const { Router } = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

// GET /api/clients/:clientId/engagements
router.get('/:clientId/engagements', async (req, res) => {
  try {
    // Verify client belongs to user
    const client = await db.query('SELECT id FROM clients WHERE id = $1 AND user_id = $2', [req.params.clientId, req.user.id]);
    if (client.rows.length === 0) return res.status(404).json({ error: 'Client not found' });

    const result = await db.query(
      'SELECT * FROM engagements WHERE client_id = $1 ORDER BY updated_at DESC',
      [req.params.clientId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/clients/:clientId/engagements
router.post('/:clientId/engagements', async (req, res) => {
  try {
    const client = await db.query('SELECT id FROM clients WHERE id = $1 AND user_id = $2', [req.params.clientId, req.user.id]);
    if (client.rows.length === 0) return res.status(404).json({ error: 'Client not found' });

    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Engagement name is required' });

    const result = await db.query(
      'INSERT INTO engagements (client_id, name, description) VALUES ($1, $2, $3) RETURNING *',
      [req.params.clientId, name, description || null]
    );

    // Create shared variables record
    await db.query('INSERT INTO shared_variables (engagement_id) VALUES ($1)', [result.rows[0].id]);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/engagements/:id
router.put('/:id', async (req, res) => {
  try {
    const { name, description, status } = req.body;
    const result = await db.query(
      `UPDATE engagements SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        status = COALESCE($3, status),
        updated_at = NOW()
      WHERE id = $4 AND client_id IN (SELECT id FROM clients WHERE user_id = $5)
      RETURNING *`,
      [name, description, status, req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Engagement not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/engagements/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await db.query(
      'DELETE FROM engagements WHERE id = $1 AND client_id IN (SELECT id FROM clients WHERE user_id = $2) RETURNING id',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Engagement not found' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
