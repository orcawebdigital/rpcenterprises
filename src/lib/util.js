const pool = require('../db');

const clean = (v, max = 500) => (v == null ? '' : String(v).trim().slice(0, max));
const phone10 = v => String(v || '').replace(/\D/g, '').slice(-10);
const validPhone = p => /^[6-9]\d{9}$/.test(p);
const bad = (msg) => { const e = new Error(msg); e.status = 400; return e; };
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function getSettings() {
  const [rows] = await pool.query('SELECT `key`,`value` FROM settings');
  return Object.fromEntries(rows.map(r => [r.key, r.value]));
}

const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

function buildWhatsAppText(b, items, total) {
  const lines = items.map((i, n) => `${n + 1}. ${i.title} x${i.qty}${i.price != null ? ' – ' + money(i.price * i.qty) : ' – Quote after inspection'}`);
  return [
    `*New Service Booking* (${b.ref})`, '',
    '*Services*', ...lines, '',
    `*Estimated total:* ${money(total)} (final amount confirmed after inspection)`, '',
    `*Name:* ${b.customer_name}`, `*Phone:* ${b.phone}`,
    `*Address:* ${b.address}${b.pincode ? ' - ' + b.pincode : ''}`,
    `*Preferred:* ${b.preferred_date || 'Any day'}${b.preferred_slot ? ', ' + b.preferred_slot : ''}`,
    b.notes ? `*Notes:* ${b.notes}` : null
  ].filter(x => x !== null).join('\n');
}

module.exports = { pool, clean, phone10, validPhone, bad, wrap, getSettings, buildWhatsAppText, money };
