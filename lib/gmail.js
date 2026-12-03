'use strict';
// Gmail API ile e-posta gönderimi (Google OAuth 2.0). SMTP değil HTTPS kullandığı için Render gibi bulutlarda da çalışır.
// Akış: site sahibi /admin/eposta sayfasından Gmail hesabını bir kez bağlar; sunucu yenileme anahtarını (refresh token)
// veritabanında saklar ve her doğrulama kodunu bu hesaptan gönderir.
const crypto = require('node:crypto');
const { buildMessage } = require('./smtp');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token'; // testlerde değiştirilebilir
const SEND_URL = process.env.GMAIL_SEND_URL || 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/gmail.send'];

const state = { refreshToken: process.env.GMAIL_REFRESH_TOKEN || '', email: process.env.GMAIL_SENDER || '', access: null, accessExp: 0 };
const pendingStates = new Map(); // CSRF koruması için OAuth "state" değerleri

const clientConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const gmailReady = () => clientConfigured() && !!state.refreshToken;
const connectedEmail = () => state.email;
function setToken(refreshToken, email) { state.refreshToken = refreshToken || ''; state.email = email || ''; state.access = null; state.accessExp = 0; }

function authUrl(redirectUri) {
  const s = crypto.randomBytes(16).toString('hex');
  pendingStates.set(s, Date.now() + 10 * 60e3);
  for (const [k, exp] of pendingStates) if (exp < Date.now()) pendingStates.delete(k);
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code',
    scope: SCOPES.join(' '), access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state: s,
  });
  return `${AUTH_URL}?${p}`;
}
function checkState(s) {
  const exp = pendingStates.get(s);
  pendingStates.delete(s);
  return !!exp && exp > Date.now();
}

async function tokenRequest(params) {
  const res = await fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google token hatası (${res.status}): ${j.error_description || j.error || 'bilinmiyor'}`);
  return j;
}

// Yetkilendirme kodunu yenileme anahtarı + e-posta adresine çevirir
async function exchangeCode(code, redirectUri) {
  const j = await tokenRequest({ code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' });
  if (!j.refresh_token) throw new Error('Google yenileme anahtarı vermedi. Google hesabındaki uygulama iznini kaldırıp tekrar bağla.');
  let email = '';
  try { email = JSON.parse(Buffer.from(String(j.id_token).split('.')[1], 'base64url').toString('utf8')).email || ''; } catch (e) {}
  if (!String(j.scope || '').includes('gmail.send')) throw new Error('Gmail gönderme izni verilmedi. Bağlarken "e-posta gönder" iznini işaretle.');
  return { refreshToken: j.refresh_token, email };
}

async function accessToken() {
  if (state.access && state.accessExp > Date.now() + 60e3) return state.access;
  const j = await tokenRequest({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, refresh_token: state.refreshToken, grant_type: 'refresh_token' });
  state.access = j.access_token;
  state.accessExp = Date.now() + (Number(j.expires_in) || 3600) * 1000;
  return state.access;
}

async function gmailSend({ to, subject, text, html, fromName }) {
  const from = `${fromName || 'YKS 2027 Ajandası'} <${state.email || 'me'}>`;
  const raw = Buffer.from(buildMessage({ from, to, subject, text, html })).toString('base64url');
  const token = await accessToken();
  const res = await fetch(SEND_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) });
  if (res.status === 401) state.access = null;
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gmail API ${res.status}: ${body.slice(0, 300)}`);
  }
  return true;
}

module.exports = { clientConfigured, gmailReady, connectedEmail, setToken, authUrl, checkState, exchangeCode, gmailSend };
