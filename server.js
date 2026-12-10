'use strict';
// StudyHere — sunucu. Bağımlılık yok: node:http + node:crypto + (yerel SQLite veya Turso) + (Brevo veya SMTP).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

try { process.loadEnvFile(path.join(__dirname, '.env')); } catch (e) { /* .env yoksa ortam değişkenleri kullanılır */ }
const { openDb } = require('./lib/db');
const { sendMail, provider, mailConfigured } = require('./lib/mailer');
let ai = null;
try { ai = require('./lib/ai'); } catch (e) { console.warn('Yapay zekâ modülü yüklenemedi (npm install çalıştırıldı mı?):', e.message); }
const aiReady = () => !!(ai && ai.aiConfigured());
const AI_DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT) || 40;

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const APP_NAME = 'StudyHere';
// Canlı ortam: NODE_ENV=production ya da HTTPS çerezi açık. Canlıda doğrulama kodları hiçbir zaman loglara yazılmaz.
const IS_PROD = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === '1';
const SESSION_DAYS = 30;
const CODE_MINUTES = 15;
const RESEND_SECONDS = 60;
const DATA_KEYS = new Set(['progress', 'profile', 'settings', 'exams', 'program', 'library']);
const DEFAULT_EXAM_DATE = '2027-06-19';
const todayTR = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // Türkiye saati (UTC+3)
const MAX_BODY = 3 * 1024 * 1024;

let db; // openDb() ile açılır

const q = {
  userByName: n => db.get('SELECT * FROM users WHERE username = ?', n),
  userByEmail: e => db.get('SELECT * FROM users WHERE email = ?', e),
  userById: id => db.get('SELECT * FROM users WHERE id = ?', id),
  insertUser: (u, e, f, l, h, t) => db.run('INSERT INTO users (username, email, first_name, last_name, pass_hash, verified, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)', u, e, f, l, h, t),
  setVerified: id => db.run('UPDATE users SET verified = 1 WHERE id = ?', id),
  setPass: (h, id) => db.run('UPDATE users SET pass_hash = ? WHERE id = ?', h, id),
  setNames: (f, l, id) => db.run('UPDATE users SET first_name = ?, last_name = ? WHERE id = ?', f, l, id),
  async deleteUser(id) {
    await db.run('DELETE FROM codes WHERE user_id = ?', id);
    await db.run('DELETE FROM sessions WHERE user_id = ?', id);
    await db.run('DELETE FROM user_data WHERE user_id = ?', id);
    await db.run('DELETE FROM mistakes WHERE user_id = ?', id);
    await db.run('DELETE FROM users WHERE id = ?', id);
  },
  getCode: (id, p) => db.get('SELECT * FROM codes WHERE user_id = ? AND purpose = ?', id, p),
  putCode: (id, p, h, exp, sent) => db.run('INSERT OR REPLACE INTO codes (user_id, purpose, code_hash, expires_at, sent_at, attempts) VALUES (?, ?, ?, ?, ?, 0)', id, p, h, exp, sent),
  bumpCode: (id, p) => db.run('UPDATE codes SET attempts = attempts + 1 WHERE user_id = ? AND purpose = ?', id, p),
  delCode: (id, p) => db.run('DELETE FROM codes WHERE user_id = ? AND purpose = ?', id, p),
  newSession: (h, id, exp) => db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', h, id, exp),
  getSession: h => db.get('SELECT * FROM sessions WHERE token_hash = ?', h),
  delSession: h => db.run('DELETE FROM sessions WHERE token_hash = ?', h),
  delUserSessions: id => db.run('DELETE FROM sessions WHERE user_id = ?', id),
  purgeSessions: t => db.run('DELETE FROM sessions WHERE expires_at < ?', t),
  getData: id => db.all('SELECT key, value, updated_at FROM user_data WHERE user_id = ?', id),
  async getJson(id, key) { const r = await db.get('SELECT value FROM user_data WHERE user_id = ? AND key = ?', id, key); try { return r ? JSON.parse(r.value) : null; } catch (e) { return null; } },
  putData: (id, k, v, t) => db.run('INSERT OR REPLACE INTO user_data (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)', id, k, v, t),
};

// ---------- yardımcılar ----------
const now = () => Date.now();
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(pw) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) return reject(err);
      resolve(`scrypt$${salt.toString('hex')}$${key.toString('hex')}`);
    });
  });
}
function checkPassword(pw, stored) {
  return new Promise(resolve => {
    const [alg, saltHex, keyHex] = String(stored).split('$');
    if (alg !== 'scrypt' || !saltHex || !keyHex) return resolve(false);
    const expected = Buffer.from(keyHex, 'hex');
    crypto.scrypt(pw, Buffer.from(saltHex, 'hex'), expected.length, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) return resolve(false);
      resolve(crypto.timingSafeEqual(key, expected));
    });
  });
}

// Basit hız sınırı (bellekte)
const buckets = new Map();
function limited(key, max, windowMs) {
  const t = now();
  const b = buckets.get(key);
  if (!b || b.reset < t) { buckets.set(key, { n: 1, reset: t + windowMs }); return false; }
  b.n++;
  return b.n > max;
}
setInterval(() => {
  const t = now();
  for (const [k, b] of buckets) if (b.reset < t) buckets.delete(k);
  if (db) q.purgeSessions(t).catch(() => {});
}, 10 * 60 * 1000).unref();

const publicUser = u => ({ username: u.username, email: u.email, firstName: u.first_name, lastName: u.last_name, verified: !!u.verified, createdAt: u.created_at });

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

async function issueCode(user, purpose) {
  const existing = await q.getCode(user.id, purpose);
  if (existing && now() - existing.sent_at < RESEND_SECONDS * 1000) {
    const wait = Math.ceil((RESEND_SECONDS * 1000 - (now() - existing.sent_at)) / 1000);
    return { ok: false, wait };
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await q.putCode(user.id, purpose, sha256(user.id + ':' + code), now() + CODE_MINUTES * 60 * 1000, now());
  const what = purpose === 'reset' ? 'şifre sıfırlama' : 'e-posta doğrulama';
  const text = `Merhaba ${user.first_name},\n\n${APP_NAME} ${what} kodun: ${code}\n\nKod ${CODE_MINUTES} dakika geçerlidir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.\n`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#161a24">
    <p>Merhaba ${escapeHtml(user.first_name)},</p>
    <p>${APP_NAME} ${what} kodun:</p>
    <p style="font-size:30px;font-weight:bold;letter-spacing:6px;margin:16px 0">${code}</p>
    <p>Kod ${CODE_MINUTES} dakika geçerlidir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.</p></div>`;
  if (!mailConfigured()) {
    if (IS_PROD) {
      // Canlıda kod asla konsola düşmez; e-posta yoksa işlem güvenli şekilde durur.
      await q.delCode(user.id, purpose);
      console.error('E-posta sağlayıcısı ayarlı değil: doğrulama kodu gönderilemedi.');
      return { ok: false, error: 'E-posta gönderimi şu an kullanılamıyor. Biraz sonra tekrar dene.' };
    }
    console.log(`[GELİŞTİRME] E-posta sağlayıcısı ayarlı değil. ${user.username} için ${what} kodu: ${code}`);
    return { ok: true, mailSent: false };
  }
  try {
    await sendMail({ to: user.email, subject: `${APP_NAME} – ${what} kodun: ${code}`, text, html });
    return { ok: true, mailSent: true };
  } catch (err) {
    console.error('E-posta gönderilemedi:', err.message);
    await q.delCode(user.id, purpose);
    return { ok: false, error: 'Doğrulama e-postası gönderilemedi. Biraz sonra tekrar dene; sorun sürerse site yöneticisi e-posta ayarlarını kontrol etmeli.' };
  }
}
async function checkCode(user, purpose, code) {
  const row = await q.getCode(user.id, purpose);
  if (!row) return 'Geçerli bir kod yok. Yeni kod iste.';
  if (row.expires_at < now()) { await q.delCode(user.id, purpose); return 'Kodun süresi doldu. Yeni kod iste.'; }
  if (row.attempts >= 5) { await q.delCode(user.id, purpose); return 'Çok fazla hatalı deneme. Yeni kod iste.'; }
  const given = sha256(user.id + ':' + String(code || '').trim());
  if (!crypto.timingSafeEqual(Buffer.from(given), Buffer.from(row.code_hash))) { await q.bumpCode(user.id, purpose); return 'Kod hatalı.'; }
  await q.delCode(user.id, purpose);
  return null;
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function isHttps(req) { return process.env.COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https'; }
async function startSession(req, res, user) {
  const token = crypto.randomBytes(32).toString('base64url');
  await q.newSession(sha256(token), user.id, now() + SESSION_DAYS * 864e5);
  res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${isHttps(req) ? '; Secure' : ''}`);
}
async function currentUser(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const s = await q.getSession(sha256(token));
  if (!s || s.expires_at < now()) return null;
  const u = await q.userById(s.user_id);
  return u && u.verified ? u : null;
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Veri çok büyük'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (e) { reject(Object.assign(new Error('Geçersiz JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
const clientIp = req => (process.env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';

const RE_USER = /^[a-zA-Z0-9_.]{3,24}$/;
const RE_MAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-zA-Z]{2,24}$/;
const cleanName = s => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 50);
function maskEmail(e) {
  const [u, d] = String(e).split('@');
  return (u.length <= 2 ? u[0] + '*' : u.slice(0, 2) + '*'.repeat(Math.min(6, u.length - 2))) + '@' + d;
}

// ---------- modüller: kaynaklar, StudyHere+, çalışma odası, online ders, hata defteri ----------
const resources = require('./lib/resources');
const modCtx = { getDb: () => db, send, limited, now, isAdmin: req => isAdmin(req), DATA_KEYS };
const plusMod = require('./lib/plus')(modCtx);
const roomsMod = require('./lib/rooms')(modCtx);
const lessonsMod = require('./lib/lessons')(Object.assign({}, modCtx, { roleOf: plusMod.roleOf }));
const mistakesMod = require('./lib/mistakes')(modCtx);

// ---------- API ----------
const EXAM_KEYS = new Set(['lgs', 'yks', 'yds', 'ales', 'kpss']);
const YKS_FIELDS = new Set(['Sayısal', 'Eşit Ağırlık', 'Sözel', 'Dil']);
const routes = {
  'POST /api/auth/register': async (req, res, body) => {
    if (limited('reg:' + clientIp(req), 8, 3600e3)) return send(res, 429, { error: 'Çok fazla kayıt denemesi. Biraz sonra tekrar dene.' });
    const firstName = cleanName(body.firstName), lastName = cleanName(body.lastName);
    const username = String(body.username || '').trim(), email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!firstName || !lastName) return send(res, 400, { error: 'Ad ve soyad gerekli.' });
    if (!RE_USER.test(username)) return send(res, 400, { error: 'Kullanıcı adı 3–24 karakter olmalı; harf, rakam, nokta ve alt çizgi kullanılabilir.' });
    if (!RE_MAIL.test(email)) return send(res, 400, { error: 'Geçerli bir e-posta adresi gir.' });
    if (password.length < 8 || password.length > 128) return send(res, 400, { error: 'Şifre en az 8 karakter olmalı.' });
    if (!/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(password) || !/\d/.test(password)) return send(res, 400, { error: 'Şifre en az bir harf ve bir rakam içermeli.' });
    const byName = await q.userByName(username), byMail = await q.userByEmail(email);
    if (byName && byName.verified) return send(res, 409, { error: 'Bu kullanıcı adı alınmış.' });
    if (byMail && byMail.verified) return send(res, 409, { error: 'Bu e-posta adresiyle kayıtlı bir hesap var. Giriş yapmayı dene.' });
    // Doğrulanmamış eski kayıtlar yeniden kayıtta silinir
    if (byName) await q.deleteUser(byName.id);
    if (byMail && (!byName || byMail.id !== byName.id)) await q.deleteUser(byMail.id);
    const hash = await hashPassword(password);
    const info = await q.insertUser(username, email, firstName, lastName, hash, now());
    const user = info.lastInsertRowid ? await q.userById(info.lastInsertRowid) : await q.userByName(username);
    const exam = EXAM_KEYS.has(String(body.exam || '')) ? String(body.exam) : 'yks';
    const profile = { exam };
    if (exam === 'yks' && YKS_FIELDS.has(String(body.field || ''))) profile.field = String(body.field);
    await q.putData(user.id, 'profile', JSON.stringify(profile), now());
    const r = await issueCode(user, 'verify');
    if (!r.ok && r.error) { await q.deleteUser(user.id); return send(res, 502, { error: r.error }); }
    send(res, 200, { ok: true, username: user.username, emailMasked: maskEmail(user.email), mailSent: !!r.mailSent });
  },

  'POST /api/auth/verify': async (req, res, body) => {
    const user = await q.userByName(String(body.username || '').trim());
    if (!user) return send(res, 400, { error: 'Kullanıcı bulunamadı.' });
    if (user.verified) return send(res, 400, { error: 'Hesap zaten doğrulanmış. Giriş yapabilirsin.' });
    if (limited('ver:' + user.id, 20, 3600e3)) return send(res, 429, { error: 'Çok fazla deneme.' });
    const err = await checkCode(user, 'verify', body.code);
    if (err) return send(res, 400, { error: err });
    await q.setVerified(user.id);
    await startSession(req, res, user);
    send(res, 200, { ok: true, user: publicUser(await q.userById(user.id)) });
  },

  'POST /api/auth/resend': async (req, res, body) => {
    const user = await q.userByName(String(body.username || '').trim());
    if (!user || user.verified) return send(res, 200, { ok: true });
    const r = await issueCode(user, 'verify');
    if (!r.ok) return send(res, r.wait ? 429 : 502, { error: r.wait ? `Yeni kod için ${r.wait} sn bekle.` : r.error });
    send(res, 200, { ok: true, emailMasked: maskEmail(user.email), mailSent: !!r.mailSent });
  },

  'POST /api/auth/login': async (req, res, body) => {
    const username = String(body.username || '').trim(), password = String(body.password || '');
    if (limited('login:' + clientIp(req) + ':' + username.toLowerCase(), 10, 15 * 60e3)) return send(res, 429, { error: 'Çok fazla deneme. 15 dakika sonra tekrar dene.' });
    const user = await q.userByName(username);
    // Kopyala-yapıştırda gelen baştaki/sondaki boşluk yüzünden giriş başarısız olmasın
    const ok = user && ((await checkPassword(password, user.pass_hash)) || (password.trim() !== password && (await checkPassword(password.trim(), user.pass_hash))));
    if (!ok) return send(res, 401, { error: 'Kullanıcı adı veya şifre hatalı.' });
    if (!user.verified) {
      // Hâlâ geçerli bir kod varsa yenisini üretme: aksi hâlde her giriş denemesi elindeki kodu geçersiz kılar.
      const existing = await q.getCode(user.id, 'verify');
      const stillValid = existing && existing.expires_at > now() && existing.attempts < 5;
      const r = stillValid ? { mailSent: mailConfigured() } : await issueCode(user, 'verify');
      if (r.error) return send(res, 502, { error: r.error });
      return send(res, 200, { needVerify: true, username: user.username, emailMasked: maskEmail(user.email), mailSent: !!r.mailSent, wait: r.wait || 0, reused: !!stillValid });
    }
    await startSession(req, res, user);
    send(res, 200, { ok: true, user: publicUser(user) });
  },

  'POST /api/auth/logout': async (req, res) => {
    const token = parseCookies(req).sid;
    if (token) await q.delSession(sha256(token));
    res.setHeader('Set-Cookie', 'sid=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
    send(res, 200, { ok: true });
  },

  'POST /api/auth/forgot': async (req, res, body) => {
    if (limited('forgot:' + clientIp(req), 10, 3600e3)) return send(res, 429, { error: 'Çok fazla istek. Biraz sonra tekrar dene.' });
    if (IS_PROD && !mailConfigured()) return send(res, 503, { error: 'E-posta gönderimi şu an kullanılamıyor. Biraz sonra tekrar dene.' });
    const user = await q.userByName(String(body.username || '').trim());
    let mailSent = false;
    if (user && user.verified) { const r = await issueCode(user, 'reset'); mailSent = !!r.mailSent; if (r.wait) return send(res, 429, { error: `Yeni kod için ${r.wait} sn bekle.` }); }
    send(res, 200, { ok: true, mailSent });
  },

  'POST /api/auth/reset': async (req, res, body) => {
    const user = await q.userByName(String(body.username || '').trim());
    const password = String(body.password || '');
    if (!user || !user.verified) return send(res, 400, { error: 'Kod hatalı.' });
    if (password.length < 8 || !/\d/.test(password)) return send(res, 400, { error: 'Yeni şifre en az 8 karakter olmalı ve rakam içermeli.' });
    const err = await checkCode(user, 'reset', body.code);
    if (err) return send(res, 400, { error: err });
    await q.setPass(await hashPassword(password), user.id);
    await q.delUserSessions(user.id);
    send(res, 200, { ok: true });
  },

  'POST /api/auth/password': async (req, res, body, user) => {
    if (!(await checkPassword(String(body.current || ''), user.pass_hash))) return send(res, 400, { error: 'Mevcut şifre hatalı.' });
    const next = String(body.next || '');
    if (next.length < 8 || !/\d/.test(next)) return send(res, 400, { error: 'Yeni şifre en az 8 karakter olmalı ve rakam içermeli.' });
    await q.setPass(await hashPassword(next), user.id);
    send(res, 200, { ok: true });
  },

  'GET /api/me': async (req, res, body, user) => {
    const data = {};
    for (const row of await q.getData(user.id)) { try { data[row.key] = JSON.parse(row.value); } catch (e) {} }
    delete data.chat; delete data.ai_usage;
    delete data.coach_touch;
    send(res, 200, Object.assign({ user: publicUser(user), data, mailConfigured: mailConfigured(), aiConfigured: aiReady(), isAdmin: await isAdmin(req) }, await plusMod.meExtras(user, req)));
  },

  'GET /api/ai/history': async (req, res, body, user) => {
    const chat = (await q.getJson(user.id, 'chat')) || [];
    const usage = (await q.getJson(user.id, 'ai_usage')) || {};
    const used = usage.date === todayTR() ? usage.n : 0;
    send(res, 200, { messages: chat.slice(-40), aiConfigured: aiReady(), left: Math.max(0, AI_DAILY_LIMIT - used) });
  },

  'POST /api/ai/reset': async (req, res, body, user) => {
    await q.putData(user.id, 'chat', '[]', now());
    send(res, 200, { ok: true });
  },

  'POST /api/ai/chat': async (req, res, body, user) => {
    if (!aiReady()) return send(res, 503, { error: 'Yapay zekâ asistanı henüz ayarlanmadı. Site yöneticisi ANTHROPIC_API_KEY değişkenini eklemeli.' });
    if (!(await plusMod.aiAllowed(user, req))) return send(res, 403, { error: 'Programını yapay zekânın kurup takip etmesi StudyHere+ Yapay Zekâ paketinde.' });
    const message = String(body.message || '').trim().slice(0, 2000);
    if (!message) return send(res, 400, { error: 'Mesaj boş.' });
    if (limited('ai:' + user.id, 6, 60e3)) return send(res, 429, { error: 'Biraz yavaş: dakikada en fazla 6 mesaj.' });
    const today = todayTR();
    const usage = (await q.getJson(user.id, 'ai_usage')) || {};
    const used = usage.date === today ? usage.n : 0;
    if (used >= AI_DAILY_LIMIT) return send(res, 429, { error: `Bugünkü ${AI_DAILY_LIMIT} mesaj hakkın doldu. Yarın tekrar yazabilirsin.` });
    await q.putData(user.id, 'ai_usage', JSON.stringify({ date: today, n: used + 1 }), now());
    const [chat, profile, program, settings] = await Promise.all(['chat', 'profile', 'program', 'settings'].map(k => q.getJson(user.id, k)));
    const examDate = (settings && settings.examDate) || DEFAULT_EXAM_DATE;
    let out;
    try {
      out = await ai.chat({ message, history: (chat || []).slice(-24), user: publicUser(user), profile, program, settings, today, examDate });
    } catch (err) {
      console.error('Yapay zekâ hatası:', err && err.message);
      return send(res, 502, { error: ai.errorMessage(err) });
    }
    const hist = (chat || []).concat([{ role: 'user', text: message, at: now() }, { role: 'assistant', text: out.reply, at: now(), changed: out.changed }]).slice(-60);
    await q.putData(user.id, 'chat', JSON.stringify(hist), now());
    if (out.changed) await q.putData(user.id, 'program', JSON.stringify(out.program), now());
    if (out.settings) await q.putData(user.id, 'settings', JSON.stringify(out.settings), now());
    send(res, 200, { reply: out.reply, changed: out.changed, program: out.program, settings: out.settings, left: Math.max(0, AI_DAILY_LIMIT - used - 1) });
  },

  // Kitaplığım: kitap adından kapak ve bilgi bulma (Google Books + yapay zekâ web araması)
  'POST /api/books/lookup': async (req, res, body, user) => {
    const title = String(body.title || '').trim();
    if (title.length < 2 || title.length > 160) return send(res, 400, { error: 'Kitabın adını yaz.' });
    if (limited('bookmin:' + user.id, 4, 60e3) || limited('bookday:' + user.id, 25, 864e5)) return send(res, 429, { error: 'Çok fazla kapak araması yaptın. Biraz sonra tekrar dene ya da kapağı kendin yükle.' });
    try { send(res, 200, await resources.lookupBook({ title, publisher: body.publisher, subject: body.subject, level: body.level })); }
    catch (e) { console.error('Kitap araması:', e.message); send(res, 502, { error: 'Kitap aranırken sorun çıktı. Kapağı kendin yükleyebilirsin.' }); }
  },
  // Videolarım: YouTube video / oynatma listesi analizi
  'POST /api/videos/analyze': async (req, res, body, user) => {
    if (limited('vidmin:' + user.id, 4, 60e3) || limited('vidday:' + user.id, 30, 864e5)) return send(res, 429, { error: 'Çok fazla analiz isteği. Biraz sonra tekrar dene.' });
    try {
      const r = await resources.analyzeVideos(String(body.url || '').slice(0, 500), await q.getJson(user.id, 'profile'));
      if (r.error) return send(res, 400, r);
      send(res, 200, r);
    } catch (e) { console.error('Video analizi:', e.message); send(res, 502, { error: 'YouTube bağlantısı okunamadı: ' + e.message }); }
  },

  'PATCH /api/me': async (req, res, body, user) => {
    const f = cleanName(body.firstName), l = cleanName(body.lastName);
    if (!f || !l) return send(res, 400, { error: 'Ad ve soyad boş olamaz.' });
    await q.setNames(f, l, user.id);
    send(res, 200, { ok: true, user: publicUser(await q.userById(user.id)) });
  },
};
Object.assign(routes, plusMod.routes, roomsMod.routes, lessonsMod.routes, mistakesMod.routes);
const dynRoutes = [...plusMod.dyn, ...roomsMod.dyn, ...lessonsMod.dyn, ...mistakesMod.dyn];

async function api(req, res, pathname, query) {
  // CSRF koruması: durum değiştiren isteklerde özel başlık ve aynı köken
  if (req.method !== 'GET') {
    if (req.headers['x-requested-with'] !== 'yks-ajanda') return send(res, 403, { error: 'Geçersiz istek.' });
    const origin = req.headers.origin;
    try { if (origin && new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'Geçersiz köken.' }); }
    catch (e) { return send(res, 403, { error: 'Geçersiz köken.' }); }
  }
  let body = {};
  try { if (req.method !== 'GET') body = await readBody(req); } catch (e) { return send(res, e.status || 400, { error: e.message }); }

  try {
    const dataMatch = pathname.match(/^\/api\/data\/([a-z]+)$/);
    if (dataMatch && req.method === 'PUT') {
      const user = await currentUser(req);
      if (!user) return send(res, 401, { error: 'Oturum gerekli.' });
      if (!DATA_KEYS.has(dataMatch[1])) return send(res, 400, { error: 'Bilinmeyen veri.' });
      await q.putData(user.id, dataMatch[1], JSON.stringify(body.value ?? null), now());
      return send(res, 200, { ok: true, savedAt: now() });
    }
    let handler = routes[req.method + ' ' + pathname], params = null;
    if (!handler) for (const [m, re, h] of dynRoutes) { if (m === req.method && (params = pathname.match(re))) { handler = h; break; } }
    if (!handler) return send(res, 404, { error: 'Bulunamadı.' });
    const needsAuth = !pathname.startsWith('/api/auth/') || pathname === '/api/auth/password';
    const user = needsAuth ? await currentUser(req) : null;
    if (needsAuth && !user) return send(res, 401, { error: 'Oturum gerekli.' });
    await handler(req, res, body, user, params, query);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: 'Sunucu hatası. Biraz sonra tekrar dene.' });
  }
}

// ---------- statik dosyalar ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json' };
function serveStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) {
      if (!path.extname(rel)) return serveStatic(req, res, '/'); // tek sayfa uygulaması
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Bulunamadı');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

// ---------- yönetici: e-posta gönderimi (Gmail + Google OAuth) ----------
const gmail = require('./lib/gmail');
const isLoopback = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && !req.headers['x-forwarded-for'];
const ADMINS = new Set(String(process.env.ADMIN_USERNAMES || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
async function isAdmin(req) {
  const u = await currentUser(req);
  if (!u) return false;
  if (ADMINS.has(u.username.toLowerCase())) return true;
  const r = await db.get('SELECT role FROM roles WHERE user_id = ?', u.id);
  return !!(r && r.role === 'admin');
}
const redirectUri = req => `${isHttps(req) ? 'https' : 'http'}://${req.headers.host}/oauth/google/callback`;
const formTokens = new Map();
function newFormToken() {
  const t = crypto.randomBytes(16).toString('hex');
  formTokens.set(t, now() + 30 * 60e3);
  for (const [k, exp] of formTokens) if (exp < now()) formTokens.delete(k);
  return t;
}
const useFormToken = t => { const ok = formTokens.get(t) > now(); formTokens.delete(t); return ok; };
function readForm(req) {
  return new Promise(resolve => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(b))));
  });
}
function adminPage(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>E-posta ayarları · ${APP_NAME}</title>
<style>body{margin:0;font:15px/1.55 system-ui,Segoe UI,sans-serif;background:#f7f9ff;color:#141a2b}main{max-width:720px;margin:0 auto;padding:32px 18px}h1{font-size:28px;margin:0 0 6px}
.card{background:#fff;border:1px solid #dfe6f5;border-radius:16px;padding:18px 20px;margin:16px 0}.ok{color:#0b8a5e}.err{color:#c62f42}.muted{color:#5b6680;font-size:14px}
code{background:#eef4ff;padding:2px 6px;border-radius:6px;word-break:break-all}.btn{display:inline-block;background:linear-gradient(135deg,#1f6fff,#2aa8ff);color:#fff;border:0;border-radius:11px;padding:10px 16px;font-weight:600;text-decoration:none;cursor:pointer;font-size:14px}
.btn.alt{background:#fff;color:#c62f42;border:1px solid #dfe6f5}input{border:1px solid #dfe6f5;border-radius:10px;padding:9px 11px;font:inherit;min-width:240px}ol li{margin:6px 0}a{color:#2b7fff}</style></head>
<body><main><p><a href="/">← StudyHere'e dön</a></p>${body}</main></body></html>`);
}
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function adminRoutes(req, res, pathname, query) {
  // E-posta ayarları: yönetici hesabı ya da sunucunun çalıştığı bilgisayarın kendisi
  if (!isLoopback(req) && !(await isAdmin(req))) return adminPage(res, 403, '<h1>Yetki yok</h1><p>Bu sayfa yalnızca site yöneticisi içindir. Yönetici hesabıyla giriş yapıp tekrar dene.</p>');

  if (pathname === '/oauth/google/start') {
    if (!gmail.clientConfigured()) return adminPage(res, 400, '<h1>Google OAuth ayarlı değil</h1><p>GOOGLE_CLIENT_ID ve GOOGLE_CLIENT_SECRET eksik.</p>');
    console.log(`[Gmail OAuth] Google izin ekranına yönlendiriliyor. Dönüş adresi (Google Cloud'dakiyle birebir aynı olmalı): ${redirectUri(req)}`);
    res.writeHead(302, { Location: gmail.authUrl(redirectUri(req)) });
    return res.end();
  }
  if (pathname === '/oauth/google/callback') {
    const back = (k, v) => { if (k === 'err') console.log('[Gmail OAuth] HATA: ' + v); res.writeHead(302, { Location: `/admin/eposta?${k}=${encodeURIComponent(v)}` }); res.end(); };
    console.log('[Gmail OAuth] Google\'dan dönüş alındı.');
    if (query.get('error')) return back('err', 'Google izni verilmedi: ' + query.get('error'));
    if (!gmail.checkState(query.get('state') || '')) return back('err', 'Bağlantının süresi doldu ya da geçersiz. Tekrar dene.');
    try {
      const r = await gmail.exchangeCode(query.get('code') || '', redirectUri(req));
      await db.run('INSERT OR REPLACE INTO system (key, value, updated_at) VALUES (?, ?, ?)', 'gmail', JSON.stringify(r), now());
      gmail.setToken(r.refreshToken, r.email);
      console.log('[Gmail OAuth] Bağlandı: ' + (r.email || 'hesap'));
      return back('ok', `Gmail bağlandı: ${r.email || 'hesap'}. Doğrulama kodları artık bu adresten gönderilecek.`);
    } catch (e) { return back('err', e.message); }
  }
  if (req.method === 'POST' && pathname === '/admin/eposta/disconnect') {
    const f = await readForm(req);
    const back = (k, v) => { console.log(`[E-posta ayarları] ${k === 'err' ? 'HATA: ' : ''}${v}`); res.writeHead(303, { Location: `/admin/eposta?${k}=${encodeURIComponent(v)}` }); res.end(); };
    if (!useFormToken(f.t)) return back('err', 'Form süresi doldu, sayfayı yenileyip tekrar dene.');
    await db.run('DELETE FROM system WHERE key = ?', 'gmail');
    gmail.setToken(process.env.GMAIL_REFRESH_TOKEN || '', process.env.GMAIL_SENDER || '');
    return back('ok', 'Gmail bağlantısı kaldırıldı.');
  }
  if (pathname === '/admin/eposta' && req.method === 'GET') {
    const p = provider();
    const msg = query.get('ok') ? `<div class="card ok">${escH(query.get('ok'))}</div>` : query.get('err') ? `<div class="card err">${escH(query.get('err'))}</div>` : '';
    const status = p === 'gmail' ? `<p class="ok"><b>Gmail bağlı:</b> ${escH(gmail.connectedEmail() || 'bağlı hesap')}. Doğrulama kodları bu hesaptan gönderiliyor.</p>`
      : p === 'brevo' ? '<p>Şu an <b>Brevo</b> ile gönderiliyor.</p>' : p === 'smtp' ? '<p>Şu an <b>SMTP</b> ile gönderiliyor.</p>'
      : '<p class="err"><b>E-posta gönderimi kapalı.</b> Kodlar yalnızca sunucu konsoluna yazılıyor.</p>';
    let body = `<h1>E-posta ayarları</h1><p class="muted">Kayıt ve şifre sıfırlama kodlarının hangi hesaptan gönderileceğini buradan yönetirsin.</p>${msg}<div class="card">${status}</div>`;
    if (!gmail.clientConfigured()) {
      body += `<div class="card"><h2>Gmail'i Google OAuth ile bağla</h2><ol>
        <li><a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a>'da bir proje aç.</li>
        <li><a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noopener">Gmail API</a>'yi etkinleştir.</li>
        <li><b>Google Auth Platform</b> (OAuth izin ekranı): uygulama adı ver, kitle <b>Harici</b>, kendi Gmail adresini ekle; sonra uygulamayı <b>Yayınla</b> (yayınlanmazsa izin 7 günde sona erer).</li>
        <li><b>İstemciler → İstemci oluştur</b>: tür <b>Web uygulaması</b>, yetkili yönlendirme URI'si olarak şunu ekle:<br><code>${escH(redirectUri(req))}</code></li>
        <li>Çıkan <b>istemci kimliği</b> ve <b>istemci gizli anahtarı</b>nı sunucunun <code>.env</code> dosyasına <code>GOOGLE_CLIENT_ID</code> ve <code>GOOGLE_CLIENT_SECRET</code> olarak yaz, sunucuyu yeniden başlat.</li></ol></div>`;
    } else {
      body += `<div class="card"><h2>${p === 'gmail' ? 'Başka bir Gmail hesabı bağla' : 'Gmail hesabını bağla'}</h2>
        <p class="muted">Google seni izin ekranına götürür; "e-posta gönder" iznini onayla. Uygulama doğrulanmamışsa "Gelişmiş → devam et" de.</p>
        <p><a class="btn" href="/oauth/google/start">Google ile bağlan</a></p>
        <p class="muted">Google Cloud'daki yönlendirme URI'si tam olarak şu olmalı: <code>${escH(redirectUri(req))}</code></p></div>`;
      if (p === 'gmail') body += `<div class="card"><h2>Canlı siteye taşıma</h2><p class="muted">Bu bağlantı yalnızca bu bilgisayardaki veritabanında. Canlı sitede kullanmak için proje klasöründe <code>node scripts/gmail-token.js</code> komutunu çalıştır; çıkan iki değeri Render panelinde gizli ortam değişkeni olarak ekle.</p></div>
        <div class="card"><form method="post" action="/admin/eposta/disconnect"><input type="hidden" name="t" value="${newFormToken()}"><button class="btn alt" type="submit">Gmail bağlantısını kaldır</button></form></div>`;
    }
    return adminPage(res, 200, body);
  }
  return adminPage(res, 404, '<h1>Bulunamadı</h1>');
}

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://i.ytimg.com; frame-src https://www.youtube-nocookie.com; media-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  const { pathname, searchParams } = new URL(req.url, 'http://x');
  if (pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (pathname.startsWith('/api/')) return void api(req, res, pathname, searchParams);
  if (pathname.startsWith('/admin/eposta') || pathname.startsWith('/oauth/google/')) {
    return void adminRoutes(req, res, pathname, searchParams).catch(e => { console.error(e); if (!res.headersSent) adminPage(res, 500, '<h1>Sunucu hatası</h1>'); });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, pathname);
});

openDb({ dataDir: DATA_DIR }).then(async d => {
  db = d;
  if (!process.env.GMAIL_REFRESH_TOKEN) {
    const row = await db.get('SELECT value FROM system WHERE key = ?', 'gmail');
    if (row) { try { const g = JSON.parse(row.value); gmail.setToken(g.refreshToken, g.email); } catch (e) {} }
  }
  server.listen(PORT, () => {
    console.log(`${APP_NAME} çalışıyor: http://localhost:${PORT}`);
    console.log(`Veritabanı: ${db.kind === 'turso' ? 'Turso (bulut)' : 'yerel SQLite (' + path.join(DATA_DIR, 'yks.db') + ')'}`);
    const p = provider();
    console.log(p === 'gmail' ? `E-posta: Gmail API (Google OAuth) ile ${gmail.connectedEmail() || 'bağlı hesaptan'} gönderilecek.`
      : p === 'brevo' ? 'E-posta: Brevo API ile gönderilecek.' : p === 'smtp' ? `E-posta: ${process.env.SMTP_HOST} (SMTP) ile gönderilecek.`
      : gmail.clientConfigured() ? `E-posta: Google OAuth hazır ama Gmail hesabı bağlı değil → http://localhost:${PORT}/admin/eposta`
      : IS_PROD ? 'UYARI: E-posta sağlayıcısı ayarlı değil; kayıt ve şifre sıfırlama e-postaları gönderilemez (kodlar güvenlik için loglara yazılmaz).'
      : `E-posta sağlayıcısı ayarlı değil: doğrulama kodları bu konsola yazılacak. Kurulum: http://localhost:${PORT}/admin/eposta`);
    console.log(aiReady() ? `Yapay zekâ asistanı: açık (${ai.MODEL}).` : 'Yapay zekâ asistanı: kapalı (ANTHROPIC_API_KEY yok).');
  });
}).catch(err => {
  console.error('Veritabanı açılamadı:', err.message);
  process.exit(1);
});
