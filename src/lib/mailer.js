const nodemailer = require('nodemailer');

let transporter = null;
function get() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  const port = Number(process.env.SMTP_PORT || 465);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const t = get();
  if (!t) {
    console.warn('[mail] SMTP not configured. Email NOT sent. Subject:', subject, '\n', text);
    return false;
  }
  await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, html, text });
  return true;
}

module.exports = { sendMail };
