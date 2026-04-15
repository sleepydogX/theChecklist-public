require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

// Security: ensure JWT_SECRET is set
if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me-to-a-random-secret-at-least-32-chars') {
  console.warn('WARNING: JWT_SECRET is not set or uses the default value. Set a strong secret in production.');
}

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve frontend static files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Serve uploaded images
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Health check (before auth-protected routes)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/clients', require('./routes/clients'));
app.use('/api/clients', require('./routes/engagements'));
app.use('/api/engagements', require('./routes/profiles'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/notion', require('./routes/notion'));
app.use('/api/uploads', require('./routes/uploads'));
app.use('/api/templates', require('./routes/templates'));
app.use('/api/jupyter', require('./routes/jupyter'));
app.use('/api/seed', require('./routes/seed'));
app.use('/api/profiles', require('./routes/profiles'));  // also mount profiles at /api/profiles for PUT/DELETE
app.use('/api/profiles', require('./routes/state'));
app.use('/api/engagements', require('./routes/state'));
app.use('/api', require('./routes/state'));

// Log API errors for debugging
app.use('/api', (err, req, res, next) => {
  console.error('API Error:', req.method, req.path, err.message);
  res.status(500).json({ error: 'Server error' });
});

// SPA fallback — serve index.html for non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
  }
});

app.listen(PORT, () => {
  console.log(`theChecklist server running on port ${PORT}`);
});
