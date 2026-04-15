const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const router = Router();
router.use(authenticate);

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// POST /api/uploads — upload a base64 image
router.post('/', async (req, res) => {
  try {
    const { image, filename_hint } = req.body;

    if (!image) {
      return res.status(400).json({ error: 'No image data provided' });
    }

    // Parse base64 data URL
    const match = image.match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid image format. Expected base64 data URL.' });
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const data = Buffer.from(match[2], 'base64');

    // Limit file size (5MB)
    if (data.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image too large. Max 5MB.' });
    }

    // Generate unique filename
    const id = crypto.randomBytes(8).toString('hex');
    const fname = `${id}_${req.user.id}.${ext}`;
    const fpath = path.join(UPLOAD_DIR, fname);

    fs.writeFileSync(fpath, data);

    const url = `/uploads/${fname}`;
    res.status(201).json({ url, filename: fname });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// DELETE /api/uploads/:filename
router.delete('/:filename', async (req, res) => {
  try {
    const fname = path.basename(req.params.filename); // prevent path traversal
    const fpath = path.join(UPLOAD_DIR, fname);

    // Verify file belongs to user (filename format: {random}_{userId}.{ext})
    const ownerMatch = fname.match(/_(\d+)\.\w+$/);
    if (!ownerMatch || parseInt(ownerMatch[1]) !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (fs.existsSync(fpath)) {
      fs.unlinkSync(fpath);
    }

    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed' });
  }
});

module.exports = router;
