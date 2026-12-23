require('dotenv').config();
const path = require('path');
const fs = require('fs');
const PUBLIC = path.join(__dirname, 'public');
if (!fs.existsSync(path.join(PUBLIC, 'index.html'))) require('./frontend/scripts/build');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

if (!process.env.JWT_SECRET) console.warn('JWT_SECRET is missing: website will open, but admin login will not work');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: { directives: {
    'script-src': ["'self'", "'unsafe-inline'"],
    'script-src-attr': ["'unsafe-inline'"],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'connect-src': ["'self'"],
    'frame-src': ["'self'", 'https:'],
    'upgrade-insecure-requests': null
  } }
}));
app.use(compression());

const allowed = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
// CORS only for /api; the site's own domain is always allowed
app.use('/api', cors((req, cb) => {
  const origin = req.get('origin');
  let same = false;
  try { same = new URL(origin).host === req.get('host'); } catch (e) {}
  if (!origin || same || allowed.includes(origin) || allowed.includes('*')) return cb(null, { origin: true });
  cb(new Error('Origin not allowed by CORS'));
}));
app.use(express.json({ limit: '200kb' }));
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api', require('./src/routes/public'));
app.use('/api/admin', require('./src/routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Website (built from frontend/src into public/)
app.use('/admin', (req, res, next) => { res.set('X-Robots-Tag', 'noindex'); next(); });
app.use(express.static(PUBLIC, {
  extensions: ['html'],
  setHeaders(res, file) {
    const f = file.replace(/\\/g, '/');
    res.set('Cache-Control', f.includes('/assets/frames/') ? 'public, max-age=31536000, immutable'
      : f.includes('/assets/img/') ? 'public, max-age=604800'
      : f.endsWith('.html') ? 'no-cache' : 'public, max-age=3600');
  }
}));
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, '404.html')));
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image is too large (max 5 MB)' });
  if (err.message === 'Origin not allowed by CORS') return res.status(403).json({ error: err.message });
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong. Please try again.' });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`RPC website + API running on port ${port}`));
