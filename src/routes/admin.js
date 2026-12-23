const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { pool, clean, bad, wrap, getSettings } = require('../lib/util');
const { signToken, requireAdmin } = require('../middleware/auth');
const cloud = require('../lib/cloudinary');
const { sendMail } = require('../lib/mailer');

const upload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(/^image\/(jpe?g|png|webp)$/.test(file.mimetype) ? null : bad('Only JPG, PNG or WebP images allowed'), /^image\/(jpe?g|png|webp)$/.test(file.mimetype))
});
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again in 15 minutes.' } });
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const STATUSES = ['new', 'confirmed', 'in_progress', 'completed', 'cancelled'];

/* ---------- AUTH ---------- */
router.post('/auth/login', authLimit, wrap(async (req, res) => {
  const email = clean(req.body.email, 190).toLowerCase();
  const [[a]] = await pool.query('SELECT * FROM admins WHERE email=?', [email]);
  if (!a || !(await bcrypt.compare(String(req.body.password || ''), a.password_hash))) throw Object.assign(bad('Incorrect email or password'), { status: 401 });
  res.json({ token: signToken(a), admin: { name: a.name, email: a.email } });
}));

router.post('/auth/forgot', authLimit, wrap(async (req, res) => {
  const email = clean(req.body.email, 190).toLowerCase();
  const [[a]] = await pool.query('SELECT id,name,email FROM admins WHERE email=?', [email]);
  if (a) {
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('UPDATE admins SET reset_token_hash=?, reset_expires=DATE_ADD(NOW(), INTERVAL 30 MINUTE) WHERE id=?', [sha(token), a.id]);
    const link = `${(process.env.FRONTEND_URL || '').replace(/\/$/, '')}/admin/reset.html?token=${token}`;
    try {
      await sendMail({
        to: a.email, subject: 'Reset your RPC Enterprises admin password',
        text: `Hi ${a.name},\n\nUse this link to set a new password (valid for 30 minutes):\n${link}\n\nIf you did not request this, ignore this email.`,
        html: `<p>Hi ${a.name},</p><p>Use the button below to set a new password. The link is valid for 30 minutes.</p><p><a href="${link}" style="background:#0a5be0;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`
      });
    } catch (e) { console.error('Reset email failed:', e.message); }
  }
  // Same response whether or not the email exists
  res.json({ ok: true, message: 'If this email belongs to an admin account, a reset link has been sent.' });
}));

router.post('/auth/reset', authLimit, wrap(async (req, res) => {
  const { token, password } = req.body;
  if (!token || String(password || '').length < 8) throw bad('Password must be at least 8 characters');
  const [[a]] = await pool.query('SELECT id FROM admins WHERE reset_token_hash=? AND reset_expires > NOW()', [sha(String(token))]);
  if (!a) throw bad('This reset link is invalid or has expired. Request a new one.');
  await pool.query('UPDATE admins SET password_hash=?, reset_token_hash=NULL, reset_expires=NULL WHERE id=?', [await bcrypt.hash(password, 12), a.id]);
  res.json({ ok: true });
}));

/* Everything below needs login */
router.use(requireAdmin);

router.get('/auth/me', wrap(async (req, res) => {
  const [[a]] = await pool.query('SELECT name,email FROM admins WHERE id=?', [req.admin.id]);
  if (!a) return res.status(401).json({ error: 'Account not found' });
  res.json(a);
}));

router.post('/auth/change-password', wrap(async (req, res) => {
  const { current, password } = req.body;
  if (String(password || '').length < 8) throw bad('New password must be at least 8 characters');
  const [[a]] = await pool.query('SELECT * FROM admins WHERE id=?', [req.admin.id]);
  if (!(await bcrypt.compare(String(current || ''), a.password_hash))) throw bad('Current password is incorrect');
  await pool.query('UPDATE admins SET password_hash=? WHERE id=?', [await bcrypt.hash(password, 12), a.id]);
  res.json({ ok: true });
}));

router.put('/auth/profile', wrap(async (req, res) => {
  const name = clean(req.body.name, 100), email = clean(req.body.email, 190).toLowerCase();
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw bad('Enter a valid name and email');
  try { await pool.query('UPDATE admins SET name=?, email=? WHERE id=?', [name, email, req.admin.id]); }
  catch (e) { if (e.code === 'ER_DUP_ENTRY') throw bad('That email is already used'); throw e; }
  res.json({ ok: true });
}));

/* ---------- DASHBOARD ---------- */
router.get('/stats', wrap(async (req, res) => {
  const [[c]] = await pool.query(`SELECT COUNT(*) total,
    SUM(status='new') new_count, SUM(status='confirmed') confirmed, SUM(status='in_progress') in_progress,
    SUM(status='completed') completed, SUM(status='cancelled') cancelled,
    SUM(DATE(created_at)=CURDATE()) today,
    COALESCE(SUM(CASE WHEN status='completed' THEN total END),0) revenue FROM bookings`);
  const [[m]] = await pool.query('SELECT COUNT(*) unread FROM messages WHERE is_read=0');
  const [[s]] = await pool.query('SELECT COUNT(*) active FROM services WHERE is_active=1');
  const [recent] = await pool.query('SELECT id,ref,customer_name,phone,status,total,created_at FROM bookings ORDER BY id DESC LIMIT 6');
  const [top] = await pool.query('SELECT title, SUM(qty) n FROM booking_items GROUP BY title ORDER BY n DESC LIMIT 5');
  const num = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v || 0)]));
  res.json({ bookings: num(c), unreadMessages: Number(m.unread), activeServices: Number(s.active), recent, top });
}));

/* ---------- BOOKINGS ---------- */
function bookingFilter(q) {
  const where = [], args = [];
  if (STATUSES.includes(q.status)) { where.push('status=?'); args.push(q.status); }
  if (q.q) { where.push('(customer_name LIKE ? OR phone LIKE ? OR ref LIKE ?)'); const l = `%${clean(q.q, 50)}%`; args.push(l, l, l); }
  return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', args };
}

router.get('/bookings', wrap(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1), size = 15;
  const f = bookingFilter(req.query);
  const [[{ n }]] = await pool.query(`SELECT COUNT(*) n FROM bookings ${f.sql}`, f.args);
  const [rows] = await pool.query(`SELECT * FROM bookings ${f.sql} ORDER BY id DESC LIMIT ? OFFSET ?`, [...f.args, size, (page - 1) * size]);
  if (rows.length) {
    const [items] = await pool.query('SELECT booking_id,title,qty,price FROM booking_items WHERE booking_id IN (?)', [rows.map(r => r.id)]);
    rows.forEach(r => { r.total = Number(r.total); r.items = items.filter(i => i.booking_id === r.id).map(i => ({ ...i, price: i.price == null ? null : Number(i.price) })); });
  }
  res.json({ rows, total: Number(n), page, pages: Math.max(Math.ceil(n / size), 1) });
}));

router.get('/bookings/export.csv', wrap(async (req, res) => {
  const f = bookingFilter(req.query);
  const [rows] = await pool.query(`SELECT b.*, (SELECT GROUP_CONCAT(CONCAT(title,' x',qty) SEPARATOR '; ') FROM booking_items WHERE booking_id=b.id) services FROM bookings b ${f.sql} ORDER BY id DESC`, f.args);
  const esc = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const head = ['Booking ID', 'Date', 'Name', 'Phone', 'Address', 'Pincode', 'Preferred date', 'Slot', 'Services', 'Total', 'Status', 'Notes'];
  const csv = [head.join(','), ...rows.map(r => [r.ref, r.created_at, r.customer_name, r.phone, r.address, r.pincode, r.preferred_date, r.preferred_slot, r.services, r.total, r.status, r.notes].map(esc).join(','))].join('\n');
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="bookings.csv"' }).send('\uFEFF' + csv);
}));

router.patch('/bookings/:id', wrap(async (req, res) => {
  const sets = [], args = [];
  if (req.body.status !== undefined) { if (!STATUSES.includes(req.body.status)) throw bad('Invalid status'); sets.push('status=?'); args.push(req.body.status); }
  if (req.body.admin_notes !== undefined) { sets.push('admin_notes=?'); args.push(clean(req.body.admin_notes, 1000)); }
  if (!sets.length) throw bad('Nothing to update');
  await pool.query(`UPDATE bookings SET ${sets.join(',')} WHERE id=?`, [...args, req.params.id]);
  res.json({ ok: true });
}));
router.delete('/bookings/:id', wrap(async (req, res) => { await pool.query('DELETE FROM bookings WHERE id=?', [req.params.id]); res.json({ ok: true }); }));

/* ---------- SERVICES (with Cloudinary image) ---------- */
function serviceFields(b) {
  const title = clean(b.title, 150), category = clean(b.category, 60);
  if (!title || !category) throw bad('Title and category are required');
  const price = b.price === '' || b.price == null ? null : Number(b.price);
  if (price !== null && (isNaN(price) || price < 0)) throw bad('Enter a valid price');
  return {
    category, title, description: clean(b.description, 1500), includes: clean(b.includes, 1500), price,
    price_note: clean(b.price_note, 80) || null, duration: clean(b.duration, 60) || null,
    is_active: b.is_active === 'false' || b.is_active === false || b.is_active === '0' ? 0 : 1,
    is_featured: b.is_featured === 'true' || b.is_featured === true || b.is_featured === '1' ? 1 : 0,
    sort_order: parseInt(b.sort_order) || 0
  };
}
router.get('/services', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM services ORDER BY sort_order, id');
  res.json(rows.map(r => ({ ...r, price: r.price == null ? null : Number(r.price) })));
}));
router.post('/services', upload.single('image'), wrap(async (req, res) => {
  const f = serviceFields(req.body);
  if (req.file) { const u = await cloud.uploadBuffer(req.file.buffer); f.image_url = u.url; f.image_public_id = u.publicId; }
  const keys = Object.keys(f);
  const [r] = await pool.query(`INSERT INTO services (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, keys.map(k => f[k]));
  res.status(201).json({ id: r.insertId });
}));
router.put('/services/:id', upload.single('image'), wrap(async (req, res) => {
  const [[old]] = await pool.query('SELECT image_public_id FROM services WHERE id=?', [req.params.id]);
  if (!old) throw Object.assign(bad('Service not found'), { status: 404 });
  const f = serviceFields(req.body);
  if (req.file) { const u = await cloud.uploadBuffer(req.file.buffer); f.image_url = u.url; f.image_public_id = u.publicId; await cloud.destroy(old.image_public_id); }
  else if (req.body.remove_image === 'true') { f.image_url = null; f.image_public_id = null; await cloud.destroy(old.image_public_id); }
  const keys = Object.keys(f);
  await pool.query(`UPDATE services SET ${keys.map(k => k + '=?').join(',')} WHERE id=?`, [...keys.map(k => f[k]), req.params.id]);
  res.json({ ok: true });
}));
router.delete('/services/:id', wrap(async (req, res) => {
  const [[old]] = await pool.query('SELECT image_public_id FROM services WHERE id=?', [req.params.id]);
  await pool.query('DELETE FROM services WHERE id=?', [req.params.id]);
  if (old) await cloud.destroy(old.image_public_id);
  res.json({ ok: true });
}));

/* ---------- MESSAGES ---------- */
router.get('/messages', wrap(async (req, res) => { const [r] = await pool.query('SELECT * FROM messages ORDER BY id DESC LIMIT 200'); res.json(r); }));
router.patch('/messages/:id', wrap(async (req, res) => { await pool.query('UPDATE messages SET is_read=? WHERE id=?', [req.body.is_read ? 1 : 0, req.params.id]); res.json({ ok: true }); }));
router.delete('/messages/:id', wrap(async (req, res) => { await pool.query('DELETE FROM messages WHERE id=?', [req.params.id]); res.json({ ok: true }); }));

/* ---------- TESTIMONIALS ---------- */
router.get('/testimonials', wrap(async (req, res) => { const [r] = await pool.query('SELECT * FROM testimonials ORDER BY id DESC'); res.json(r); }));
const tFields = b => {
  if (clean(b.name, 100).length < 2 || clean(b.text, 800).length < 5) throw bad('Name and review text are required');
  return [clean(b.name, 100), clean(b.location, 100) || null, Math.min(Math.max(parseInt(b.rating) || 5, 1), 5), clean(b.text, 800), b.is_active === false || b.is_active === 0 ? 0 : 1];
};
router.post('/testimonials', wrap(async (req, res) => { await pool.query('INSERT INTO testimonials (name,location,rating,text,is_active) VALUES (?,?,?,?,?)', tFields(req.body)); res.status(201).json({ ok: true }); }));
router.put('/testimonials/:id', wrap(async (req, res) => { await pool.query('UPDATE testimonials SET name=?,location=?,rating=?,text=?,is_active=? WHERE id=?', [...tFields(req.body), req.params.id]); res.json({ ok: true }); }));
router.delete('/testimonials/:id', wrap(async (req, res) => { await pool.query('DELETE FROM testimonials WHERE id=?', [req.params.id]); res.json({ ok: true }); }));

/* ---------- FAQS ---------- */
router.get('/faqs', wrap(async (req, res) => { const [r] = await pool.query('SELECT * FROM faqs ORDER BY sort_order, id'); res.json(r); }));
const fFields = b => {
  if (clean(b.question, 300).length < 3 || clean(b.answer, 2000).length < 2) throw bad('Question and answer are required');
  return [clean(b.question, 300), clean(b.answer, 2000), parseInt(b.sort_order) || 0, b.is_active === false || b.is_active === 0 ? 0 : 1];
};
router.post('/faqs', wrap(async (req, res) => { await pool.query('INSERT INTO faqs (question,answer,sort_order,is_active) VALUES (?,?,?,?)', fFields(req.body)); res.status(201).json({ ok: true }); }));
router.put('/faqs/:id', wrap(async (req, res) => { await pool.query('UPDATE faqs SET question=?,answer=?,sort_order=?,is_active=? WHERE id=?', [...fFields(req.body), req.params.id]); res.json({ ok: true }); }));
router.delete('/faqs/:id', wrap(async (req, res) => { await pool.query('DELETE FROM faqs WHERE id=?', [req.params.id]); res.json({ ok: true }); }));

/* ---------- SETTINGS ---------- */
const SETTING_KEYS = ['business_name', 'phone', 'whatsapp', 'email', 'address', 'working_hours', 'service_area', 'tagline', 'facebook', 'instagram', 'google_maps'];
router.get('/settings', wrap(async (req, res) => { const s = await getSettings(); res.json(Object.fromEntries(SETTING_KEYS.map(k => [k, s[k] || '']))); }));
router.put('/settings', wrap(async (req, res) => {
  for (const k of SETTING_KEYS) {
    if (req.body[k] === undefined) continue;
    let v = clean(req.body[k], 500);
    if (k === 'whatsapp') { v = v.replace(/\D/g, ''); if (v.length === 10) v = '91' + v; }
    await pool.query('INSERT INTO settings (`key`,`value`) VALUES (?,?) ON DUPLICATE KEY UPDATE `value`=VALUES(`value`)', [k, v]);
  }
  res.json({ ok: true });
}));

module.exports = router;
