const { Router } = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

// GET /api/ai/config — get user's AI provider config
router.get('/config', async (req, res) => {
  try {
    const result = await db.query('SELECT settings FROM user_settings WHERE user_id = $1', [req.user.id]);
    const settings = result.rows[0]?.settings || {};
    res.json({
      provider: settings.ai_provider || null,           // 'openrouter' | 'ollama' | null
      openrouter_model: settings.openrouter_model || 'anthropic/claude-sonnet-4',
      ollama_model: settings.ollama_model || 'llama3.1',
      ollama_url: settings.ollama_url || 'http://host.docker.internal:11434',
      // Never return API key — just whether it's set
      openrouter_key_set: !!(settings.openrouter_key)
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/ai/config — update AI provider config
router.put('/config', async (req, res) => {
  try {
    const { provider, openrouter_key, openrouter_model, ollama_model, ollama_url } = req.body;

    // Get current settings
    const current = await db.query('SELECT settings FROM user_settings WHERE user_id = $1', [req.user.id]);
    const settings = current.rows[0]?.settings || {};

    // Update AI fields
    if (provider !== undefined) settings.ai_provider = provider;
    if (openrouter_key !== undefined) settings.openrouter_key = openrouter_key;
    if (openrouter_model !== undefined) settings.openrouter_model = openrouter_model;
    if (ollama_model !== undefined) settings.ollama_model = ollama_model;
    if (ollama_url !== undefined) settings.ollama_url = ollama_url;

    await db.query(
      'UPDATE user_settings SET settings = $1 WHERE user_id = $2',
      [JSON.stringify(settings), req.user.id]
    );

    res.json({ updated: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/ai/analyze — send analysis request to configured provider
router.post('/analyze', async (req, res) => {
  try {
    const { system_prompt, user_prompt, context } = req.body;

    if (!system_prompt || !user_prompt) {
      return res.status(400).json({ error: 'system_prompt and user_prompt are required' });
    }

    // Get user's AI config
    const result = await db.query('SELECT settings FROM user_settings WHERE user_id = $1', [req.user.id]);
    const settings = result.rows[0]?.settings || {};

    if (!settings.ai_provider) {
      return res.status(400).json({ error: 'No AI provider configured. Go to Settings to set up OpenRouter or Ollama.' });
    }

    const messages = [
      { role: 'system', content: system_prompt },
      { role: 'user', content: user_prompt }
    ];

    let aiResponse;

    if (settings.ai_provider === 'openrouter') {
      if (!settings.openrouter_key) {
        return res.status(400).json({ error: 'OpenRouter API key not configured.' });
      }
      aiResponse = await callOpenRouter(settings.openrouter_key, settings.openrouter_model || 'anthropic/claude-sonnet-4', messages);
    } else if (settings.ai_provider === 'ollama') {
      const url = settings.ollama_url || 'http://host.docker.internal:11434';
      aiResponse = await callOllama(url, settings.ollama_model || 'llama3.1', messages);
    } else {
      return res.status(400).json({ error: 'Unknown AI provider: ' + settings.ai_provider });
    }

    res.json({ response: aiResponse });
  } catch (err) {
    console.error('AI analyze error:', err);
    res.status(500).json({ error: 'AI request failed: ' + err.message });
  }
});

// GET /api/ai/ollama/models — list available Ollama models
router.get('/ollama/models', async (req, res) => {
  try {
    const result = await db.query('SELECT settings FROM user_settings WHERE user_id = $1', [req.user.id]);
    const settings = result.rows[0]?.settings || {};
    const url = settings.ollama_url || 'http://host.docker.internal:11434';

    const response = await fetch(url + '/api/tags');
    if (!response.ok) throw new Error('Ollama not reachable at ' + url);
    const data = await response.json();
    res.json({ models: (data.models || []).map(m => m.name) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== Provider implementations ==========

async function callOpenRouter(apiKey, model, messages) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://thechecklist.app',
      'X-Title': 'theChecklist AD Pentest Playbook'
    },
    body: JSON.stringify({
      model: model,
      messages: messages,
      temperature: 0.3,
      max_tokens: 2000,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || 'OpenRouter request failed: ' + response.status);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from OpenRouter');

  try {
    return JSON.parse(content);
  } catch {
    return { analysis: content, suggested_notes: '', suggested_variables: {}, next_steps: [] };
  }
}

async function callOllama(baseUrl, model, messages) {
  const response = await fetch(baseUrl + '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: model,
      messages: messages,
      stream: false,
      format: 'json',
      options: { temperature: 0.3 }
    })
  });

  if (!response.ok) {
    throw new Error('Ollama request failed: ' + response.status);
  }

  const data = await response.json();
  const content = data.message?.content;
  if (!content) throw new Error('Empty response from Ollama');

  try {
    return JSON.parse(content);
  } catch {
    return { analysis: content, suggested_notes: '', suggested_variables: {}, next_steps: [] };
  }
}

module.exports = router;
