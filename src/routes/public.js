const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const { pool, clean, phone10, validPhone, bad, wrap, getSettings, buildWhatsAppText } = require('../lib/util');

const publicSettingKeys = ['business_name', 'phone', 'whatsapp', 'email', 'address', 'working_hours', 'service_area', 'tagline', 'facebook', 'instagram', 'google_maps'];

router.get('/services', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT id,category,title,description,includes,price,price_note,duration,image_url,is_featured FROM services WHERE is_active=1 ORDER BY sort_order, id');
  res.set('Cache-Control', 'public, max-age=60');
  res.json(rows.map(r => ({ ...r, price: r.price == null ? null : Number(r.price), includes: r.includes ? r.includes.split('\n').filter(Boolean) : [] })));
}));

router.get('/settings', wrap(async (req, res) => {
  const s = await getSettings();
  res.set('Cache-Control', 'public, max-age=60');
  res.json(Object.fromEntries(publicSettingKeys.map(k => [k, s[k] || ''])));
}));

router.get('/testimonials', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT id,name,location,rating,text FROM testimonials WHERE is_active=1 ORDER BY id DESC LIMIT 12');
  res.json(rows);
}));

router.get('/faqs', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT id,question,answer FROM faqs WHERE is_active=1 ORDER BY sort_order, id');
  res.json(rows);
}));

const strict = rateLimit({ windowMs: 60 * 60 * 1000, limit: 25, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please try again later.' } });

router.post('/bookings', strict, wrap(async (req, res) => {
  const c = req.body.customer || {};
  const reqItems = Array.isArray(req.body.items) ? req.body.items.slice(0, 30) : [];
  const phone = phone10(c.phone);
  if (clean(c.name, 120).length < 2) throw bad('Please enter your name');
  if (!validPhone(phone)) throw bad('Enter a valid 10-digit mobile number');
  if (clean(c.address, 600).length < 8) throw bad('Please enter your full address');
  if (!reqItems.length) throw bad('Your cart is empty');

  const ids = reqItems.map(i => Number(i.id)).filter(Boolean);
  const [svc] = await pool.query('SELECT id,title,price FROM services WHERE is_active=1 AND id IN (?)', [ids.length ? ids : [0]]);
  const map = new Map(svc.map(s => [s.id, s]));
  const items = [];
  for (const i of reqItems) {
    const s = map.get(Number(i.id));
    if (!s) continue;
    items.push({ service_id: s.id, title: s.title, price: s.price == null ? null : Number(s.price), qty: Math.min(Math.max(parseInt(i.qty) || 1, 1), 10) });
  }
  if (!items.length) throw bad('Selected services are no longer available. Please refresh.');
  const total = items.reduce((t, i) => t + (i.price || 0) * i.qty, 0);

  const date = /^\d{4}-\d{2}-\d{2}$/.test(c.date || '') ? c.date : null;
  const ref = 'RPC' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + crypto.randomBytes(2).toString('hex').toUpperCase();
  const b = {
    ref, customer_name: clean(c.name, 120), phone, email: clean(c.email, 190) || null,
    address: clean(c.address, 600), pincode: clean(c.pincode, 10) || null,
    preferred_date: date, preferred_slot: clean(c.slot, 40) || null, notes: clean(c.notes, 600) || null
  };
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      'INSERT INTO bookings (ref,customer_name,phone,email,address,pincode,preferred_date,preferred_slot,notes,total) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [b.ref, b.customer_name, b.phone, b.email, b.address, b.pincode, b.preferred_date, b.preferred_slot, b.notes, total]);
    for (const i of items)
      await conn.query('INSERT INTO booking_items (booking_id,service_id,title,price,qty) VALUES (?,?,?,?,?)', [r.insertId, i.service_id, i.title, i.price, i.qty]);
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }

  const s = await getSettings();
  const text = buildWhatsAppText(b, items, total);
  res.status(201).json({ ref, total, whatsappUrl: `https://wa.me/${s.whatsapp || '919326574312'}?text=${encodeURIComponent(text)}` });
}));

router.get('/bookings/track', strict, wrap(async (req, res) => {
  const ref = clean(req.query.ref, 20).toUpperCase();
  const phone = phone10(req.query.phone);
  const [[b]] = await pool.query('SELECT id,ref,customer_name,status,preferred_date,preferred_slot,total,created_at FROM bookings WHERE ref=? AND phone=?', [ref, phone]);
  if (!b) return res.status(404).json({ error: 'No booking found. Check the booking ID and phone number.' });
  const [items] = await pool.query('SELECT title,qty FROM booking_items WHERE booking_id=?', [b.id]);
  delete b.id;
  res.json({ ...b, total: Number(b.total), items });
}));

router.post('/contact', strict, wrap(async (req, res) => {
  const { name, phone, email, subject, message } = req.body;
  if (clean(name, 120).length < 2) throw bad('Please enter your name');
  if (clean(message, 2000).length < 5) throw bad('Please write a message');
  const p = phone10(phone);
  if (!p && !clean(email)) throw bad('Add a phone number or email so we can reply');
  if (p && !validPhone(p)) throw bad('Enter a valid 10-digit mobile number');
  await pool.query('INSERT INTO messages (name,phone,email,subject,message) VALUES (?,?,?,?,?)',
    [clean(name, 120), p || null, clean(email, 190) || null, clean(subject, 160) || null, clean(message, 2000)]);
  res.status(201).json({ ok: true });
}));

module.exports = router;
