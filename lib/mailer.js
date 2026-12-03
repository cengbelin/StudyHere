'use strict';
// E-posta gönderimi, öncelik sırasıyla:
// 1) Gmail API + Google OAuth (site sahibinin Gmail hesabı; bulutta çalışır)
// 2) Brevo HTTPS API
// 3) SMTP (yalnızca yerelde; bulut servisleri SMTP'yi engeller)
// Hiçbiri yoksa kodlar sunucu konsoluna yazılır.
const { sendMail: smtpSend, smtpConfigured } = require('./smtp');
const gmail = require('./gmail');

function parseFrom(s) {
  const m = String(s || '').match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim() || undefined, email: m[2].trim() } : { email: String(s || '').trim() };
}

function provider() {
  if (gmail.gmailReady()) return 'gmail';
  if (process.env.BREVO_API_KEY && process.env.MAIL_FROM) return 'brevo';
  if (smtpConfigured()) return 'smtp';
  return null;
}

async function brevoSend({ to, subject, text, html }) {
  const sender = parseFrom(process.env.MAIL_FROM);
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text, htmlContent: html || text }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Brevo ${res.status}: ${body.slice(0, 300)}`);
  }
  return true;
}

async function sendMail(msg) {
  const p = provider();
  if (p === 'gmail') return gmail.gmailSend({ ...msg, fromName: parseFrom(process.env.MAIL_FROM).name });
  if (p === 'brevo') return brevoSend(msg);
  if (p === 'smtp') return smtpSend(msg);
  throw new Error('E-posta sağlayıcısı ayarlı değil.');
}

module.exports = { sendMail, provider, mailConfigured: () => !!provider(), gmail };
