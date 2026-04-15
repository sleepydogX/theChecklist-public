const { Router } = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

// PUT /api/notion/config
router.put('/config', async (req, res) => {
  try {
    const { token, parent_page_id } = req.body;
    const current = await db.query('SELECT settings FROM user_settings WHERE user_id = $1', [req.user.id]);
    const settings = current.rows[0]?.settings || {};
    if (token !== undefined) settings.notion_token = token;
    if (parent_page_id !== undefined) settings.notion_parent_page = parent_page_id;
    await db.query('UPDATE user_settings SET settings = $1 WHERE user_id = $2', [JSON.stringify(settings), req.user.id]);
    res.json({ updated: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/notion/config
router.get('/config', async (req, res) => {
  try {
    const result = await db.query('SELECT settings FROM user_settings WHERE user_id = $1', [req.user.id]);
    const settings = result.rows[0]?.settings || {};
    res.json({
      token_set: !!settings.notion_token,
      parent_page_id: settings.notion_parent_page || ''
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/notion/export — export playbook to Notion
router.post('/export', async (req, res) => {
  try {
    const { title, content_blocks } = req.body;

    // Get user's Notion config
    const result = await db.query('SELECT settings FROM user_settings WHERE user_id = $1', [req.user.id]);
    const settings = result.rows[0]?.settings || {};

    if (!settings.notion_token) {
      return res.status(400).json({ error: 'Notion token not configured. Go to Settings.' });
    }
    if (!settings.notion_parent_page) {
      return res.status(400).json({ error: 'Notion parent page not configured. Go to Settings.' });
    }

    const notionToken = settings.notion_token;
    const parentPageId = settings.notion_parent_page;

    // Create the page
    const createResponse = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + notionToken,
        'Content-Type': 'application/json',
        'Notion-Version': '2022-06-28'
      },
      body: JSON.stringify({
        parent: { page_id: parentPageId },
        properties: {
          title: { title: [{ text: { content: title } }] }
        },
        children: content_blocks.slice(0, 100) // Notion API limit: 100 blocks per request
      })
    });

    if (!createResponse.ok) {
      const err = await createResponse.json().catch(() => ({}));
      throw new Error(err.message || 'Notion API error: ' + createResponse.status);
    }

    const page = await createResponse.json();

    // If more than 100 blocks, append in batches
    if (content_blocks.length > 100) {
      for (let i = 100; i < content_blocks.length; i += 100) {
        const batch = content_blocks.slice(i, i + 100);
        await fetch('https://api.notion.com/v1/blocks/' + page.id + '/children', {
          method: 'PATCH',
          headers: {
            'Authorization': 'Bearer ' + notionToken,
            'Content-Type': 'application/json',
            'Notion-Version': '2022-06-28'
          },
          body: JSON.stringify({ children: batch })
        });
      }
    }

    res.json({ url: page.url, id: page.id });
  } catch (err) {
    console.error('Notion export error:', err);
    res.status(500).json({ error: 'Notion export failed: ' + err.message });
  }
});

module.exports = router;
